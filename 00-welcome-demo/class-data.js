/* Starter Interactive Class 00 — Bilingual Demo
 * Demonstrates all five built-in interactive widgets so Wedad can test live Zoom sync
 * before we author each real class inside its own named folder in "Classes work/".
 */

export const CLASS_DATA = {
  id: '00-welcome-demo',
  defaultSession: 'live-demo',
  defaultLang: 'ar',
  title: {
    ar: 'حصة تجريبية — جولة في الأنشطة التفاعلية',
    en: 'Starter demo — Interactive classroom tour'
  },
  subtitle: {
    ar: 'جرّبي الإجابة هنا كطالبة وراقبي ظهور إجاباتك مباشرة في لوحة المعلمة',
    en: 'Try answering as a student and watch your responses sync live in the teacher dashboard'
  },
  slides: [
    {
      id: 'slide-1',
      title: {
        ar: 'البداية والتفاعل السريع',
        en: 'Quick check-in and written thought'
      },
      instructions: {
        ar: 'اختاري إجابة في السؤال الأول ثم اكتبي سطراً قصيراً في السؤال الثاني',
        en: 'Choose an option in question 1, then write a short note in question 2'
      },
      questions: [
        {
          id: 'q1-poll',
          type: 'mcq',
          prompt: {
            ar: 'ما أكثر أداة ستساعدك في الشرح المباشر عبر زوم؟',
            en: 'Which live Zoom tool will help most during your lessons?'
          },
          options: [
            { id: 'live-grid', label: { ar: 'رؤية إجابات كل الطلاب مباشرة أثناء الكتابة', en: 'Seeing every student response appear live while they write' } },
            { id: 'anonymize', label: { ar: 'إخفاء الأسماء عند مشاركة الشاشة ومناقشة الأخطاء', en: 'Hiding names during screen-share walkthroughs' } },
            { id: 'pacing', label: { ar: 'إيقاف شاشات الطلاب أو تثبيتهم على شريحة واحدة', en: 'Pausing student screens or locking everyone to one slide' } },
            { id: 'export', label: { ar: 'حفظ جميع الإجابات وتصديرها بعد الحصة', en: 'Saving and exporting all answers after class' } }
          ]
        },
        {
          id: 'q2-short',
          type: 'long_text',
          prompt: {
            ar: 'اكتبي جملة قصيرة أو فكرة لتجربة الحفظ الفوري والملاحظات الخاصة من المعلمة',
            en: 'Write a short sentence to test live saving and private teacher feedback'
          },
          placeholder: {
            ar: 'مثال: هذه إجابتي التجريبية وتصل فوراً إلى لوحة المعلمة',
            en: 'Example: This test response syncs immediately to the teacher dashboard'
          }
        }
      ]
    },
    {
      id: 'slide-2',
      title: {
        ar: 'التوصيل وملء الفراغات',
        en: 'Pair matching and fill-in-the-blank'
      },
      instructions: {
        ar: 'طابقي كل عنصر بما يناسبه ثم أكملي الجملة',
        en: 'Match each item with its pair, then complete the sentence'
      },
      questions: [
        {
          id: 'q3-match',
          type: 'match',
          prompt: {
            ar: 'طابقي كل أداة بوظيفتها داخل الحصة',
            en: 'Match each classroom control with what it does'
          },
          leftTitle: { ar: 'الأداة', en: 'Control' },
          rightTitle: { ar: 'الوظيفة', en: 'Purpose' },
          pairs: [
            {
              id: 'p1',
              left: { ar: 'إخفاء الأسماء', en: 'Hide names' },
              right: { ar: 'عرض الإجابات على زوم دون إحراج أي طالب', en: 'Walk through answers on Zoom without singling anyone out' }
            },
            {
              id: 'p2',
              left: { ar: 'العرض المكبّر', en: 'Spotlight' },
              right: { ar: 'تكبير إجابة أو مقارنة إجابتين جنباً إلى جنب', en: 'Enlarge one response or compare two side by side' }
            },
            {
              id: 'p3',
              left: { ar: 'إيقاف الشاشات', en: 'Pause screens' },
              right: { ar: 'لفت انتباه الجميع لشرح المعلمة على زوم', en: 'Bring everyone back to listen on Zoom' }
            }
          ],
          rightOrder: ['p2', 'p3', 'p1']
        },
        {
          id: 'q4-blank',
          type: 'fill_blank',
          prompt: {
            ar: 'أكملي الجملة التالية',
            en: 'Complete the sentence below'
          },
          template: {
            ar: 'يفتح الطالب رابط الحصة من محادثة ___ ويكتب ___ ليبدأ الحل مباشرة',
            en: 'Students open the class link from ___ chat and enter their ___ to begin right away'
          }
        }
      ]
    },
    {
      id: 'slide-3',
      title: {
        ar: 'لوح الرسم والحل اليدوي',
        en: 'Drawing and handwriting pad'
      },
      instructions: {
        ar: 'ارسمي شكلاً بسيطاً أو اكتبي معادلة بخط اليد بالماوس أو اللمس ثم اضغطي تسليم الإجابات',
        en: 'Sketch a diagram or handwrite a short solution by mouse or touch, then submit'
      },
      questions: [
        {
          id: 'q5-draw',
          type: 'canvas',
          prompt: {
            ar: 'مساحة الرسم والكتابة الحرة',
            en: 'Freehand drawing and annotation space'
          },
          hint: {
            ar: 'تظهر الرسمة كاملة في لوحة المعلمة ويمكن تكبيرها أثناء الشرح على زوم',
            en: 'Your sketch syncs to the teacher dashboard and can be spotlighted over Zoom'
          }
        }
      ]
    }
  ]
};
