import { Component, inject, OnInit, OnDestroy, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

declare const google: any;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit, OnDestroy {
  isLoading = false;
  errorMessage = '';
  successMessage = '';
  showCustomLogin = false;
  customUsername = '';
  customPassword = '';
  showPassword = false;
  private destroy$ = new Subject<void>();

  private authService = inject(AuthService);
  private router = inject(Router);
  private ngZone = inject(NgZone);

  ngOnInit(): void {
    // Check if already logged in
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
      return;
    }

    // Initialize Google Sign-In
    this.initializeGoogleSignIn();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Initialize Google Sign-In
   */
  private initializeGoogleSignIn(): void {
    // Wait for google to load
    const checkGoogle = setInterval(() => {
      if (typeof google !== 'undefined') {
        clearInterval(checkGoogle);
        google.accounts.id.initialize({
          client_id: '478614954915-mm3cv9koonfq32ogv31fo797feun6k31.apps.googleusercontent.com',
          callback: (response: any) => this.handleCredentialResponse(response)
        });

        google.accounts.id.renderButton(
          document.getElementById('googleSignInButton'),
          {
            theme: 'outline',
            size: 'large',
            text: 'signin_with'
          }
        );
      }
    }, 100);

    // Timeout after 10 seconds
    setTimeout(() => clearInterval(checkGoogle), 10000);
  }

  /**
   * Handle Google Sign-In response
   */
  private async handleCredentialResponse(response: any): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      if (response.credential) {
        await this.authService.signInWithGoogle(response.credential);
        this.successMessage = 'Login successful! Redirecting...';

        setTimeout(() => {
          this.ngZone.run(() => {
            this.router.navigate(['/dashboard']);
          });
        }, 1000);
      } else {
        this.errorMessage = 'Failed to get credentials from Google';
      }
    } catch (error) {
      this.errorMessage =
        error instanceof Error ? error.message : 'An error occurred during login. Please try again.';
      console.error('Login error:', error);
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Toggle custom login form visibility
   */
  toggleCustomLogin(): void {
    this.showCustomLogin = !this.showCustomLogin;
    this.errorMessage = '';
    this.successMessage = '';
    this.customUsername = '';
    this.customPassword = '';
  }

  /**
   * Toggle password visibility
   */
  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  /**
   * Validate custom login form
   */
  private validateCustomForm(): boolean {
    this.errorMessage = '';

    if (!this.customUsername.trim()) {
      this.errorMessage = 'Username is required';
      return false;
    }

    if (!this.customPassword) {
      this.errorMessage = 'Password is required';
      return false;
    }

    if (this.customPassword.length < 6) {
      this.errorMessage = 'Password must be at least 6 characters';
      return false;
    }

    return true;
  }

  /**
   * Handle custom login
   */
  async onCustomLogin(): Promise<void> {
    if (!this.validateCustomForm()) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.authService.signInWithCustom(this.customUsername, this.customPassword);
      this.successMessage = 'Login successful! Redirecting...';

      setTimeout(() => {
        this.ngZone.run(() => {
          this.router.navigate(['/dashboard']);
        });
      }, 1000);
    } catch (error) {
      this.errorMessage =
        error instanceof Error ? error.message : 'Failed to login with custom credentials';
      console.error('Custom login error:', error);
    } finally {
      this.isLoading = false;
    }
  }
}
