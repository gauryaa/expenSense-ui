export interface MonthlyBudget {
  id: string;
  month: string; // Format: 'YYYY-MM'
  category: string;
  budgetAmount: number;
  spent: number;
  remaining: number;
}

export interface BudgetSummary {
  month: string;
  totalBudget: number;
  totalSpent: number;
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  categoryBudgets: MonthlyBudget[];
}
