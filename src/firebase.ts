// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBznmyFlKfsXFH9tp9Oe2c38dfeWEKH-Ns",
  authDomain: "neonsurvival-31e09.firebaseapp.com",
  projectId: "neonsurvival-31e09",
  storageBucket: "neonsurvival-31e09.firebasestorage.app",
  messagingSenderId: "718520428337",
  appId: "1:718520428337:web:6aaa39061f98afc07ef210",
  measurementId: "G-N98MJLL079"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);