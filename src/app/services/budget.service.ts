import { inject, Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { MonthlyBudget, BudgetSummary } from '../models/budget.model';
import { TransactionService } from './transaction.service';
import { FirebaseService } from './firebase.service';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class BudgetService {
  private budgets: MonthlyBudget[] = this.loadFromLocalStorage();
  private budgetsSubject = new BehaviorSubject<MonthlyBudget[]>(this.budgets);

  private transactionService = inject(TransactionService);
  private firebaseService = inject(FirebaseService);
  private authService = inject(AuthService);

  constructor() {
    this.initializeFirebaseSync();
    // Subscribe to transaction changes to update budget usage automatically
    this.transactionService.getTransactions().subscribe(() => {
      this.updateBudgetsUsage();
    });
  }

  /**
   * Initialize Firebase sync if user is logged in
   */
  private initializeFirebaseSync(): void {
    this.authService.currentUser$.subscribe(user => {
      if (user) {
        // If user logs in, load budgets from Firebase
        // Pass user ID explicitly to ensure correct retrieval
        this.loadBudgetsFromFirebase(user.id);
      } else {
        // If user logs out, load from local storage
        this.budgets = this.loadFromLocalStorage();
        this.budgetsSubject.next([...this.budgets]);
      }
    });
  }

  /**
   * Load budgets from Firebase
   */
  private async loadBudgetsFromFirebase(userId?: string): Promise<void> {
    try {
      const firebaseBudgets = await this.firebaseService.getBudgets(userId);

      // Replace local budgets with Firebase data
      this.budgets = firebaseBudgets;
      // Recalculate usage based on current transactions (which should also be loaded/loading)
      this.updateBudgetsUsage();

    } catch (error) {
      console.error('Failed to load budgets from Firebase:', error);
    }
  }

  /**
   * Update spent and remaining amounts for all budgets based on current transactions
   */
  private updateBudgetsUsage(): void {
    let changed = false;
    this.budgets = this.budgets.map(budget => {
      const spent = this.calculateSpent(budget.month, budget.category);
      const remaining = budget.budgetAmount - spent;

      if (budget.spent !== spent || budget.remaining !== remaining) {
        changed = true;
        return { ...budget, spent, remaining };
      }
      return budget;
    });

    if (changed) {
      this.saveToLocalStorage();
      this.budgetsSubject.next([...this.budgets]);
    }
  }

  getBudgets(): Observable<MonthlyBudget[]> {
    return this.budgetsSubject.asObservable();
  }

  setBudget(budget: Omit<MonthlyBudget, 'id' | 'spent' | 'remaining'>): MonthlyBudget {
    const existing = this.budgets.find(
      b => b.month === budget.month && b.category === budget.category
    );

    let result: MonthlyBudget;

    const spent = this.calculateSpent(budget.month, budget.category);
    const remaining = budget.budgetAmount - spent;

    if (existing) {
      existing.budgetAmount = budget.budgetAmount;
      existing.spent = spent;
      existing.remaining = remaining;
      result = existing;
    } else {
      const newBudget: MonthlyBudget = {
        id: this.generateId(),
        month: budget.month,
        category: budget.category,
        budgetAmount: budget.budgetAmount,
        spent: spent,
        remaining: remaining
      };
      this.budgets.push(newBudget);
      result = newBudget;
    }

    this.saveToLocalStorage();
    this.budgetsSubject.next([...this.budgets]);

    // Sync to Firebase if user is logged in
    if (this.authService.getCurrentUser()) {
      this.firebaseService.saveBudget(result).catch(error => {
        console.error('Failed to sync budget to Firebase:', error);
      });
    }

    return result;
  }

  deleteBudget(id: string): void {
    this.budgets = this.budgets.filter(b => b.id !== id);
    this.saveToLocalStorage();
    this.budgetsSubject.next([...this.budgets]);

    // Sync deletion to Firebase if user is logged in
    if (this.authService.getCurrentUser()) {
      this.firebaseService.deleteBudget(id).catch(error => {
        console.error('Failed to sync budget deletion to Firebase:', error);
      });
    }
  }

  getBudgetSummary(month: string): BudgetSummary {
    const transactions = this.transactionService.getTransactionsByMonth(month);
    const expenses = transactions.filter(t => t.type === 'expense');
    const income = transactions.filter(t => t.type === 'income');

    const totalSpent = expenses.reduce((sum, t) => sum + t.amount, 0);
    const totalIncome = income.reduce((sum, t) => sum + t.amount, 0);

    // Get budgets for the month and ensure usage is up to date
    const categoryBudgets = this.budgets
      .filter(b => b.month === month)
      .map(b => {
        const spent = this.calculateSpent(month, b.category);
        return {
          ...b,
          spent,
          remaining: b.budgetAmount - spent
        };
      });

    const totalBudget = categoryBudgets.reduce((sum, b) => sum + b.budgetAmount, 0);

    return {
      month,
      totalBudget,
      totalSpent,
      totalIncome,
      totalExpenses: totalSpent,
      netBalance: totalIncome - totalSpent,
      categoryBudgets
    };
  }

  getAllBudgets(): MonthlyBudget[] {
    return [...this.budgets];
  }

  private calculateSpent(month: string, category: string): number {
    const expenses = this.transactionService.getExpensesByCategory(month, category);
    return expenses.reduce((sum, t) => sum + t.amount, 0);
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private saveToLocalStorage(): void {
    localStorage.setItem('budgets', JSON.stringify(this.budgets));
  }

  private loadFromLocalStorage(): MonthlyBudget[] {
    const stored = localStorage.getItem('budgets');
    return stored ? JSON.parse(stored) : [];
  }
}
