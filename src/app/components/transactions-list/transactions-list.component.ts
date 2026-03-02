import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TransactionService } from '../../services/transaction.service';
import { CurrencyService } from '../../services/currency.service';
import { Transaction } from '../../models/transaction.model';

@Component({
  selector: 'app-transactions-list',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './transactions-list.component.html',
  styleUrls: ['./transactions-list.component.scss']
})
export class TransactionsListComponent implements OnInit {
  transactions: Transaction[] = [];
  filteredTransactions: Transaction[] = [];
  selectedMonth = this.getCurrentMonth();
  selectedType = 'all';
  selectedCategory = 'all';
  searchText = '';
  currencyCode = 'USD';

  categories: string[] = [
    'Groceries', 'Utilities', 'Rent/Mortgage', 'Transportation', 'Healthcare',
    'Entertainment', 'Dining', 'Shopping', 'Education', 'Insurance',
    'Salary', 'Freelance', 'Investment', 'Bonus', 'Gift', 'Refund'
  ];

  private transactionService = inject(TransactionService);
  private currencyService = inject(CurrencyService);

  ngOnInit(): void {
    this.loadTransactions();
    this.transactionService.getTransactions().subscribe(() => {
      this.loadTransactions();
    });
    this.currencyService.getSelectedCurrency().subscribe(currency => {
      this.currencyCode = currency.code;
    });
  }

  loadTransactions(): void {
    const allTransactions = this.transactionService.getTransactionsByMonth(this.selectedMonth);
    this.transactions = allTransactions.sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    this.applyFilters();
  }

  applyFilters(): void {
    let filtered = this.transactions;

    if (this.selectedType !== 'all') {
      filtered = filtered.filter(t => t.type === this.selectedType);
    }

    if (this.selectedCategory !== 'all') {
      filtered = filtered.filter(t => t.category === this.selectedCategory);
    }

    if (this.searchText) {
      const search = this.searchText.toLowerCase();
      filtered = filtered.filter(t => 
        t.description.toLowerCase().includes(search) ||
        t.category.toLowerCase().includes(search)
      );
    }

    this.filteredTransactions = filtered;
  }

  deleteTransaction(id: string): void {
    if (confirm('Are you sure you want to delete this transaction?')) {
      this.transactionService.deleteTransaction(id);
    }
  }

  getTotalExpenses(): number {
    return this.filteredTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }

  getTotalIncome(): number {
    return this.filteredTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }

  onMonthChange(): void {
    this.loadTransactions();
  }

  onFilterChange(): void {
    this.applyFilters();
  }

  private getCurrentMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}
