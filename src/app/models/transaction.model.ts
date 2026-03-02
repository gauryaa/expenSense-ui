export interface Transaction {
  id: string;
  type: 'expense' | 'income';
  category: string;
  amount: number;
  date: Date;
  description: string;
  month: string; // Format: 'YYYY-MM'
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'both';
  icon?: string;
  color?: string;
}
