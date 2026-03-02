import { Injectable } from '@angular/core';
import { AuthService, LoginData, UserProfile } from './auth.service';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface UserDataSummary {
  userId: string;
  userName: string;
  userEmail: string;
  profilePicture?: string;
  loginProvider: string;
  lastLoginTime: Date;
  sessionDuration: number;
  isSessionActive: boolean;
  tokenExpiresAt?: Date;
  loginCount: number;
  registrationDate?: Date;
}

export interface UserActivityLog {
  timestamp: number;
  action: 'login' | 'logout' | 'sync_enabled' | 'sync_disabled' | 'data_export';
  details: string;
  provider?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserProfileService {
  private activityLog: UserActivityLog[] = this.loadActivityLog();

  constructor(private authService: AuthService) {
    this.initializeActivityTracking();
  }

  /**
   * Get comprehensive user login data
   */
  getUserLoginData(): LoginData | null {
    return this.authService.retrieveLoginBaseData();
  }

  /**
   * Get observable of user login data
   */
  getUserLoginData$(): Observable<LoginData | null> {
    return this.authService.getLoginData$();
  }

  /**
   * Get user profile with login history
   */
  getUserProfile(): UserProfile | null {
    return this.authService.retrieveUserProfile();
  }

  /**
   * Get user profile observable
   */
  getUserProfile$(): Observable<UserProfile | null> {
    return this.authService.userProfile$.asObservable();
  }

  /**
   * Get user data summary
   */
  getUserDataSummary(): UserDataSummary | null {
    const loginData = this.authService.retrieveLoginBaseData();
    const profile = this.authService.retrieveUserProfile();

    if (!loginData || !profile) return null;

    return {
      userId: profile.id,
      userName: profile.name,
      userEmail: profile.email,
      profilePicture: profile.profilePicture,
      loginProvider: loginData.provider,
      lastLoginTime: new Date(loginData.loginTime),
      sessionDuration: loginData.sessionDuration || 0,
      isSessionActive: !this.authService.isTokenExpired(),
      tokenExpiresAt: loginData.expiresAt ? new Date(loginData.expiresAt) : undefined,
      loginCount: profile.loginHistory?.length || 1,
      registrationDate: profile.loginHistory ? new Date(profile.loginHistory[profile.loginHistory.length - 1].loginTime) : undefined
    };
  }

  /**
   * Get user data summary as observable
   */
  getUserDataSummary$(): Observable<UserDataSummary | null> {
    return this.authService.userProfile$.asObservable().pipe(
      map(() => this.getUserDataSummary())
    );
  }

  /**
   * Get session information
   */
  getSessionInfo() {
    return this.authService.getSessionInfo();
  }

  /**
   * Get login history
   */
  getLoginHistory(): LoginData[] {
    const profile = this.authService.retrieveUserProfile();
    return profile?.loginHistory || [];
  }

  /**
   * Get last login date
   */
  getLastLoginDate(): Date | null {
    const profile = this.authService.retrieveUserProfile();
    return profile?.lastLogin ? new Date(profile.lastLogin.loginTime) : null;
  }

  /**
   * Get total login count
   */
  getTotalLoginCount(): number {
    const profile = this.authService.retrieveUserProfile();
    return profile?.loginHistory?.length || 0;
  }

  /**
   * Log user activity
   */
  logActivity(action: UserActivityLog['action'], details: string, provider?: string): void {
    const activityLog: UserActivityLog = {
      timestamp: Date.now(),
      action,
      details,
      provider
    };

    this.activityLog.push(activityLog);
    this.saveActivityLog();
  }

  /**
   * Get activity log
   */
  getActivityLog(): UserActivityLog[] {
    return this.activityLog;
  }

  /**
   * Get activity log filtered by action
   */
  getActivityLogByAction(action: UserActivityLog['action']): UserActivityLog[] {
    return this.activityLog.filter(log => log.action === action);
  }

  /**
   * Get activity log within date range
   */
  getActivityLogInRange(startDate: Date, endDate: Date): UserActivityLog[] {
    const startTime = startDate.getTime();
    const endTime = endDate.getTime();
    return this.activityLog.filter(log => log.timestamp >= startTime && log.timestamp <= endTime);
  }

  /**
   * Export user data
   */
  exportUserData(): {
    user: UserDataSummary | null;
    loginHistory: LoginData[];
    activityLog: UserActivityLog[];
  } {
    return {
      user: this.getUserDataSummary(),
      loginHistory: this.getLoginHistory(),
      activityLog: this.activityLog
    };
  }

  /**
   * Clear activity log
   */
  clearActivityLog(): void {
    this.activityLog = [];
    localStorage.removeItem('expensense_activity_log');
  }

  /**
   * Initialize activity tracking
   */
  private initializeActivityTracking(): void {
    // Log initial login
    if (this.authService.isAuthenticated()) {
      const loginData = this.getUserLoginData();
      if (loginData) {
        this.logActivity('login', `User logged in via ${loginData.provider}`, loginData.provider);
      }
    }
  }

  /**
   * Save activity log to localStorage
   */
  private saveActivityLog(): void {
    try {
      localStorage.setItem('expensense_activity_log', JSON.stringify(this.activityLog.slice(-100))); // Keep last 100 entries
    } catch (error) {
      console.warn('Could not save activity log:', error);
    }
  }

  /**
   * Load activity log from localStorage
   */
  private loadActivityLog(): UserActivityLog[] {
    try {
      const log = localStorage.getItem('expensense_activity_log');
      return log ? JSON.parse(log) : [];
    } catch {
      return [];
    }
  }
}

