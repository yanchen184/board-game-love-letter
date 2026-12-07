// Firebase Configuration
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getDatabase } from "firebase/database";
import { getAuth } from "firebase/auth";
import { getFunctions } from "firebase/functions";

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDHvQVn8-uxPoapFq5waZ7-Kk6LFVLVfDU",
  authDomain: "love-letter-84713.firebaseapp.com",
  databaseURL: "https://love-letter-84713-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "love-letter-84713",
  storageBucket: "love-letter-84713.firebasestorage.app",
  messagingSenderId: "708788804104",
  appId: "1:708788804104:web:7060654da7cd3eee938fbd",
  measurementId: "G-PECMJRR9K0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
const analytics = getAnalytics(app);
const database = getDatabase(app);
const auth = getAuth(app);
const functions = getFunctions(app);

// Console log for debugging
console.log('🔥 Firebase initialized successfully');
console.log('📊 Database URL:', firebaseConfig.databaseURL);

export { app, analytics, database, auth, functions };
export default app;
