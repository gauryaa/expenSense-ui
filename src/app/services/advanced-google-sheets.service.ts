import { Injectable, inject } from '@angular/core';
import { Transaction } from '../models/transaction.model';
import { MonthlyBudget, BudgetSummary } from '../models/budget.model';
import { GoogleSheetsAuthService } from './google-sheets-auth.service';
import { firebaseConfig } from '../config/firebase.config';

declare const gapi: any;

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

@Injectable({
  providedIn: 'root'
})
export class AdvancedGoogleSheetsService {
  private spreadsheetId = '';
  private sheetNames: Map<string, number> = new Map();
  private googleSheetsAuthService = inject(GoogleSheetsAuthService);
  private gapiInitialized = false;

  constructor() {}

  /**
   * Ensure GAPI client is initialized and token is set
   */
  private async ensureGapiInitialized(): Promise<void> {
    if (!this.gapiInitialized) {
      if (!firebaseConfig.apiKey) {
        throw new Error('Firebase API Key is missing');
      }

      await new Promise<void>((resolve, reject) => {
        if (typeof gapi === 'undefined') {
          reject(new Error('GAPI not loaded'));
          return;
        }
        gapi.load('client', async () => {
          try {
            await gapi.client.init({
              apiKey: firebaseConfig.apiKey,
              discoveryDocs: ['https://sheets.googleapis.com/$discovery/rest?version=v4'],
            });
            this.gapiInitialized = true;
            resolve();
          } catch (err) {
            console.error('Error initializing GAPI client:', err);
            reject(err);
          }
        });
      });
    }

    const tokenResponse = this.googleSheetsAuthService.getTokenResponse();
    const accessToken = this.googleSheetsAuthService.getAuthToken();

    if (tokenResponse) {
      gapi.client.setToken(tokenResponse);
    } else if (accessToken) {
      gapi.client.setToken({ access_token: accessToken });
    } else {
      throw new Error('Authentication required. Please sign in with Google.');
    }
  }

  /**
   * Helper to execute requests with GAPI and fallback to Fetch
   */
  private async makeRequest<T>(
    gapiFn: () => Promise<any>,
    fetchFn: () => Promise<T>
  ): Promise<T> {
    try {
      await this.ensureGapiInitialized();
      const response = await gapiFn();
      return response.result as T;
    } catch (error: any) {
      // Fallback on auth errors or if GAPI fails mysteriously
      if (error.status === 401 || error.status === 403 || error.result?.error?.code === 401) {
        console.warn('GAPI request failed (401/403), attempting fetch fallback...');
        return fetchFn();
      }
      throw error;
    }
  }

