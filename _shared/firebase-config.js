/* Wedad Classroom Studio — Cloud Configuration & Class Registry
 *
 * Once your free Firebase Spark project is created under wedadmuneer40@gmail.com
 * (region: europe-west1 for lowest latency to Saudi Arabia), paste the web app config
 * values below and push to GitHub Pages.
 *
 * Until those values are pasted, the studio automatically runs in Local Preview Mode
 * using BroadcastChannel + localStorage so you can test Student & Teacher tabs live.
 */

export const TEACHER_EMAIL = 'wedadmuneer40@gmail.com';

export const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  databaseURL: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: ''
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
      ar: 'تجربة عملية تشمل الاختيار من متعدد، الكتابة الحرة، التوصيل، ملء الفراغات، ولوح الرسم المباشر',
      en: 'Hands-on walkthrough featuring live poll, written response, pair matching, fill-in-the-blank, and drawing pad'
    }
  }
];
