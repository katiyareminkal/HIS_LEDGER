import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD001YG6WX4sAmpK0WOkHWZLRmstaB1h9k",
  authDomain: "referral-calculation.firebaseapp.com",
  projectId: "referral-calculation",
  storageBucket: "referral-calculation.firebasestorage.app",
  messagingSenderId: "104459674859",
  appId: "1:104459674859:web:a97972e47dfc95f8c88aae",
  measurementId: "G-5G2QXYXXHV"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const analytics = getAnalytics(app);

// ✅ Export required Firebase services
export { auth, db, analytics };
