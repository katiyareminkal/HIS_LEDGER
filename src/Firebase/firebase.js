import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage, ref, uploadBytesResumable } from 'firebase/storage';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyB7aEy78yQLdQOOJkn_b4T7WKQHZ0XF9I8",
  authDomain: "referal-program-f0b12.firebaseapp.com",
  projectId: "referal-program-f0b12",
  storageBucket: "referal-program-f0b12.firebasestorage.app",
  messagingSenderId: "808805135545",
  appId: "1:808805135545:web:5ad8b97f6d62e7e8ebd768",
  measurementId: "G-7YNHZDPQ35"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Storage
const storage = getStorage(app);

const auth = getAuth(app);
const db = getFirestore(app);

// ✅ Export required Firebase services
export { auth, db ,storage,ref,uploadBytesResumable};
