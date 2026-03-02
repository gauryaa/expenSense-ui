import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { RegistrationService } from '../../services/registration.service';
import { CurrencyService, CurrencyOption } from '../../services/currency.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.scss']
})
export class RegisterComponent implements OnInit {
  username = '';
  email = '';
  password = '';
  confirmPassword = '';
  selectedCurrency = 'USD';
  availableCurrencies: CurrencyOption[] = [];
  isLoading = false;
  errorMessage = '';
  successMessage = '';
  showPassword = false;
  showConfirmPassword = false;

  private registrationService = inject(RegistrationService);
  private currencyService = inject(CurrencyService);
  private router = inject(Router);

  ngOnInit(): void {
    // Check if already logged in
    const user = localStorage.getItem('currentUser');
    if (user) {
      this.router.navigate(['/dashboard']);
    }
    this.availableCurrencies = this.currencyService.getAvailableCurrencies();
  }

  /**
   * Validate form inputs
   */
  private validateForm(): boolean {
    this.errorMessage = '';

    if (!this.username.trim()) {
      this.errorMessage = 'Username is required';
      return false;
    }

    if (this.username.length < 3) {
      this.errorMessage = 'Username must be at least 3 characters long';
      return false;
    }

    if (this.username.length > 20) {
      this.errorMessage = 'Username must be at most 20 characters long';
      return false;
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(this.username)) {
      this.errorMessage = 'Username can only contain letters, numbers, hyphens, and underscores';
      return false;
    }

    if (!this.email.trim()) {
      this.errorMessage = 'Email is required';
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) {
      this.errorMessage = 'Please enter a valid email address';
      return false;
    }

    if (!this.password) {
      this.errorMessage = 'Password is required';
      return false;
    }

    if (this.password.length < 6) {
      this.errorMessage = 'Password must be at least 6 characters long';
      return false;
    }

    if (!this.confirmPassword) {
      this.errorMessage = 'Please confirm your password';
      return false;
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match';
      return false;
    }

    return true;
  }

  /**
   * Register user
   */
  async onRegister(): Promise<void> {
    if (!this.validateForm()) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      const result = await this.registrationService.registerUser(
        this.email.trim(),
        this.username.trim(),
        this.password,
        this.selectedCurrency
      );

      this.successMessage = 'Registration successful! Redirecting to login...';

      setTimeout(() => {
        this.router.navigate(['/login']);
      }, 2000);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Registration failed';

      // Map Firebase errors to user-friendly messages
      if (errorMsg.includes('email-already-in-use')) {
        this.errorMessage = 'This email is already registered';
      } else if (errorMsg.includes('invalid-email')) {
        this.errorMessage = 'Invalid email address';
      } else if (errorMsg.includes('weak-password')) {
        this.errorMessage = 'Password is too weak';
      } else if (errorMsg.includes('Username already taken')) {
        this.errorMessage = 'This username is already taken';
      } else if (errorMsg.includes('Email already registered')) {
        this.errorMessage = 'This email is already registered';
      } else {
        this.errorMessage = errorMsg || 'Registration failed. Please try again.';
      }

      console.error('Registration error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Toggle password visibility
   */
  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  /**
   * Toggle confirm password visibility
   */
  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  /**
   * Navigate to login page
   */
  goToLogin(): void {
    this.router.navigate(['/login']);
  }
}