  /**
   * Helper to get fetch headers
   */
  private getFetchHeaders(): HeadersInit {
    const token = this.googleSheetsAuthService.getAuthToken();
    if (!token) throw new Error('No access token');
    return {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
  }

  /**
   * Create or open Google Sheet
   */
  async initializeSpreadsheet(spreadsheetId: string): Promise<void> {
    this.spreadsheetId = spreadsheetId;

    if (!this.googleSheetsAuthService.isSignedIn()) {
      throw new Error('Not authenticated with Google');
    }

    try {
      const result = await this.makeRequest<any>(
        () => gapi.client.sheets.spreadsheets.get({ spreadsheetId }),
        async () => {
          const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`, {
            headers: this.getFetchHeaders()
          });
          if (!response.ok) throw new Error(await response.text());
          return response.json();
        }
      );

      if (result && result.sheets) {
        result.sheets.forEach((sheet: any) => {
          this.sheetNames.set(sheet.properties.title, sheet.properties.sheetId);
        });
      }
    } catch (error) {
      console.error('Failed to initialize spreadsheet:', error);
      throw error;
    }
  }

  /**
   * Create new Google Sheet
   */
  async createSpreadsheet(title: string): Promise<string> {
    const requestBody = {
      properties: { title },
      sheets: [
        { properties: { title: 'Transactions' } },
        { properties: { title: 'Budgets' } },
        { properties: { title: 'Summary' } }
      ]
    };

    try {
      const result = await this.makeRequest<any>(
        () => gapi.client.sheets.spreadsheets.create(requestBody),
        async () => {
          const response = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
            method: 'POST',
            headers: this.getFetchHeaders(),
            body: JSON.stringify(requestBody)
          });
          if (!response.ok) throw new Error(await response.text());
          return response.json();
        }
      );

      const newSpreadsheetId = result.spreadsheetId;
      await this.initializeSpreadsheet(newSpreadsheetId);
      return newSpreadsheetId;
    } catch (error) {
      console.error('Failed to create spreadsheet:', error);
      throw error;
    }
  }

  /**
   * Append transactions to sheet
   */
  async appendTransactions(transactions: Transaction[]): Promise<void> {
    await this.appendData('Transactions', [
      ['ID', 'Type', 'Category', 'Amount', 'Date', 'Description', 'Month'],
      ...transactions.map(t => [
        t.id,
        t.type,
        t.category,
        t.amount,
        new Date(t.date).toLocaleDateString(),
        t.description,
        t.month
      ])
    ]);
  }

  /**
   * Append budgets to sheet
   */
  async appendBudgets(budgets: MonthlyBudget[]): Promise<void> {
    await this.appendData('Budgets', [
      ['ID', 'Month', 'Category', 'Budget Amount', 'Spent', 'Remaining'],
      ...budgets.map(b => [
        b.id,
        b.month,
        b.category,
        b.budgetAmount,
        b.spent,
        b.remaining
      ])
    ]);
  }

  /**
   * Append summary to sheet
   */
  async appendSummary(summary: BudgetSummary): Promise<void> {
    await this.appendData('Summary', [
      ['Month', 'Total Budget', 'Total Spent', 'Total Income', 'Total Expenses', 'Net Balance'],
      [
        summary.month,
        summary.totalBudget,
        summary.totalSpent,
        summary.totalIncome,
        summary.totalExpenses,
        summary.netBalance
      ]
    ]);
  }

  /**
   * Clear sheet
   */
  async clearSheet(sheetName: string): Promise<void> {
    try {
      const sheetId = this.sheetNames.get(sheetName);
      if (sheetId === undefined) {
        throw new Error(`Sheet '${sheetName}' not found`);
      }

      const requestBody = {
        requests: [
          {
            updateCells: {
              range: { sheetId: sheetId },
              fields: 'userEnteredValue'
            }
          }
        ]
      };

      await this.makeRequest<any>(
        () => gapi.client.sheets.spreadsheets.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          resource: requestBody
        }),
        async () => {
          const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}:batchUpdate`, {
            method: 'POST',
            headers: this.getFetchHeaders(),
            body: JSON.stringify(requestBody)
          });
          if (!response.ok) throw new Error(await response.text());
          return response.json();
        }
      );
    } catch (error) {
      console.error('Failed to clear sheet:', error);
      throw error;
    }
  }

  /**
   * Generic append data method
   */
  private async appendData(sheetName: string, values: any[][]): Promise<void> {
    const range = `${sheetName}!A1`;
    const valueInputOption = 'USER_ENTERED';
    const requestBody = { values };

    try {
      await this.makeRequest<any>(
        () => gapi.client.sheets.spreadsheets.values.append({
          spreadsheetId: this.spreadsheetId,
          range: range,
          valueInputOption: valueInputOption,
          resource: requestBody
        }),
        async () => {
          const url = `https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}/values/${range}:append?valueInputOption=${valueInputOption}`;
          const response = await fetch(url, {
            method: 'POST',
            headers: this.getFetchHeaders(),
            body: JSON.stringify(requestBody)
          });
          if (!response.ok) throw new Error(await response.text());
          return response.json();
        }
      );
    } catch (error) {
      console.error(`Failed to append data to ${sheetName}:`, error);
      throw error;
    }
  }

  /**
   * Get spreadsheet URL
   */
  getSpreadsheetUrl(): string {
    return `https://docs.google.com/spreadsheets/d/${this.spreadsheetId}`;
  }

  /**
   * Get spreadsheet ID
   */
  getSpreadsheetId(): string {
    return this.spreadsheetId;
  }

