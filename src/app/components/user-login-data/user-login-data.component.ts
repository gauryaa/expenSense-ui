import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService, User } from '../../services/auth.service';
import { CurrencyService, CurrencyOption } from '../../services/currency.service';

@Component({
  selector: 'app-user-login-data',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-login-data.component.html',
  styleUrls: ['./user-login-data.component.scss']
})
export class UserLoginDataComponent implements OnInit {
  user: User | null = null;
  availableCurrencies: CurrencyOption[] = [];
  selectedCurrency = '';
  isEditing = false;
  isLoading = false;
  successMessage = '';
  errorMessage = '';

  private authService = inject(AuthService);
  private currencyService = inject(CurrencyService);

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(user => {
      this.user = user;
      if (user && user.currency) {
        this.selectedCurrency = user.currency;
      } else {
        this.selectedCurrency = this.currencyService.getCurrencyCode();
      }
    });
    this.availableCurrencies = this.currencyService.getAvailableCurrencies();
  }

  toggleEdit(): void {
    this.isEditing = !this.isEditing;
    this.successMessage = '';
    this.errorMessage = '';
  }

  async saveProfile(): Promise<void> {
    if (!this.user) return;

    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      await this.authService.updateUserProfile(this.user.id, {
        currency: this.selectedCurrency
      });
      this.successMessage = 'Profile updated successfully!';
      this.isEditing = false;
    } catch (error) {
      this.errorMessage = 'Failed to update profile. Please try again.';
      console.error('Profile update error:', error);
    } finally {
      this.isLoading = false;
    }
  }
}
