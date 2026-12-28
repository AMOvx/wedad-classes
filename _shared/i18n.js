/* Bilingual i18n engine (Arabic RTL & English LTR)
 * Rules: consistent Western numerals via Intl.NumberFormat, zero hype words, zero exclamation marks.
 */

const STORAGE_KEY = 'wedad_studio_lang';

export const STRINGS = {
  ar: {
    brand: 'استوديو فصول وداد',
    hubTitle: 'فصول وداد التفاعلية',
    hubSubtitle: 'روابط حصص مباشرة لطلاب الزوم في المملكة العربية السعودية مع حفظ فوري للإجابات ولوحة متابعة للمعلمة',
    cloudConnected: 'متصل بالسحابة',
    localPreview: 'وضع المعاينة المحلية',
    localPreviewNote: 'التعديلات تتزامن فوراً بين تبويبات المتصفح للتجربة. اربط مشروع Firebase المجاني لحفظ إجابات الطلاب عبر الإنترنت',
    cloudConnectedNote: 'إجابات الطلاب تُحفظ وتظهر مباشرة في لوحة المعلمة',
    classesHeading: 'الحصص المتاحة',
    openStudent: 'فتح كطالب',
    openTeacher: 'لوحة المعلمة',
    copyZoomLink: 'نسخ رابط الزوم',
    linkCopied: 'تم نسخ رابط الحصة',
    slidesCount: 'شرائح',
    questionsCount: 'أسئلة',
    sessionLabel: 'رمز الجلسة',
    sessionHint: 'يمكن تركه كما هو أو كتابة اسم المجموعة مثل sat-group',
    enterClass: 'دخول الحصة',
    studentNameLabel: 'الاسم الكامل',
    studentNameHint: 'يظهر للمعلمة فقط أثناء المتابعة',
    studentNamePlaceholder: 'اكتب اسمك هنا',
    studentNameError: 'يرجى كتابة الاسم قبل الدخول',
    joinPrompt: 'أدخل اسمك للبدء في أنشطة الحصة',
    saved: 'تم الحفظ',
    saving: 'جارٍ الحفظ',
    offlineSaved: 'محفوظ محلياً بانتظار الاتصال',
    raiseHand: 'طلب مساعدة',
    handRaised: 'تم إرسال طلب المساعدة',
    prevSlide: 'السابق',
    nextSlide: 'التالي',
    submitWork: 'تسليم الإجابات',
    submitted: 'تم التسليم',
    submittedNotice: 'تم إرسال إجاباتك للمعلمة بنجاح، ويمكنك تعديلها حتى تنتهي الحصة',
    pausedTitle: 'الانتباه إلى شاشة الزوم',
    pausedBody: 'أوقفت المعلمة ورقة العمل مؤقتاً لشرح نقطة مهمة على زوم. ستفتح الورقة تلقائياً فور المتابعة',
    lockedByTeacher: 'المعلمة ثبتت العرض على هذه الشريحة حالياً',
    teacherFeedback: 'ملاحظة المعلمة',
    statusReviewed: 'تمت المراجعة',
    statusExcellent: 'إجابة ممتازة',
    statusRevise: 'يحتاج تعديلاً',
    writeAnswerPlaceholder: 'اكتب إجابتك هنا',
    words: 'كلمة',
    clearCanvas: 'مسح',
    undo: 'تراجع',
    pen: 'قلم',
    eraser: 'ممحاة',
    matchLeftTitle: 'العمود الأول',
    matchRightTitle: 'العمود الثاني',
    matchHint: 'اسحبي العنصر ببطء أو سرعة لتوصيله بالعمود الثاني، أو اضغطي للتوصيل السريع',
    resetMatch: 'إعادة التوصيل',
    tabClasses: 'الحصص',
    tabWorkflow: 'كيف تعمل الحصة',
    tabCloud: 'حالة الربط',
    dragHintTeacher: 'اسحبي البطاقات لترتيب أولوية العرض على زوم',
    doneLabel: 'تم التنفيذ',
    exportedLabel: 'تم التصدير',
    copiedShort: 'تم النسخ',
    themeLabel: 'المظهر',
    // Teacher dashboard
    teacherPortal: 'لوحة المعلمة',
    backToHub: 'كل الحصص',
    signInTitle: 'تسجيل دخول المعلمة',
    signInDesc: 'هذه اللوحة مخصصة للمعلمة فقط لعرض إجابات الطلاب والتحكم في سير الحصة',
    signInGoogle: 'الدخول بحساب Google',
    signInEmail: 'الدخول بالبريد وكلمة المرور',
    signInPreview: 'فتح لوحة المعاينة المحلية',
    emailLabel: 'البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    signOut: 'تسجيل الخروج',
    unauthorized: 'هذا الحساب غير مصرح له بالدخول إلى لوحة المعلمة',
    statOnline: 'متصلون الآن',
    statSubmitted: 'سلّموا الورقة',
    statHelp: 'طلبات مساعدة',
    statCompletion: 'متوسط الإنجاز',
    viewMatrix: 'جدول المتابعة',
    viewByQuestion: 'عرض حسب السؤال',
    viewByStudent: 'عرض حسب الطالب',
    anonymizeOn: 'إخفاء الأسماء مفعّل',
    anonymizeOff: 'إخفاء الأسماء',
    pauseClass: 'إيقاف شاشات الطلاب',
    resumeClass: 'استئناف الحصة',
    pacingAll: 'تصفح حر للطلاب',
    pacingLock: 'تثبيت على الشريحة',
    exportCsv: 'تصدير CSV',
    printReport: 'طباعة / PDF',
    spotlight: 'عرض مكبّر',
    compareSelected: 'مقارنة المحدد',
    clearCompare: 'إلغاء المقارنة',
    addCompare: 'تحديد للمقارنة',
    selectedCompare: 'محدد للمقارنة',
    noStudentsYet: 'لا يوجد طلاب متصلون في هذه الجلسة بعد. انسخ رابط الزوم وأرسله في المحادثة',
    studentColumn: 'الطالب',
    statusColumn: 'الحالة',
    online: 'متصل',
    offline: 'غير متصل',
    answered: 'أجاب',
    emptyAnswer: 'لم يجب بعد',
    feedbackPlaceholder: 'اكتب ملاحظة تظهر فوراً للطالب',
    sendFeedback: 'إرسال الملاحظة',
    feedbackSent: 'تم إرسال الملاحظة',
    participantAlias: 'مشارك',
    close: 'إغلاق',
    newSession: 'جلسة جديدة',
    sessionCodePrompt: 'رمز الجلسة النشطة',
    changeSession: 'تبديل',
    allQuestions: 'الأسئلة',
    studentsList: 'الطلاب',
    studentLinkShort: 'رابط الطالب للزوم'
  },
  en: {
    brand: 'Wedad Classroom Studio',
    hubTitle: 'Wedad Interactive Classes',
    hubSubtitle: 'Live Zoom lesson links for students in Saudi Arabia with real-time answer saving and teacher walkthrough tools',
    cloudConnected: 'Cloud synced',
    localPreview: 'Local preview mode',
    localPreviewNote: 'Changes sync instantly between browser tabs for testing. Connect the free Firebase project to save student answers online',
    cloudConnectedNote: 'Student responses save and sync live to the teacher dashboard',
    classesHeading: 'Classes',
    openStudent: 'Open as student',
    openTeacher: 'Teacher dashboard',
    copyZoomLink: 'Copy Zoom link',
    linkCopied: 'Class link copied',
    slidesCount: 'slides',
    questionsCount: 'questions',
    sessionLabel: 'Session code',
    sessionHint: 'Keep the default or enter a group name such as sat-group',
    enterClass: 'Join class',
    studentNameLabel: 'Full name',
    studentNameHint: 'Visible only to your teacher during review',
    studentNamePlaceholder: 'Enter your name',
    studentNameError: 'Enter your name to join the class',
    joinPrompt: 'Enter your name to begin the class activities',
    saved: 'Saved',
    saving: 'Saving',
    offlineSaved: 'Saved locally, waiting for connection',
    raiseHand: 'Ask for help',
    handRaised: 'Help requested',
    prevSlide: 'Previous',
    nextSlide: 'Next',
    submitWork: 'Submit answers',
    submitted: 'Submitted',
    submittedNotice: 'Your answers have been sent to your teacher. You can keep editing until the class ends',
    pausedTitle: 'Eyes on Zoom',
    pausedBody: 'Your teacher paused the worksheet to explain something on Zoom. Your work will unlock automatically',
    lockedByTeacher: 'Your teacher has focused the class on this slide',
    teacherFeedback: 'Teacher note',
    statusReviewed: 'Reviewed',
    statusExcellent: 'Strong answer',
    statusRevise: 'Needs revision',
    writeAnswerPlaceholder: 'Write your answer here',
    words: 'words',
    clearCanvas: 'Clear',
    undo: 'Undo',
    pen: 'Pen',
    eraser: 'Eraser',
    matchLeftTitle: 'Column A',
    matchRightTitle: 'Column B',
    matchHint: 'Drag any card onto its match on the opposite side, or tap to pair',
    resetMatch: 'Reset pairs',
    tabClasses: 'Classes',
    tabWorkflow: 'How it works',
    tabCloud: 'Cloud status',
    dragHintTeacher: 'Drag cards to reorder your Zoom walkthrough sequence',
    doneLabel: 'Done',
    exportedLabel: 'Exported',
    copiedShort: 'Copied',
    themeLabel: 'Theme',
    // Teacher dashboard
    teacherPortal: 'Teacher dashboard',
    backToHub: 'All classes',
    signInTitle: 'Teacher sign in',
    signInDesc: 'Restricted to the class teacher for live student monitoring and walkthrough controls',
    signInGoogle: 'Continue with Google',
    signInEmail: 'Sign in with email',
    signInPreview: 'Open local preview dashboard',
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    signOut: 'Sign out',
    unauthorized: 'This account is not authorized to open the teacher dashboard',
    statOnline: 'Online now',
    statSubmitted: 'Submitted',
    statHelp: 'Help requests',
    statCompletion: 'Average completion',
    viewMatrix: 'Progress matrix',
    viewByQuestion: 'By question',
    viewByStudent: 'By student',
    anonymizeOn: 'Names hidden',
    anonymizeOff: 'Hide names',
    pauseClass: 'Pause student screens',
    resumeClass: 'Resume class',
    pacingAll: 'Free navigation',
    pacingLock: 'Lock to slide',
    exportCsv: 'Export CSV',
    printReport: 'Print / PDF',
    spotlight: 'Spotlight',
    compareSelected: 'Compare selected',
    clearCompare: 'Clear selection',
    addCompare: 'Select to compare',
    selectedCompare: 'Selected',
    noStudentsYet: 'No students have joined this session yet. Copy the Zoom link and paste it into chat',
    studentColumn: 'Student',
    statusColumn: 'Status',
    online: 'Online',
    offline: 'Offline',
    answered: 'Answered',
    emptyAnswer: 'No answer yet',
    feedbackPlaceholder: 'Write a private note that appears live for this student',
    sendFeedback: 'Send note',
    feedbackSent: 'Note sent',
    participantAlias: 'Participant',
    close: 'Close',
    newSession: 'New session',
    sessionCodePrompt: 'Active session code',
    changeSession: 'Switch',
    allQuestions: 'Questions',
    studentsList: 'Students',
    studentLinkShort: 'Student Zoom link'
  }
};

