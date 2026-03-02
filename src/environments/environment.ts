export const environment = {
  production: false,
  // firebase: {
  //   apiKey: 'AIzaSyABcdefg-1234567890XYZ_abcdefg',  // Get from Firebase Console > Project Settings
  //   authDomain: 'expensense-488608.firebaseapp.com',
  //   projectId: 'expensense-488608',
  //   storageBucket: 'expensense-488608.appspot.com',
  //   messagingSenderId: '478614954915',
  //   appId: '1:478614954915:web:YOUR_APP_ID_HERE'  // Get from Firebase Console
  // },
  // For Firebase JS SDK v7.20.0 and later, measurementId is optional
firebase: {
  apiKey: "AIzaSyAHMHx_IgOeudEOSA53I0ArAIuYcl9Yxv0",
  authDomain: "expensense-488608.firebaseapp.com",
  projectId: "expensense-488608",
  storageBucket: "expensense-488608.firebasestorage.app",
  messagingSenderId: "478614954915",
  appId: "1:478614954915:web:17fd36c05570f9e2abf016",
  measurementId: "G-D9G7KTXS27"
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
