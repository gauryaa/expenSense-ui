// Firebase Configuration loaded from environment
// Sign up for Firebase at https://firebase.google.com/
// Get your config from Firebase Console > Project Settings

import { environment } from '../../environments/environment';

export const firebaseConfig = environment.firebase;

// Google OAuth Configuration for Google Sheets Integration
export const googleOAuthConfig = environment.googleOAuth;

// Note: These values are loaded from environment configuration
// For production, set environment variables for sensitive values

