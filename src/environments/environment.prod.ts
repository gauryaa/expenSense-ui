export const environment = {
  production: true,
  firebase: {
    apiKey: process.env['FIREBASE_API_KEY'] || 'AIzaSyABcdefg-1234567890XYZ_abcdefg',
    authDomain: 'expensense-488608.firebaseapp.com',
    projectId: 'expensense-488608',
    storageBucket: 'expensense-488608.appspot.com',
    messagingSenderId: '478614954915',
    appId: process.env['FIREBASE_APP_ID'] || '1:478614954915:web:YOUR_APP_ID_HERE'
  },
  googleOAuth: {
    clientId: '478614954915-mm3cv9koonfq32ogv31fo797feun6k31.apps.googleusercontent.com',
    // NOTE: clientSecret should NEVER be exposed in frontend code
    // For server-side operations, use backend authentication only
    scopes: [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive.file'
    ]
  }
};
