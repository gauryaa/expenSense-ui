import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BudgetService } from '../../services/budget.service';
import { TransactionService } from '../../services/transaction.service';
import { CurrencyService } from '../../services/currency.service';
import { ModalService } from '../../services/modal.service';
import { AddTransactionComponent } from '../add-transaction/add-transaction.component';
import { BudgetSummary } from '../../models/budget.model';
import { Transaction } from '../../models/transaction.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  currentMonth = this.getCurrentMonth();
  budgetSummary!: BudgetSummary;
  recentTransactions: Transaction[] = [];
  currencyCode = 'USD';

  private budgetService = inject(BudgetService);
  private transactionService = inject(TransactionService);
  private currencyService = inject(CurrencyService);
  private modalService = inject(ModalService);

  ngOnInit(): void {
    this.loadDashboard();
    this.transactionService.getTransactions().subscribe(() => {
      this.loadDashboard();
    });
    this.currencyService.getSelectedCurrency().subscribe(currency => {
      this.currencyCode = currency.code;
    });
  }

  loadDashboard(): void {
    this.budgetSummary = this.budgetService.getBudgetSummary(this.currentMonth);
    const allTransactions = this.transactionService.getTransactionsByMonth(this.currentMonth);
    this.recentTransactions = allTransactions.slice(-5).reverse();
  }

  openAddTransactionModal(): void {
    this.modalService.open(AddTransactionComponent);
  }

  previousMonth(): void {
    const [year, month] = this.currentMonth.split('-').map(Number);
    let newMonth = month - 1;
    let newYear = year;
    if (newMonth === 0) {
      newMonth = 12;
      newYear--;
    }
    this.currentMonth = `${newYear}-${String(newMonth).padStart(2, '0')}`;
    this.loadDashboard();
  }

  nextMonth(): void {
    const [year, month] = this.currentMonth.split('-').map(Number);
    let newMonth = month + 1;
    let newYear = year;
    if (newMonth === 13) {
      newMonth = 1;
      newYear++;
    }
    this.currentMonth = `${newYear}-${String(newMonth).padStart(2, '0')}`;
    this.loadDashboard();
  }

  getProgressPercentage(spent: number, budget: number): number {
    return budget > 0 ? (spent / budget) * 100 : 0;
  }

  isOverBudget(spent: number, budget: number): boolean {
    return spent > budget;
  }

  private getCurrentMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}
