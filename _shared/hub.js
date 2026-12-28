/* Wedad Classroom Studio — Class Hub Controller
 * Features all 8 bespoke kinetics:
 *   Dark Mode Wipe, Text Decode on tab switches, Toggle Squash, Magnetic Buttons,
 *   Bottom Tabs with Tab Pill Glide, Button-to-Progress Copy, Velocity Tilt Drag cards,
 *   and Crossfade Icons with Blur.
 */

import { CLASSES_REGISTRY, TEACHER_EMAIL, isFirebaseConfigured } from './firebase-config.js';
import { applyLang, createLangSwitcher, formatNum, getLang, pickText, t } from './i18n.js';
import { createIcon } from './icons.js';
import { copyToClipboard, showToast } from './dialog-utils.js';
import {
  attachVelocityDrag,
  createBottomTabBar,
  createProgressButton,
  createSquashToggle,
  createThemeWipeButton,
  decodeText,
  initThemeSync,
  makeMagnetic
} from './kinetics.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function mountHub() {
  let lang = applyLang(getLang('ar'));
  const cloud = isFirebaseConfigured();
  let activeTab = 'classes'; // 'classes' | 'workflow' | 'cloud'
  let shouldDecode = false;
  let compactMode = false;
  let classOrder = CLASSES_REGISTRY.map((c) => c.folder);
  let activeDock = null;
  const root = document.getElementById('app');

  initThemeSync(() => render());

  function buildClassUrl(cls, mode) {
    const base = new URL(`./${cls.folder}/index.html`, window.location.href);
    base.searchParams.set('session', cls.defaultSession || 'main');
    base.searchParams.set('lang', lang);
    if (mode === 'teacher') base.searchParams.set('mode', 'teacher');
    return base.toString();
  }

  function orderedClasses() {
    return classOrder
      .map((f) => CLASSES_REGISTRY.find((c) => c.folder === f))
      .filter(Boolean);
  }

  function renderClassesTab(shell) {
    const strip = el('section', 'setup-strip');
    const left = el('div', 'status-inline');
    left.append(
      el('span', cloud ? 'status-dot status-dot--live' : 'status-dot status-dot--warn'),
      el('span', 'field-label', cloud ? t('cloudConnected', lang) : t('localPreview', lang))
    );
    const right = el('div', 'toolbar-group');
    right.append(
      createSquashToggle({
        label: lang === 'ar' ? 'عرض مضغوط' : 'Compact cards',
        checked: compactMode,
        iconOff: 'grid',
        iconOn: 'layers',
        onChange: (next) => {
          compactMode = next;
          render();
        }
      })
    );
    strip.append(left, right);
    shell.appendChild(strip);

    const grid = el('section', 'class-grid');
    grid.setAttribute('aria-label', t('classesHeading', lang));

    orderedClasses().forEach((cls) => {
      const card = el('article', compactMode ? 'class-card card--compact' : 'class-card');
      card.dataset.folder = cls.folder;

      const top = el('div', 'class-card-top');
      const metaRow = el('div', 'class-card-meta');
      const codeGroup = el('span', 'status-inline');
      codeGroup.append(
        el('span', 'drag-grip', ''),
        el('span', 'mono', `#${cls.code}`)
      );
      codeGroup.firstChild.appendChild(createIcon('grip'));
      metaRow.append(codeGroup, el('span', '', pickText(cls.subject, lang)));

      const title = el('h2', '', pickText(cls.title, lang));
      top.append(metaRow, title);

      if (!compactMode) {
        top.append(el('p', 'question-desc', pickText(cls.summary, lang)));
      }

      const counts = el('div', 'toolbar-group');
      counts.append(
        el('span', 'tag mono', `${formatNum(cls.slides, lang)} ${t('slidesCount', lang)}`),
        el('span', 'tag mono', `${formatNum(cls.questions, lang)} ${t('questionsCount', lang)}`)
      );
      top.append(counts);

      const actions = el('div', 'class-card-actions');

      const teacherLink = el('a', 'btn btn--primary btn--sm');
      teacherLink.href = buildClassUrl(cls, 'teacher');
      teacherLink.append(createIcon('grid'), el('span', '', t('openTeacher', lang)));
      makeMagnetic(teacherLink);

      const studentLink = el('a', 'btn btn--secondary btn--sm');
      studentLink.href = buildClassUrl(cls, 'student');
      studentLink.target = '_blank';
      studentLink.rel = 'noopener';
      studentLink.append(createIcon('external'), el('span', '', t('openStudent', lang)));
      makeMagnetic(studentLink);

      const copyBtn = createProgressButton({
        className: 'btn btn--ghost btn--sm',
        iconName: 'copy',
        label: t('copyZoomLink', lang),
        doneLabel: t('copiedShort', lang),
        magnetic: false,
        onAction: async () => {
          await copyToClipboard(buildClassUrl(cls, 'student'));
          showToast(t('linkCopied', lang));
        }
      });

      actions.append(teacherLink, studentLink, copyBtn);
      card.append(top, actions);

      // Velocity Tilt Drag to reorder syllabus cards
      attachVelocityDrag(card, {
        dropSelector: '.class-card',
        onDrop: (targetCard) => {
          const from = classOrder.indexOf(cls.folder);
          const to = classOrder.indexOf(targetCard.dataset.folder);
          if (from >= 0 && to >= 0 && from !== to) {
            classOrder.splice(from, 1);
            classOrder.splice(to, 0, cls.folder);
            render();
          }
        }
      });

      grid.appendChild(card);
    });

    shell.appendChild(grid);
  }

  function renderWorkflowTab(shell) {
    const steps = lang === 'ar'
      ? [
          { n: '01', title: 'إرسال الرابط في محادثة زوم', body: 'انسخي رابط الطالب من أي حصة وأرسليه في المحادثة. يدخل الطالب باسمه فقط دون حساب أو تحميل برامج.' },
          { n: '02', title: 'متابعة الإجابات لحظياً', body: 'افتحي لوحة المعلمة لمتابعة تقدم كل طالب مباشرة، إيقاف الشاشات أثناء الشرح، أو تثبيت الجميع على شريحة واحدة.' },
          { n: '03', title: 'المناقشة الآمنة والتصدير', body: 'فعّلي إخفاء الأسماء قبل مشاركة الشاشة على زوم، كبّري إجابة أو قارني إجابتين معاً، وصدّري النتائج بصيغة CSV أو PDF.' }
        ]
      : [
          { n: '01', title: 'Paste one link into Zoom chat', body: 'Copy the student link for any class folder and drop it into Zoom chat. Students enter their name and start immediately with zero installs.' },
          { n: '02', title: 'Watch answers arrive live', body: 'Open the Teacher Dashboard to monitor every student in real time, pause screens for explanations, or lock everyone onto the active slide.' },
          { n: '03', title: 'Walk through safely and export', body: 'Toggle Hide names before sharing your screen on Zoom, spotlight or compare responses side by side, and export results to CSV or PDF.' }
        ];

    const grid = el('section', 'class-grid');
    steps.forEach((s) => {
      const card = el('article', 'card card--sheet');
      const stack = el('div', 'class-card-top');
      stack.append(
        el('span', 'mono question-num', s.n),
        el('h2', '', s.title),
        el('p', 'question-desc', s.body)
      );
      card.appendChild(stack);
      grid.appendChild(card);
    });
    shell.appendChild(grid);
  }

  function renderCloudTab(shell) {
    const card = el('section', 'card card--sheet');
    const stack = el('div', 'class-card-top');
    const statusRow = el('div', 'status-inline');
    statusRow.append(
      el('span', cloud ? 'status-dot status-dot--live' : 'status-dot status-dot--warn'),
      el('span', 'field-label', cloud ? t('cloudConnected', lang) : t('localPreview', lang))
    );
    stack.append(
      statusRow,
      el('p', 'question-desc', cloud ? t('cloudConnectedNote', lang) : t('localPreviewNote', lang))
    );
    const meta = el('div', 'toolbar-group');
    const emailTag = el('span', 'tag mono');
    const bdi = document.createElement('bdi');
    bdi.textContent = TEACHER_EMAIL;
    emailTag.appendChild(bdi);
    meta.append(
      emailTag,
      el('span', 'tag mono', 'Saudi Arabia · europe-west1'),
      el('span', 'tag', lang === 'ar' ? 'خطة Spark المجانية' : 'Free Spark plan')
    );
    stack.append(meta);
    card.appendChild(stack);
    shell.appendChild(card);
  }

  function render() {
    activeDock?.cleanup?.();
    document.title = t('hubTitle', lang);
    root.replaceChildren();

    // Topbar
    const bar = el('header', 'topbar');
    const inner = el('div', 'topbar-inner');

    const brand = el('div', 'brand');
    const mark = document.createElement('img');
    mark.src = './_shared/icon.svg';
    mark.alt = '';
    mark.className = 'brand-mark';
    brand.append(mark, el('span', '', t('brand', lang)));

    const meta = el('div', 'topbar-meta');
    const emailTag = el('span', 'tag mono');
    const bdi = document.createElement('bdi');
    bdi.textContent = TEACHER_EMAIL;
    emailTag.appendChild(bdi);

    meta.append(
      emailTag,
      createThemeWipeButton(lang),
      createLangSwitcher(lang, (next) => {
        lang = next;
        shouldDecode = true;
        render();
      })
    );

    inner.append(brand, meta);
    bar.appendChild(inner);
    root.appendChild(bar);

    // Main Content
    const shell = el('main', 'page-shell enter');

    const headingMap = {
      classes: t('hubTitle', lang),
      workflow: t('tabWorkflow', lang),
      cloud: t('tabCloud', lang)
    };

    const header = el('section', 'hub-header');
    const intro = el('div', 'hub-intro margin-accent');
    const h1 = el('h1', '', headingMap[activeTab]);
    intro.append(h1, el('p', 'hub-subtitle', t('hubSubtitle', lang)));
    header.appendChild(intro);
    shell.appendChild(header);

    if (shouldDecode) {
      shouldDecode = false;
      decodeText(h1, headingMap[activeTab]);
    }

    if (activeTab === 'classes') renderClassesTab(shell);
    else if (activeTab === 'workflow') renderWorkflowTab(shell);
    else renderCloudTab(shell);

    root.appendChild(shell);

    // Bottom Tab Bar with Tab Pill Glide
    activeDock = createBottomTabBar({
      id: 'hub-dock',
      activeId: activeTab,
      tabs: [
        { id: 'classes', icon: 'book-open', label: t('tabClasses', lang), badge: formatNum(CLASSES_REGISTRY.length, lang) },
        { id: 'workflow', icon: 'sliders', label: t('tabWorkflow', lang) },
        { id: 'cloud', icon: 'cloud', label: t('tabCloud', lang) }
      ],
      onSelect: (nextTab) => {
        activeTab = nextTab;
        shouldDecode = true;
        render();
      }
    });
    root.appendChild(activeDock);
  }

  render();
}

mountHub();
