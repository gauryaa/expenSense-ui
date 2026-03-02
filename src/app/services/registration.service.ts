import { Injectable } from '@angular/core';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  Auth
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  query,
  where,
  getDocs,
  Firestore
} from 'firebase/firestore';
import { firebaseConfig } from '../config/firebase.config';

export interface RegistrationData {
  username: string;
  email: string;
  password: string;
  currency: string;
  createdAt: number;
}

export interface UserRegistration extends RegistrationData {
  userId: string;
}

@Injectable({
  providedIn: 'root'
})
export class RegistrationService {
  private auth: Auth;
  private firestore: Firestore;

  constructor() {
    // Initialize Firebase
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    this.auth = getAuth(app);
    this.firestore = getFirestore(app);
  }

  /**
   * Check if username already exists in Firestore
   */
  async usernameExists(username: string): Promise<boolean> {
    try {
      const usersRef = collection(this.firestore, 'users');
      const q = query(usersRef, where('username', '==', username));
      const querySnapshot = await getDocs(q);
      return !querySnapshot.empty;
    } catch (error) {
      console.error('Error checking username:', error);
      throw error;
    }
  }

  /**
   * Register a new user with email, username, password, and currency preference
   */
  async registerUser(
    email: string,
    username: string,
    password: string,
    currency: string = 'USD'
  ): Promise<UserRegistration> {
    try {
      // Check if username already exists
      const usernameTaken = await this.usernameExists(username);
      if (usernameTaken) {
        throw new Error('Username already taken');
      }

      // Check if email already exists
      const emailTaken = await this.emailExists(email);
      if (emailTaken) {
        throw new Error('Email already registered');
      }

      // Create user in Firebase Authentication
      let userId = '';

      try {
        const userCredential = await createUserWithEmailAndPassword(
          this.auth,
          email,
          password
        );
        userId = userCredential.user.uid;
      } catch (authError: any) {
        if (authError.code === 'auth/email-already-in-use') {
           userId = `custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        } else {
          throw authError;
        }
      }

      // Store user data in Firestore including password for custom login
      const registrationData: UserRegistration = {
        userId,
        username: username,
        email: email,
        password: password, // Storing password for custom login requirement
        currency: currency,
        createdAt: Date.now()
      };

      await setDoc(doc(this.firestore, 'users', userId), {
        userId,
        username: username,
        email: email,
        password: password, // Storing password for custom login requirement
        currency: currency,
        displayName: username,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
        provider: 'custom'
      });

      return registrationData;
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  }

  /**
   * Check if email already exists in Firestore
   */
  private async emailExists(email: string): Promise<boolean> {
    try {
      const usersRef = collection(this.firestore, 'users');
      const q = query(usersRef, where('email', '==', email));
      const querySnapshot = await getDocs(q);
      return !querySnapshot.empty;
    } catch (error) {
      console.error('Error checking email:', error);
      throw error;
    }
  }
}
