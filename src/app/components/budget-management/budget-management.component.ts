import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BudgetService } from '../../services/budget.service';
import { CurrencyService } from '../../services/currency.service';
import { MonthlyBudget } from '../../models/budget.model';

@Component({
  selector: 'app-budget-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, FormsModule],
  templateUrl: './budget-management.component.html',
  styleUrls: ['./budget-management.component.scss']
})
export class BudgetManagementComponent implements OnInit {
  budgets: MonthlyBudget[] = [];
  selectedMonth = this.getCurrentMonth();
  form!: FormGroup;
  isSubmitting = false;
  successMessage = '';
  currencyCode = 'USD';

  categories = [
    'Groceries',
    'Utilities',
    'Rent/Mortgage',
    'Transportation',
    'Healthcare',
    'Entertainment',
    'Dining',
    'Shopping',
    'Education',
    'Insurance',
    'Other Expense'
  ];

  private budgetService = inject(BudgetService);
  private fb = inject(FormBuilder);
  private currencyService = inject(CurrencyService);

  ngOnInit(): void {
    this.initializeForm();
    this.loadBudgets();
    this.budgetService.getBudgets().subscribe(() => {
      this.loadBudgets();
    });
    this.currencyService.getSelectedCurrency().subscribe(currency => {
      this.currencyCode = currency.code;
    });
  }

  private initializeForm(): void {
    this.form = this.fb.group({
      category: ['Groceries', Validators.required],
      budgetAmount: ['', [Validators.required, Validators.min(0.01)]]
    });
  }

  loadBudgets(): void {
    this.budgetService.getBudgets().subscribe(allBudgets => {
      this.budgets = allBudgets
        .filter(b => b.month === this.selectedMonth)
        .sort((a, b) => a.category.localeCompare(b.category));
    });
  }

  onMonthChange(): void {
    this.loadBudgets();
  }

  onSubmit(): void {
    if (this.form.invalid) return;

    this.isSubmitting = true;
    try {
      const formValue = this.form.value;
      this.budgetService.setBudget({
        month: this.selectedMonth,
        category: formValue.category,
        budgetAmount: parseFloat(formValue.budgetAmount)
      });

      this.successMessage = `Budget set for ${formValue.category}!`;
      this.form.reset({ category: 'Groceries' });

      setTimeout(() => {
        this.successMessage = '';
      }, 3000);
    } finally {
      this.isSubmitting = false;
    }
  }

  deleteBudget(id: string): void {
    if (confirm('Are you sure you want to delete this budget?')) {
      this.budgetService.deleteBudget(id);
    }
  }

  getProgressPercentage(spent: number, budget: number): number {
    return budget > 0 ? (spent / budget) * 100 : 0;
  }

  isOverBudget(spent: number, budget: number): boolean {
    return spent > budget;
  }

  getTotalBudget(): number {
    return this.budgets.reduce((sum, b) => sum + b.budgetAmount, 0);
  }

  getTotalSpent(): number {
    return this.budgets.reduce((sum, b) => sum + b.spent, 0);
  }

  getTotalRemaining(): number {
    return this.getTotalBudget() - this.getTotalSpent();
  }

  private getCurrentMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}
