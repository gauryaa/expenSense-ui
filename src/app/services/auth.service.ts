import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { collection, query, where, getDocs, getFirestore, Firestore, doc, updateDoc } from 'firebase/firestore';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { firebaseConfig } from '../config/firebase.config';
import { CurrencyService } from './currency.service';

export interface User {
  id: string;
  name: string;
  email: string;
  profilePicture?: string;
  currency?: string;
}

export interface LoginData {
  user: User;
  token: string;
  tokenPayload: any;
  loginTime: number;
  expiresAt?: number;
  issuer?: string;
  audience?: string;
  provider: 'google' | 'anonymous' | 'firebase';
}

export interface UserProfile extends User {
  loginHistory: LoginData[];
  lastLogin: LoginData | null;
  sessionDuration: number;
  isActive: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(this.loadUserFromLocalStorage());
  currentUser$ = this.currentUserSubject.asObservable();

  private isAuthenticatedSubject = new BehaviorSubject<boolean>(!!this.loadUserFromLocalStorage());
  isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  private loginDataSubject = new BehaviorSubject<LoginData | null>(this.loadLoginDataFromLocalStorage());
  loginData$ = this.loginDataSubject.asObservable();

  private userProfileSubject = new BehaviorSubject<UserProfile | null>(this.loadUserProfileFromLocalStorage());
  userProfile$ = this.userProfileSubject.asObservable();

  private firestore: Firestore;
  private app: FirebaseApp;
  private currencyService = inject(CurrencyService);

  constructor() {
    this.app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    this.firestore = getFirestore(this.app);

    this.initializeGoogleSignIn();
    this.startSessionMonitoring();
  }

  /**
   * Initialize Google Sign-In
   */
  private initializeGoogleSignIn(): void {
    if (typeof gapi === 'undefined') {
      this.loadGoogleSDK();
    }
  }

  /**
   * Load Google SDK
   */
  private loadGoogleSDK(): void {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  /**
   * Sign in with Google
   */
  async signInWithGoogle(credential: string): Promise<LoginData> {
    try {
      // Decode JWT token to get user info
      const tokenPayload = this.decodeToken(credential);

      const user: User = {
        id: tokenPayload.sub,
        name: tokenPayload.name,
        email: tokenPayload.email,
        profilePicture: tokenPayload.picture
      };

      const loginData: LoginData = {
        user,
        token: credential,
        tokenPayload,
        loginTime: Date.now(),
        expiresAt: tokenPayload.exp ? tokenPayload.exp * 1000 : undefined,
        issuer: tokenPayload.iss,
        audience: tokenPayload.aud,
        provider: 'google'
      };

      this.setCurrentUser(user);
      this.setLoginData(loginData);
      this.updateUserProfileWithHistory(user, loginData);

      localStorage.setItem('expensense_user', JSON.stringify(user));
      localStorage.setItem('expensense_token', credential);
      localStorage.setItem('expensense_login_data', JSON.stringify(loginData));

      return loginData;
    } catch (error) {
      console.error('Error signing in with Google:', error);
      throw new Error('Failed to sign in with Google');
    }
  }

  /**
   * Anonymous login (Firebase)
   */
  async signInAnonymously(): Promise<LoginData> {
    try {
      const user: User = {
        id: `anon_${Date.now()}`,
        name: 'Anonymous User',
        email: ''
      };

      const loginData: LoginData = {
        user,
        token: `anon_${Date.now()}`,
        tokenPayload: { type: 'anonymous' },
        loginTime: Date.now(),
        provider: 'anonymous'
      };

      this.setCurrentUser(user);
      this.setLoginData(loginData);
      this.updateUserProfileWithHistory(user, loginData);

      localStorage.setItem('expensense_user', JSON.stringify(user));
      localStorage.setItem('expensense_login_data', JSON.stringify(loginData));

      return loginData;
    } catch (error) {
      console.error('Error in anonymous sign-in:', error);
      throw new Error('Failed to sign in anonymously');
    }
  }

  /**
   * Decode JWT token
   */
  private decodeToken(token: string): any {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch (error) {
      console.error('Error decoding token:', error);
      return {};
    }
  }

  /**
   * Get login data
   */
  getLoginData(): LoginData | null {
    return this.loginDataSubject.value;
  }

  /**
   * Get login data observable
   */
  getLoginData$(): Observable<LoginData | null> {
    return this.loginData$;
  }

  /**
   * Retrieve user login base data
   */
  retrieveLoginBaseData(): (LoginData & { sessionDuration: number }) | null {
    const loginData = this.loginDataSubject.value;
    if (loginData) {
      return {
        ...loginData,
        sessionDuration: Date.now() - loginData.loginTime
      } as LoginData & { sessionDuration: number };
    }
    return null;
  }

  /**
   * Retrieve user profile with login history
   */
  retrieveUserProfile(): UserProfile | null {
    const profile = this.userProfileSubject.value;
    if (profile) {
      return {
        ...profile,
        sessionDuration: profile.lastLogin ? Date.now() - profile.lastLogin.loginTime : 0,
        isActive: profile.lastLogin ? (Date.now() - profile.lastLogin.loginTime) < (24 * 60 * 60 * 1000) : false
      };
    }
    return null;
  }

  /**
   * Get user session information
   */
  getSessionInfo(): {
    isActive: boolean;
    sessionStartTime: number;
    sessionDuration: number;
    provider: string;
    userId: string;
  } | null {
    const loginData = this.loginDataSubject.value;
    if (!loginData) return null;

    return {
      isActive: true,
      sessionStartTime: loginData.loginTime,
      sessionDuration: Date.now() - loginData.loginTime,
      provider: loginData.provider,
      userId: loginData.user.id
    };
  }

  /**
   * Check if token is expired
   */
  isTokenExpired(): boolean {
    const loginData = this.loginDataSubject.value;
    if (!loginData || !loginData.expiresAt) return false;
    return Date.now() > loginData.expiresAt;
  }

  /**
   * Sign in with custom username and password using Firestore
   */
  async signInWithCustom(username: string, password: string): Promise<LoginData> {
    try {
      // Validate inputs
      if (!username || !password) {
        throw new Error('Username and password are required');
      }

      // Query Firestore for user with matching username and password
      const usersRef = collection(this.firestore, 'users');
      const q = query(usersRef, where('username', '==', username), where('password', '==', password));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        throw new Error('Invalid username or password');
      }

      const userDoc = querySnapshot.docs[0];
      const userData = userDoc.data();

      const user: User = {
        id: userDoc.id,
        name: userData['name'] || username,
        email: userData['email'] || `${username}@expensense.local`,
        profilePicture: userData['profilePicture'],
        currency: userData['currency']
      };

      const loginData: LoginData = {
        user,
        token: `custom_${btoa(username + ':' + password)}_${Date.now()}`,
        tokenPayload: {
          type: 'custom',
          username: username,
          sub: user.id
        },
        loginTime: Date.now(),
        provider: 'firebase'
      };

      this.setCurrentUser(user);
      this.setLoginData(loginData);
      this.updateUserProfileWithHistory(user, loginData);

      // Set currency if available
      if (user.currency) {
        this.currencyService.setCurrency(user.currency);
      }

      localStorage.setItem('expensense_user', JSON.stringify(user));
      localStorage.setItem('expensense_token', loginData.token);
      localStorage.setItem('expensense_login_data', JSON.stringify(loginData));

      return loginData;
    } catch (error) {
      console.error('Error signing in with custom credentials:', error);
      throw new Error(error instanceof Error ? error.message : 'Failed to sign in with custom credentials');
    }
  }

