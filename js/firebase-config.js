// Конфигурация Firebase
// ЗАМЕНИТЕ ЭТИ ДАННЫЕ НА СВОИ ИЗ КОНСОЛИ FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyBMDT8jN7GIW5BYuIcZ_DOY6hZHfIB1JaM",
  authDomain: "dealer-workspace.firebaseapp.com",
  databaseURL: "https://dealer-workspace-default-rtdb.firebaseio.com",
  projectId: "dealer-workspace",
  storageBucket: "dealer-workspace.firebasestorage.app",
  messagingSenderId: "700372086416",
  appId: "1:700372086416:web:9c26a6c4056014fc9b7215"
};

// Инициализация Firebase
firebase.initializeApp(firebaseConfig);
const database = firebase.database();
// Инициализация Authentication
const auth = firebase.auth();