export function getLang(defaultLang = 'ar') {
  const urlLang = new URLSearchParams(window.location.search).get('lang');
  if (urlLang === 'ar' || urlLang === 'en') {
    try { localStorage.setItem(STORAGE_KEY, urlLang); } catch {}
    return urlLang;
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {}
  return defaultLang;
}

export function applyLang(lang) {
  const valid = lang === 'en' ? 'en' : 'ar';
  document.documentElement.lang = valid;
  document.documentElement.dir = valid === 'ar' ? 'rtl' : 'ltr';
  try { localStorage.setItem(STORAGE_KEY, valid); } catch {}
  return valid;
}

export function t(key, lang = getLang()) {
  return STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
}

export function pickText(value, lang = getLang()) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[lang] ?? value.ar ?? value.en ?? '';
}

export function formatNum(n, lang = getLang()) {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US').format(n);
}

export function formatTime(ts, lang = getLang()) {
  if (!ts) return '';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(ts));
}

export function createLangSwitcher(currentLang, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'seg-control';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', 'Language');

  const opts = [
    { id: 'ar', label: 'العربية' },
    { id: 'en', label: 'EN' }
  ];

  opts.forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn';
    btn.textContent = opt.label;
    btn.setAttribute('aria-pressed', String(currentLang === opt.id));
    btn.addEventListener('click', () => {
      if (opt.id === currentLang) return;
      applyLang(opt.id);
      onChange(opt.id);
    });
    wrap.appendChild(btn);
  });

  return wrap;
}