  /**
   * Update user profile
   */
  async updateUserProfile(userId: string, data: Partial<User>): Promise<void> {
    try {
      const userRef = doc(this.firestore, 'users', userId);
      await updateDoc(userRef, data);

      // Update local state
      const currentUser = this.currentUserSubject.value;
      if (currentUser && currentUser.id === userId) {
        const updatedUser = { ...currentUser, ...data };
        this.setCurrentUser(updatedUser);
        localStorage.setItem('expensense_user', JSON.stringify(updatedUser));

        // Update currency if changed
        if (data.currency) {
          this.currencyService.setCurrency(data.currency);
        }
      }
    } catch (error) {
      console.error('Error updating user profile:', error);
      throw error;
    }
  }

  /**
   * Sign out
   */
  signOut(): void {
    this.currentUserSubject.next(null);
    this.isAuthenticatedSubject.next(false);
    this.loginDataSubject.next(null);
    localStorage.removeItem('expensense_user');
    localStorage.removeItem('expensense_token');
    localStorage.removeItem('expensense_login_data');
  }

  /**
   * Set current user
   */
  private setCurrentUser(user: User | null): void {
    this.currentUserSubject.next(user);
    this.isAuthenticatedSubject.next(!!user);
  }

  /**
   * Set login data
   */
  private setLoginData(loginData: LoginData | null): void {
    this.loginDataSubject.next(loginData);
  }

  /**
   * Update user profile with login history
   */
  private updateUserProfileWithHistory(user: User, loginData: LoginData): void {
    const existingProfile = this.userProfileSubject.value;
    const loginHistory = existingProfile?.loginHistory || [];

    // Keep only last 10 logins
    const updatedHistory = [loginData, ...loginHistory].slice(0, 10);

    const userProfile: UserProfile = {
      ...user,
      loginHistory: updatedHistory,
      lastLogin: loginData,
      sessionDuration: 0,
      isActive: true
    };

    this.userProfileSubject.next(userProfile);
    localStorage.setItem('expensense_user_profile', JSON.stringify(userProfile));
  }

  /**
   * Get current user
   */
  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.isAuthenticatedSubject.value;
  }

  /**
   * Load user from local storage
   */
  private loadUserFromLocalStorage(): User | null {
    try {
      const userStr = localStorage.getItem('expensense_user');
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  }

  /**
   * Load login data from local storage
   */
  private loadLoginDataFromLocalStorage(): LoginData | null {
    try {
      const loginDataStr = localStorage.getItem('expensense_login_data');
      return loginDataStr ? JSON.parse(loginDataStr) : null;
    } catch {
      return null;
    }
  }

  /**
   * Load user profile from local storage
   */
  private loadUserProfileFromLocalStorage(): UserProfile | null {
    try {
      const profileStr = localStorage.getItem('expensense_user_profile');
      return profileStr ? JSON.parse(profileStr) : null;
    } catch {
      return null;
    }
  }

  /**
   * Get auth token
   */
  getToken(): string | null {
    return localStorage.getItem('expensense_token');
  }

  /**
   * Monitor session activity
   */
  private startSessionMonitoring(): void {
    setInterval(() => {
      const loginData = this.loginDataSubject.value;
      if (loginData && this.isTokenExpired()) {
        console.warn('Token has expired');
        this.signOut();
      }
    }, 60000); // Check every minute
  }
}

declare const gapi: any;
