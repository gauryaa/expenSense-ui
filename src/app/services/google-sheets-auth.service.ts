import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { googleOAuthConfig } from '../config/firebase.config';

declare const google: any;

@Injectable({
  providedIn: 'root'
})
export class GoogleSheetsAuthService {
  private isInitialized = new BehaviorSubject<boolean>(false);
  private isAuthenticated = new BehaviorSubject<boolean>(false);
  private accessToken = new BehaviorSubject<string | null>(null);
  private tokenResponse = new BehaviorSubject<any>(null);
  private idToken = new BehaviorSubject<string | null>(null);

  constructor() {
    this.loadGoogleIdentityScript();
  }

  /**
   * Load Google Identity Services Script (modern approach)
   */
  private loadGoogleIdentityScript(): void {
    if (typeof window === 'undefined') {
      console.warn('Window object not available');
      return;
    }

    // Check if google.accounts is already loaded
    if (typeof google !== 'undefined' && google.accounts) {
      this.initializeGoogleIdentity();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      this.initializeGoogleIdentity();
    };
    script.onerror = () => {
      console.error('Failed to load Google Identity Services script');
    };
    document.head.appendChild(script);
  }

  /**
   * Initialize Google Identity Services
   */
  private initializeGoogleIdentity(): void {
    if (typeof google === 'undefined' || !google.accounts) {
      console.warn('Google Identity Services not available');
      return;
    }

    try {
      google.accounts.id.initialize({
        client_id: googleOAuthConfig.clientId,
        callback: (response: any) => this.handleCredentialResponse(response)
      });
      this.isInitialized.next(true);
    } catch (error) {
      console.error('Failed to initialize Google Identity Services:', error);
    }
  }

  /**
   * Handle credential response from Google Sign-In (ID Token)
   */
  private handleCredentialResponse(response: any): void {
    try {
      if (response.credential) {
        this.idToken.next(response.credential);
        console.log('Received ID Token from Google Sign In');
      }
    } catch (error) {
      console.error('Error handling credential response:', error);
    }
  }

  /**
   * Sign in with Google (using OAuth consent screen) to get Access Token
   */
  async signIn(): Promise<void> {
    try {
      if (typeof google === 'undefined' || !google.accounts) {
        throw new Error('Google Identity Services is not initialized');
      }

      // Use initTokenClient for Implicit flow (client-side)
      return new Promise((resolve, reject) => {
        const client = google.accounts.oauth2.initTokenClient({
          client_id: googleOAuthConfig.clientId,
          scope: googleOAuthConfig.scopes.join(' '),
          callback: (tokenResponse: any) => {
            try {
              if (tokenResponse.error) {
                reject(tokenResponse);
                return;
              }
              // Get access token
              if (tokenResponse.access_token) {
                this.tokenResponse.next(tokenResponse);
                this.accessToken.next(tokenResponse.access_token);
                this.isAuthenticated.next(true);
                resolve();
              } else {
                reject(new Error('No access token received'));
              }
            } catch (error) {
              console.error('OAuth callback error:', error);
              reject(error);
            }
          }
        });

        // Trigger the flow
        client.requestAccessToken();
      });
    } catch (error) {
      console.error('Sign-in failed:', error);
      this.isAuthenticated.next(false);
      throw error;
    }
  }

  /**
   * Sign out
   */
  async signOut(): Promise<void> {
    try {
      if (typeof google !== 'undefined' && google.accounts) {
        google.accounts.id.disableAutoSelect();
      }
      this.isAuthenticated.next(false);
      this.accessToken.next(null);
      this.tokenResponse.next(null);
      this.idToken.next(null);
    } catch (error) {
      console.error('Sign-out failed:', error);
      this.isAuthenticated.next(false);
    }
  }

  /**
   * Get authentication status observable
   */
  getAuthStatusObservable(): Observable<boolean> {
    return this.isAuthenticated.asObservable();
  }

  /**
   * Get initialization status observable
   */
  getInitializedObservable(): Observable<boolean> {
    return this.isInitialized.asObservable();
  }

  /**
   * Get current auth token (Access Token)
   */
  getAuthToken(): string | null {
    return this.accessToken.value;
  }

  /**
   * Get full token response object
   */
  getTokenResponse(): any {
    return this.tokenResponse.value;
  }

  /**
   * Check if authenticated
   */
  isSignedIn(): boolean {
    return this.isAuthenticated.value;
  }
}
