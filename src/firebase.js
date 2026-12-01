import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCwVnYxv5ffCIbeX2POPzarijjKg-Opm7I",
  authDomain: "consultoriov1.firebaseapp.com",
  projectId: "consultoriov1",
  storageBucket: "consultoriov1.firebasestorage.app",
  messagingSenderId: "644219292009",
  appId: "1:644219292009:web:90e8e39b9b6dee98bc95f8",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
