import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  Firestore,
  setDoc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  Timestamp
} from 'firebase/firestore';
import {
  getAuth,
  Auth,
  signInAnonymously,
  signOut as firebaseSignOut,
  onAuthStateChanged
} from 'firebase/auth';
import { BehaviorSubject, Observable } from 'rxjs';
import { firebaseConfig } from '../config/firebase.config';
import { Transaction } from '../models/transaction.model';
import { MonthlyBudget } from '../models/budget.model';

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {
  private firestore: Firestore | null = null;
  private auth: Auth | null = null;
  private isInitialized = new BehaviorSubject<boolean>(false);
  private isAuthenticated = new BehaviorSubject<boolean>(false);
  private syncEnabled = new BehaviorSubject<boolean>(this.getSyncPreference());

  constructor() {
    this.initialize();
  }

  /**
   * Initialize Firebase
   */
  private initialize(): void {
    try {
      // Check if Firebase config is valid
      if (this.isValidConfig(firebaseConfig)) {
        const app = initializeApp(firebaseConfig);
        this.firestore = getFirestore(app);
        this.auth = getAuth(app);
        this.setupAuthListener();
        this.isInitialized.next(true);

        // Auto-restore sync state if it was previously enabled
        this.autoRestoreSyncState();
      } else {
        console.warn('Firebase config not properly configured');
      }
    } catch (error) {
      console.error('Firebase initialization error:', error);
    }
  }

  /**
   * Setup authentication listener
   */
  private setupAuthListener(): void {
    if (!this.auth) return;

    onAuthStateChanged(this.auth, (user: any) => {
      this.isAuthenticated.next(!!user);
    });
  }

  /**
   * Automatically restore sync state from localStorage on app startup
   */
  private autoRestoreSyncState(): void {
    const wasSyncEnabled = this.getSyncPreference();
    if (wasSyncEnabled && this.auth) {
      // Check if already authenticated
      const currentUser = this.auth.currentUser;
      if (!currentUser) {
        // Try to restore anonymous login if sync was enabled
        this.signInAnonymously().catch(error => {
          console.warn('Could not restore anonymous login:', error);
        });
      }
    }
  }

  /**
   * Sign in anonymously
   */
  async signInAnonymously(): Promise<void> {
    if (!this.auth || !this.isInitialized.value) {
      throw new Error('Firebase is not initialized');
    }

    try {
      await signInAnonymously(this.auth);
    } catch (error) {
      console.error('Anonymous sign-in error:', error);
      throw error;
    }
  }

  /**
   * Sign out
   */
  async signOut(): Promise<void> {
    if (!this.auth) return;
    try {
      await firebaseSignOut(this.auth);
    } catch (error) {
      console.error('Sign-out error:', error);
    }
  }

  /**
   * Check if authenticated
   */
  isAuthenticatedObservable(): Observable<boolean> {
    return this.isAuthenticated.asObservable();
  }

  /**
   * Check if Firebase is initialized
   */
  isInitializedObservable(): Observable<boolean> {
    return this.isInitialized.asObservable();
  }

  /**
   * Sync status observable
   */
  getSyncStatus(): Observable<boolean> {
    return this.syncEnabled.asObservable();
  }

  /**
   * Enable/disable sync
   */
  async setSyncEnabled(enabled: boolean): Promise<void> {
    if (!this.isInitialized.value) {
      console.warn('Firebase not initialized');
      return;
    }

    // If enabling sync, ensure user is authenticated
    if (enabled && !this.isAuthenticated.value) {
      try {
        // Try anonymous login if not authenticated
        await this.signInAnonymously();
      } catch (error) {
        console.error('Failed to authenticate for sync:', error);
        throw new Error('Unable to authenticate for Firebase sync');
      }
    }

    this.syncEnabled.next(enabled);
    localStorage.setItem('expensense_sync_enabled', String(enabled));
  }

  /**
   * Get current user ID, prioritizing application-level login (Custom/Google)
   * over Firebase Auth (which might be anonymous)
   */
  private getCurrentUserId(): string | null {
    // 1. Check for application-level logged-in user (Custom or Google via AuthService)
    const customUser = localStorage.getItem('expensense_user');
    if (customUser) {
      try {
        const parsedUser = JSON.parse(customUser);
        if (parsedUser && parsedUser.id) {
          return parsedUser.id;
        }
      } catch (e) {
        console.error('Error parsing user from local storage', e);
      }
    }

    // 2. Fallback to Firebase Auth user (e.g. anonymous)
    if (this.auth?.currentUser) {
      return this.auth.currentUser.uid;
    }

    return null;
  }

  /**
   * Save transaction to Firestore
   */
  async saveTransaction(transaction: Transaction): Promise<void> {
    if (!this.firestore) return;

    const userId = this.getCurrentUserId();
    if (!userId) {
      console.warn('Cannot save transaction: No user logged in');
      return;
    }

    try {
      const transactionRef = doc(
        this.firestore,
        'transactions',
        transaction.id
      );
      await setDoc(transactionRef, {
        ...transaction,
        userId: userId, // Associate with user
        date: Timestamp.fromDate(new Date(transaction.date)),
        syncedAt: Timestamp.now()
      });
    } catch (error) {
      console.error('Error saving transaction:', error);
      throw error;
    }
  }

  /**
   * Save multiple transactions
   */
  async saveTransactions(transactions: Transaction[]): Promise<void> {
    if (!this.firestore) return;

    const userId = this.getCurrentUserId();
    if (!userId) return;

    try {
      for (const transaction of transactions) {
        await this.saveTransaction(transaction);
      }
    } catch (error) {
      console.error('Error saving transactions:', error);
      throw error;
    }
  }

  /**
   * Get transactions from Firestore for the logged-in user
   * @param explicitUserId Optional user ID to use instead of auto-detecting
   */
  async getTransactions(explicitUserId?: string): Promise<Transaction[]> {
    if (!this.firestore) return [];

    const userId = explicitUserId || this.getCurrentUserId();
    if (!userId) {
      console.warn('Cannot get transactions: No user logged in');
      return [];
    }

    try {
      const transactionsRef = collection(this.firestore, 'transactions');
      const q = query(transactionsRef, where('userId', '==', userId));
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc: any) => {
        const data = doc.data();
        return {
          ...data,
          id: doc.id,
          date: data['date'].toDate ? data['date'].toDate() : new Date(data['date'])
        } as Transaction;
      });
    } catch (error) {
      console.error('Error getting transactions:', error);
      return [];
    }
  }

  /**
   * Delete transaction from Firestore
   */
  async deleteTransaction(transactionId: string): Promise<void> {
    if (!this.firestore) return;

    try {
      await deleteDoc(doc(this.firestore, 'transactions', transactionId));
    } catch (error) {
      console.error('Error deleting transaction:', error);
      throw error;
    }
  }

  /**
   * Save budget to Firestore
   */
  async saveBudget(budget: MonthlyBudget): Promise<void> {
    if (!this.firestore) return;

    const userId = this.getCurrentUserId();
    if (!userId) return;

    try {
      const budgetRef = doc(this.firestore, 'budgets', budget.id);
      await setDoc(budgetRef, {
        ...budget,
        userId: userId, // Associate with user
        syncedAt: Timestamp.now()
      });
    } catch (error) {
      console.error('Error saving budget:', error);
      throw error;
    }
  }

  /**
   * Save multiple budgets
   */
  async saveBudgets(budgets: MonthlyBudget[]): Promise<void> {
    if (!this.firestore) return;

    const userId = this.getCurrentUserId();
    if (!userId) return;

    try {
      for (const budget of budgets) {
        await this.saveBudget(budget);
      }
    } catch (error) {
      console.error('Error saving budgets:', error);
      throw error;
    }
  }

  /**
   * Get budgets from Firestore for the logged-in user
   * @param explicitUserId Optional user ID to use instead of auto-detecting
   */
  async getBudgets(explicitUserId?: string): Promise<MonthlyBudget[]> {
    if (!this.firestore) return [];

    const userId = explicitUserId || this.getCurrentUserId();
    if (!userId) return [];

    try {
      const budgetsRef = collection(this.firestore, 'budgets');
      const q = query(budgetsRef, where('userId', '==', userId));
      const snapshot = await getDocs(q);

      return snapshot.docs.map((doc: any) => ({
        ...doc.data(),
        id: doc.id
      } as MonthlyBudget));
    } catch (error) {
      console.error('Error getting budgets:', error);
      return [];
    }
  }

  /**
   * Delete budget from Firestore
   */
  async deleteBudget(budgetId: string): Promise<void> {
    if (!this.firestore) return;

    try {
      await deleteDoc(doc(this.firestore, 'budgets', budgetId));
    } catch (error) {
      console.error('Error deleting budget:', error);
      throw error;
    }
  }

  /**
   * Validate Firebase config
   */
  private isValidConfig(config: any): boolean {
    return (
      config &&
      config.apiKey &&
      config.apiKey !== 'YOUR_API_KEY' &&
      config.projectId &&
      config.projectId !== 'YOUR_PROJECT_ID'
    );
  }

  /**
   * Get sync preference from localStorage
   */
  private getSyncPreference(): boolean {
    const stored = localStorage.getItem('expensense_sync_enabled');
    return stored ? JSON.parse(stored) : false;
  }
}
