import { Component, inject, OnInit, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TransactionService } from '../../services/transaction.service';
import { ModalService } from '../../services/modal.service';
import { Transaction } from '../../models/transaction.model';

@Component({
  selector: 'app-add-transaction',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './add-transaction.component.html',
  styleUrls: ['./add-transaction.component.scss']
})
export class AddTransactionComponent implements OnInit {
  form!: FormGroup;
  isSubmitting = false;
  successMessage = '';
  errorMessage = '';
  @Output() transactionAdded = new EventEmitter<void>();
  @Output() modalClosed = new EventEmitter<void>();

  expenseCategories = [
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

  incomeCategories = [
    'Salary',
    'Freelance',
    'Investment',
    'Bonus',
    'Gift',
    'Refund',
    'Other Income'
  ];

  private fb = inject(FormBuilder);
  private transactionService = inject(TransactionService);
  private modalService = inject(ModalService);

  get categories(): string[] {
    const type = this.form?.get('type')?.value;
    return type === 'expense' ? this.expenseCategories : this.incomeCategories;
  }

  ngOnInit(): void {
    this.initializeForm();
  }

  private initializeForm(): void {
    const today = new Date().toISOString().split('T')[0];
    this.form = this.fb.group({
      type: ['expense', Validators.required],
      category: ['Groceries', Validators.required],
      amount: ['', [Validators.required, Validators.min(0.01)]],
      date: [today, Validators.required],
      description: ['', Validators.required]
    });
  }

  onTypeChange(): void {
    const type = this.form.get('type')?.value;
    const category = type === 'expense' ? 'Groceries' : 'Salary';
    this.form.patchValue({ category });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.errorMessage = 'Please fill all required fields correctly';
      return;
    }

    this.isSubmitting = true;
    try {
      const formValue = this.form.value;
      const date = new Date(formValue.date);

      const transactionData: Omit<Transaction, 'id'> = {
        ...formValue,
        date,
        amount: parseFloat(formValue.amount),
        month: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      };

      this.transactionService.addTransaction(transactionData);
      this.successMessage = 'Transaction added successfully!';

      setTimeout(() => {
        this.transactionAdded.emit();
        this.modalService.close();
      }, 1500);
    } catch {
      this.errorMessage = 'Failed to add transaction. Please try again.';
    } finally {
      this.isSubmitting = false;
    }
  }

  onCancel(): void {
    this.modalClosed.emit();
    this.modalService.close();
  }
}
