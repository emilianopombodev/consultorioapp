import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBzeo9JohVj1OuSnadjer-9r14DQHwAEnM",
  authDomain: "consultorioapp-1738.firebaseapp.com",
  projectId: "consultorioapp-1738",
  storageBucket: "consultorioapp-1738.firebasestorage.app",
  messagingSenderId: "11756953762",
  appId: "1:11756953762:web:350516966d8adb17a8b7fb",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
