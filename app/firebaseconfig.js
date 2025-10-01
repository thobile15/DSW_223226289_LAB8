
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyCSBnpuEfkvuDeQvT2WBwQBICfX8QmpPQI",
    authDomain: "gradedlab8-903d2.firebaseapp.com",
    projectId: "gradedlab8-903d2",
    storageBucket: "gradedlab8-903d2.firebasestorage.app",
    messagingSenderId: "864519328743",
    appId: "1:864519328743:web:ec92ad78f9993cdd8f2342",
    measurementId: "G-1JNNEZWQLN"
};


const app = initializeApp(firebaseConfig);


export const db = getFirestore(app);