  /**
   * Format sheet name for month (e.g., "Jan-2026")
   */
  private formatMonthSheetName(month: string): string {
    const [year, monthNum] = month.split('-');
    const monthIdx = parseInt(monthNum) - 1;
    return `${MONTH_NAMES[monthIdx]}-${year}`;
  }

  /**
   * Create or get monthly sheet
   */
  async getOrCreateMonthlySheet(month: string): Promise<string> {
    const sheetName = this.formatMonthSheetName(month);

    if (this.sheetNames.has(sheetName)) {
      return sheetName;
    }

    try {
      const requestBody = {
        requests: [
          {
            addSheet: {
              properties: {
                title: sheetName,
                index: this.sheetNames.size
              }
            }
          }
        ]
      };

      const result = await this.makeRequest<any>(
        () => gapi.client.sheets.spreadsheets.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          resource: requestBody
        }),
        async () => {
          const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}:batchUpdate`, {
            method: 'POST',
            headers: this.getFetchHeaders(),
            body: JSON.stringify(requestBody)
          });
          if (!response.ok) throw new Error(await response.text());
          return response.json();
        }
      );

      const newSheetId = result.replies[0].addSheet.properties.sheetId;
      this.sheetNames.set(sheetName, newSheetId);

      await this.appendData(sheetName, [
        ['ID', 'Type', 'Category', 'Amount', 'Date', 'Description', 'Notes']
      ]);

      return sheetName;
    } catch (error) {
      console.error(`Failed to create monthly sheet for ${month}:`, error);
      throw error;
    }
  }

  /**
   * Append single transaction to monthly sheet
   */
  async appendTransactionToMonth(transaction: Transaction): Promise<void> {
    const sheetName = await this.getOrCreateMonthlySheet(transaction.month);

    const data = [
      [
        transaction.id,
        transaction.type,
        transaction.category,
        transaction.amount,
        new Date(transaction.date).toLocaleDateString(),
        transaction.description || '',
        ''
      ]
    ];

    await this.appendData(sheetName, data);
  }

  /**
   * Append multiple transactions to monthly sheets
   */
  async appendTransactionsToMonthlySheets(transactions: Transaction[]): Promise<void> {
    const transactionsByMonth = new Map<string, Transaction[]>();

    for (const transaction of transactions) {
      if (!transactionsByMonth.has(transaction.month)) {
        transactionsByMonth.set(transaction.month, []);
      }
      transactionsByMonth.get(transaction.month)!.push(transaction);
    }

    for (const [month, monthTransactions] of transactionsByMonth.entries()) {
      const sheetName = await this.getOrCreateMonthlySheet(month);

      const data = monthTransactions.map(t => [
        t.id,
        t.type,
        t.category,
        t.amount,
        new Date(t.date).toLocaleDateString(),
        t.description || '',
        ''
      ]);

      await this.appendData(sheetName, data);
    }
  }

  /**
   * Get all monthly sheets
   */
  getMonthlySheets(): string[] {
    return Array.from(this.sheetNames.keys()).filter(name =>
      /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-\d{4}$/.test(name)
    );
  }

  /**
   * Delete transaction from monthly sheet
   */
  async deleteTransactionFromMonth(transactionId: string, month: string): Promise<void> {
    const sheetName = this.formatMonthSheetName(month);

    if (!this.sheetNames.has(sheetName)) {
      return;
    }

    try {
      // Get values
      const valuesResult = await this.makeRequest<any>(
        () => gapi.client.sheets.spreadsheets.values.get({
          spreadsheetId: this.spreadsheetId,
          range: `${sheetName}!A:G`
        }),
        async () => {
          const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}/values/${sheetName}!A:G`, {
            headers: this.getFetchHeaders()
          });
          if (!response.ok) throw new Error(await response.text());
          return response.json();
        }
      );

      const values = valuesResult.values || [];
      const rowIndex = values.findIndex((row: string[]) => row[0] === transactionId);

      if (rowIndex > 0) {
        const requestBody = {
          requests: [
            {
              deleteDimension: {
                range: {
                  sheetId: this.sheetNames.get(sheetName),
                  dimension: 'ROWS',
                  startIndex: rowIndex,
                  endIndex: rowIndex + 1
                }
              }
            }
          ]
        };

        await this.makeRequest<any>(
          () => gapi.client.sheets.spreadsheets.batchUpdate({
            spreadsheetId: this.spreadsheetId,
            resource: requestBody
          }),
          async () => {
            const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}:batchUpdate`, {
              method: 'POST',
              headers: this.getFetchHeaders(),
              body: JSON.stringify(requestBody)
            });
            if (!response.ok) throw new Error(await response.text());
            return response.json();
          }
        );
      }
    } catch (error) {
      console.error(`Failed to delete transaction from ${sheetName}:`, error);
      throw error;
    }
  }

  /**
   * Format monthly sheets with headers
   */
  async formatMonthlySheets(): Promise<void> {
    try {
      const requests = [];

      // Format headers for all monthly sheets
      for (const [sheetName, sheetId] of this.sheetNames.entries()) {
        if (!/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-\d{4}$/.test(sheetName)) {
          continue; // Skip non-monthly sheets
        }

        requests.push({
          repeatCell: {
            range: {
              sheetId: sheetId,
              rowIndexes: [0]
            },
            cell: {
              userEnteredFormat: {
                bold: true,
                backgroundColor: {
                  red: 0.102,
                  green: 0.49,
                  blue: 0.918
                },
                textFormat: {
                  foregroundColor: {
                    red: 1,
                    green: 1,
                    blue: 1
                  }
                }
              }
            },
            fields: 'userEnteredFormat(bold,backgroundColor,textFormat)'
          }
        });

        requests.push({
          autoResizeDimensions: {
            dimensions: {
              sheetId: sheetId,
              dimension: 'COLUMNS',
              startIndex: 0,
              endIndex: 7
            }
          }
        });
      }

      if (requests.length > 0) {
        const requestBody = { requests };
        await this.makeRequest<any>(
          () => gapi.client.sheets.spreadsheets.batchUpdate({
            spreadsheetId: this.spreadsheetId,
            resource: requestBody
          }),
          async () => {
            const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}:batchUpdate`, {
              method: 'POST',
              headers: this.getFetchHeaders(),
              body: JSON.stringify(requestBody)
            });
            if (!response.ok) throw new Error(await response.text());
            return response.json();
          }
        );
      }
    } catch (error) {
      console.error('Failed to format monthly sheets:', error);
    }
  }

  /**
   * Auto-format sheets with headers and data validation
   */
  async formatSheets(): Promise<void> {
    try {
      const requests = [];

      // Format headers (bold, background)
      for (const [sheetName, sheetId] of this.sheetNames.entries()) {
        requests.push({
          repeatCell: {
            range: {
              sheetId: sheetId,
              rowIndexes: [0]
            },
            cell: {
              userEnteredFormat: {
                bold: true,
                backgroundColor: {
                  red: 0.102,
                  green: 0.49,
                  blue: 0.918
                },
                textFormat: {
                  foregroundColor: {
                    red: 1,
                    green: 1,
                    blue: 1
                  }
                }
              }
            },
            fields: 'userEnteredFormat(bold,backgroundColor,textFormat)'
          }
        });

        requests.push({
          autoResizeDimensions: {
            dimensions: {
              sheetId: sheetId,
              dimension: 'COLUMNS',
              startIndex: 0,
              endIndex: 10
            }
          }
        });
      }

      if (requests.length > 0) {
        const requestBody = { requests };
        await this.makeRequest<any>(
          () => gapi.client.sheets.spreadsheets.batchUpdate({
            spreadsheetId: this.spreadsheetId,
            resource: requestBody
          }),
          async () => {
            const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.spreadsheetId}:batchUpdate`, {
              method: 'POST',
              headers: this.getFetchHeaders(),
              body: JSON.stringify(requestBody)
            });
            if (!response.ok) throw new Error(await response.text());
            return response.json();
          }
        );
      }
    } catch (error) {
      console.error('Failed to format sheets:', error);
    }
  }
}
