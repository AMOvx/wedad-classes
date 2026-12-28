/* Wedad Classroom Studio — Cloud Configuration & Class Registry
 *
 * Connected to Firebase Spark (Free) Realtime Database in europe-west1
 * for low-latency live classroom sync across Saudi Arabia.
 * Security rules restrict Teacher Dashboard access to wedadmuneer40@gmail.com
 * and isolate every student to their own anonymous session node.
 */

export const TEACHER_EMAIL = 'wedadmuneer40@gmail.com';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDjXgbyVEs9xwXB_7aU6Lr2QHnqnWc_O-U',
  authDomain: 'wedad-classroom-studio.firebaseapp.com',
  databaseURL: 'https://wedad-classroom-studio-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'wedad-classroom-studio',
  storageBucket: 'wedad-classroom-studio.firebasestorage.app',
  messagingSenderId: '469179462261',
  appId: '1:469179462261:web:31dd794342cded5ac7be3c'
};

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.databaseURL &&
    FIREBASE_CONFIG.projectId
  );
}

/* Registry of all class folders inside "Classes work/".
 * Every time we create a new class folder, one entry is added here so it appears
 * automatically in Wedad's Class Hub with Student & Teacher links.
 */
export const CLASSES_REGISTRY = [
  {
    folder: '00-welcome-demo',
    code: '00',
    defaultSession: 'live-demo',
    defaultLang: 'ar',
    slides: 3,
    questions: 5,
    title: {
      ar: 'حصة تجريبية — جولة في الأنشطة التفاعلية',
      en: 'Starter demo — Interactive classroom tour'
    },
    subject: {
      ar: 'نموذج جاهز للاختبار',
      en: 'Interactive template'
    },
    summary: {
      ar: 'تجربة عملية تشمل الاختيار من متعدد، الكتابة الحرة، التوصيل بالسحب، ملء الفراغات، ولوح الرسم المباشر',
      en: 'Hands-on walkthrough featuring live poll, written response, velocity-drag pair matching, fill-in-the-blank, and drawing pad'
    }
  }
];
