import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Transaction } from '../models/transaction.model';
import { AdvancedGoogleSheetsService } from './advanced-google-sheets.service';
import { FirebaseService } from './firebase.service';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class TransactionService {
  private transactions: Transaction[] = this.loadFromLocalStorage();
  private transactionsSubject = new BehaviorSubject<Transaction[]>(this.transactions);
  private googleSheetsService = inject(AdvancedGoogleSheetsService);
  private firebaseService = inject(FirebaseService);
  private authService = inject(AuthService);
  private syncToGoogleSheets = false;
  private spreadsheetId = '';

  constructor() {
    this.loadSyncSettings();
    this.initializeFirebaseSync();
  }

  /**
   * Initialize Firebase sync if user is logged in
   */
  private initializeFirebaseSync(): void {
    this.authService.currentUser$.subscribe(user => {
      if (user) {
        // If user logs in, load transactions from Firebase
        // Pass the user ID explicitly to ensure we fetch for the correct user
        // even if FirebaseService hasn't fully synced its internal state yet.
        this.loadTransactionsFromFirebase(user.id);
      } else {
        // If user logs out, clear transactions or load from local storage (if we want to support offline/anon)
        // For "logged in user only" requirement, we might want to clear if no user.
        // But for now, let's stick to loading from local storage which might be empty or have anon data.
        this.transactions = this.loadFromLocalStorage();
        this.transactionsSubject.next([...this.transactions]);
      }
    });
  }

  /**
   * Load transactions from Firebase
   */
  private async loadTransactionsFromFirebase(userId?: string): Promise<void> {
    try {
      const firebaseTransactions = await this.firebaseService.getTransactions(userId);

      // Replace local transactions with Firebase data to ensure we only show
      // data for the logged-in user and handle deletions correctly.
      this.transactions = firebaseTransactions;
      this.saveToLocalStorage();
      this.transactionsSubject.next([...this.transactions]);

    } catch (error) {
      console.error('Failed to load transactions from Firebase:', error);
    }
  }

  /**
   * Load Google Sheets sync settings
   */
  private loadSyncSettings(): void {
    const syncEnabled = localStorage.getItem('google_sheets_sync_enabled');
    const spreadsheetId = localStorage.getItem('google_sheets_spreadsheet_id');

    if (syncEnabled === 'true' && spreadsheetId) {
      this.syncToGoogleSheets = true;
      this.spreadsheetId = spreadsheetId;
      this.initializeGoogleSheetsIfNeeded();
    }
  }

  /**
   * Initialize Google Sheets service if sync is enabled
   */
  private async initializeGoogleSheetsIfNeeded(): Promise<void> {
    if (this.syncToGoogleSheets && this.spreadsheetId) {
      try {
        await this.googleSheetsService.initializeSpreadsheet(this.spreadsheetId);
      } catch (error) {
        console.error('Failed to initialize Google Sheets for sync:', error);
        this.syncToGoogleSheets = false;
      }
    }
  }

  /**
   * Enable/disable Google Sheets sync
   */
  async setSyncToGoogleSheets(enabled: boolean, spreadsheetId?: string): Promise<void> {
    if (enabled && spreadsheetId) {
      try {
        await this.googleSheetsService.initializeSpreadsheet(spreadsheetId);
        this.syncToGoogleSheets = true;
        this.spreadsheetId = spreadsheetId;
        localStorage.setItem('google_sheets_sync_enabled', 'true');
        localStorage.setItem('google_sheets_spreadsheet_id', spreadsheetId);
      } catch (error) {
        console.error('Failed to enable Google Sheets sync:', error);
        throw error;
      }
    } else {
      this.syncToGoogleSheets = false;
      localStorage.setItem('google_sheets_sync_enabled', 'false');
    }
  }

  /**
   * Check if Google Sheets sync is enabled
   */
  isSyncEnabled(): boolean {
    return this.syncToGoogleSheets;
  }

  getTransactions(): Observable<Transaction[]> {
    return this.transactionsSubject.asObservable();
  }

  addTransaction(transaction: Omit<Transaction, 'id'>): Transaction {
    const newTransaction: Transaction = {
      ...transaction,
      id: this.generateId(),
      date: new Date(transaction.date)
    };
    this.transactions.push(newTransaction);
    this.saveToLocalStorage();
    this.transactionsSubject.next([...this.transactions]);

    // Sync to Google Sheets if enabled
    if (this.syncToGoogleSheets) {
      this.googleSheetsService.appendTransactionToMonth(newTransaction).catch(error => {
        console.error('Failed to sync transaction to Google Sheets:', error);
      });
    }

    // Sync to Firebase if user is logged in
    if (this.authService.getCurrentUser()) {
      this.firebaseService.saveTransaction(newTransaction).catch(error => {
        console.error('Failed to sync transaction to Firebase:', error);
      });
    }

    return newTransaction;
  }

  updateTransaction(id: string, transaction: Partial<Transaction>): void {
    const index = this.transactions.findIndex(t => t.id === id);
    if (index !== -1) {
      const updatedTransaction = { ...this.transactions[index], ...transaction };
      this.transactions[index] = updatedTransaction;
      this.saveToLocalStorage();
      this.transactionsSubject.next([...this.transactions]);

      // Sync to Firebase if user is logged in
      if (this.authService.getCurrentUser()) {
        this.firebaseService.saveTransaction(updatedTransaction).catch(error => {
          console.error('Failed to sync updated transaction to Firebase:', error);
        });
      }
    }
  }

  deleteTransaction(id: string): void {
    const transaction = this.transactions.find(t => t.id === id);
    this.transactions = this.transactions.filter(t => t.id !== id);
    this.saveToLocalStorage();
    this.transactionsSubject.next([...this.transactions]);

    // Sync deletion to Google Sheets if enabled
    if (this.syncToGoogleSheets && transaction) {
      this.googleSheetsService.deleteTransactionFromMonth(id, transaction.month).catch(error => {
        console.error('Failed to sync transaction deletion to Google Sheets:', error);
      });
    }

    // Sync deletion to Firebase if user is logged in
    if (this.authService.getCurrentUser()) {
      this.firebaseService.deleteTransaction(id).catch(error => {
        console.error('Failed to sync transaction deletion to Firebase:', error);
      });
    }
  }

  getTransactionsByMonth(month: string): Transaction[] {
    return this.transactions.filter(t => t.month === month);
  }

  getExpensesByMonth(month: string): Transaction[] {
    return this.transactions.filter(t => t.type === 'expense' && t.month === month);
  }

  getIncomeByMonth(month: string): Transaction[] {
    return this.transactions.filter(t => t.type === 'income' && t.month === month);
  }

  getExpensesByCategory(month: string, category: string): Transaction[] {
    return this.transactions.filter(t =>
      t.type === 'expense' && t.month === month && t.category === category
    );
  }

  getAllTransactions(): Transaction[] {
    return [...this.transactions];
  }

  /**
   * Sync all existing transactions to Google Sheets
   */
  async syncAllTransactionsToGoogleSheets(): Promise<void> {
    if (!this.syncToGoogleSheets) {
      throw new Error('Google Sheets sync is not enabled');
    }

    try {
      await this.googleSheetsService.appendTransactionsToMonthlySheets(this.transactions);
      await this.googleSheetsService.formatMonthlySheets();
    } catch (error) {
      console.error('Failed to sync all transactions to Google Sheets:', error);
      throw error;
    }
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private saveToLocalStorage(): void {
    localStorage.setItem('transactions', JSON.stringify(this.transactions));
  }

  private loadFromLocalStorage(): Transaction[] {
    const stored = localStorage.getItem('transactions');
    if (stored) {
      return JSON.parse(stored).map((t: Transaction) => ({
        ...t,
        date: new Date(t.date)
      }));
    }
    return [];
  }
}
