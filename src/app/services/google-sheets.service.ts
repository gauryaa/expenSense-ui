import { Injectable } from '@angular/core';
import { Transaction } from '../models/transaction.model';
import { MonthlyBudget, BudgetSummary } from '../models/budget.model';

@Injectable({
  providedIn: 'root'
})
export class GoogleSheetsService {
  private googleScriptUrl = '';

  constructor() {
    // Google Apps Script URL should be set in environment
    // This is a template URL for the deployment
    this.googleScriptUrl = this.getGoogleScriptUrl();
  }

  /**
   * Get Google Apps Script deployment URL
   * Users need to set this up in settings
   */
  private getGoogleScriptUrl(): string {
    return localStorage.getItem('google_script_url') || '';
  }

  /**
   * Set Google Apps Script URL
   */
  setGoogleScriptUrl(url: string): void {
    localStorage.setItem('google_script_url', url);
    this.googleScriptUrl = url;
  }

  /**
   * Check if Google Sheets is configured
   */
  isConfigured(): boolean {
    return this.googleScriptUrl.length > 0;
  }

  /**
   * Export transactions to Google Sheets
   */
  async exportTransactions(transactions: Transaction[], sheetName: string = 'Transactions'): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('Google Sheets is not configured. Please add the script URL in settings.');
    }

    const data = transactions.map(t => ({
      id: t.id,
      type: t.type,
      category: t.category,
      amount: t.amount,
      date: new Date(t.date).toLocaleDateString(),
      description: t.description,
      month: t.month
    }));

    try {
      await this.sendToGoogleSheets({
        action: 'addTransactions',
        sheetName,
        data
      });
    } catch (error) {
      console.error('Error exporting transactions:', error);
      throw error;
    }
  }

  /**
   * Export budgets to Google Sheets
   */
  async exportBudgets(budgets: MonthlyBudget[], sheetName: string = 'Budgets'): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('Google Sheets is not configured. Please add the script URL in settings.');
    }

    const data = budgets.map(b => ({
      id: b.id,
      month: b.month,
      category: b.category,
      budgetAmount: b.budgetAmount,
      spent: b.spent,
      remaining: b.remaining
    }));

    try {
      await this.sendToGoogleSheets({
        action: 'addBudgets',
        sheetName,
        data
      });
    } catch (error) {
      console.error('Error exporting budgets:', error);
      throw error;
    }
  }

  /**
   * Export budget summary to Google Sheets
   */
  async exportSummary(summary: BudgetSummary, sheetName: string = 'Summary'): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('Google Sheets is not configured. Please add the script URL in settings.');
    }

    const data = [{
      month: summary.month,
      totalBudget: summary.totalBudget,
      totalSpent: summary.totalSpent,
      totalIncome: summary.totalIncome,
      totalExpenses: summary.totalExpenses,
      netBalance: summary.netBalance
    }];

    try {
      await this.sendToGoogleSheets({
        action: 'addSummary',
        sheetName,
        data
      });
    } catch (error) {
      console.error('Error exporting summary:', error);
      throw error;
    }
  }

  /**
   * Clear a sheet
   */
  async clearSheet(sheetName: string): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('Google Sheets is not configured.');
    }

    try {
      await this.sendToGoogleSheets({
        action: 'clear',
        sheetName
      });
    } catch (error) {
      console.error('Error clearing sheet:', error);
      throw error;
    }
  }

  /**
   * Export all data (transactions, budgets, and summary)
   */
  async exportAll(
    transactions: Transaction[],
    budgets: MonthlyBudget[],
    summary: BudgetSummary
  ): Promise<void> {
    try {
      await this.exportTransactions(transactions, 'Transactions');
      await this.exportBudgets(budgets, 'Budgets');
      await this.exportSummary(summary, 'Summary');
    } catch (error) {
      console.error('Error exporting all data:', error);
      throw error;
    }
  }

  /**
   * Generate download link for transactions CSV
   */
  generateTransactionsCSV(transactions: Transaction[]): string {
    const headers = ['ID', 'Type', 'Category', 'Amount', 'Date', 'Description', 'Month'];
    const rows = transactions.map(t => [
      t.id,
      t.type,
      t.category,
      t.amount,
      new Date(t.date).toLocaleDateString(),
      t.description,
      t.month
    ]);

    return this.generateCSV(headers, rows);
  }

  /**
   * Generate download link for budgets CSV
   */
  generateBudgetsCSV(budgets: MonthlyBudget[]): string {
    const headers = ['ID', 'Month', 'Category', 'Budget Amount', 'Spent', 'Remaining'];
    const rows = budgets.map(b => [
      b.id,
      b.month,
      b.category,
      b.budgetAmount,
      b.spent,
      b.remaining
    ]);

    return this.generateCSV(headers, rows);
  }

  /**
   * Generate CSV string
   */
  private generateCSV(headers: string[], rows: any[][]): string {
    const csvContent = [
      headers.join(','),
      ...rows.map(row =>
        row
          .map(cell =>
            typeof cell === 'string' && cell.includes(',')
              ? `"${cell}"`
              : cell
          )
          .join(',')
      )
    ].join('\n');

    return csvContent;
  }

  /**
   * Download CSV file
   */
  downloadCSV(fileName: string, csvContent: string): void {
    const element = document.createElement('a');
    element.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvContent));
    element.setAttribute('download', fileName);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  }

  /**
   * Send data to Google Sheets via Apps Script
   */
  private async sendToGoogleSheets(payload: any): Promise<any> {
    try {
      const response = await fetch(this.googleScriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      return response;
    } catch (error) {
      console.error('Error sending to Google Sheets:', error);
      throw error;
    }
  }
}
