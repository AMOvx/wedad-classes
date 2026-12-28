/* Wedad Classroom Studio — Class Hub Controller
 * Lists all class folders registered in CLASSES_REGISTRY with direct Student, Teacher, and Copy Zoom Link actions.
 */

import { CLASSES_REGISTRY, TEACHER_EMAIL, isFirebaseConfigured } from './firebase-config.js';
import { applyLang, createLangSwitcher, formatNum, getLang, pickText, t } from './i18n.js';
import { createIcon } from './icons.js';
import { copyToClipboard, showToast } from './dialog-utils.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function mountHub() {
  let lang = applyLang(getLang('ar'));
  const cloud = isFirebaseConfigured();
  const root = document.getElementById('app');

  function buildClassUrl(cls, mode) {
    const base = new URL(`./${cls.folder}/index.html`, window.location.href);
    base.searchParams.set('session', cls.defaultSession || 'main');
    base.searchParams.set('lang', lang);
    if (mode === 'teacher') base.searchParams.set('mode', 'teacher');
    return base.toString();
  }

  function render() {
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
      createLangSwitcher(lang, (next) => {
        lang = next;
        render();
      })
    );

    inner.append(brand, meta);
    bar.appendChild(inner);
    root.appendChild(bar);

    // Main Content
    const shell = el('main', 'page-shell enter');

    const header = el('section', 'hub-header');
    const intro = el('div', 'hub-intro margin-accent');
    intro.append(
      el('h1', '', t('hubTitle', lang)),
      el('p', 'hub-subtitle', t('hubSubtitle', lang))
    );
    header.appendChild(intro);
    shell.appendChild(header);

    // Connection Status Strip
    const strip = el('section', 'setup-strip');
    const left = el('div', 'status-inline');
    left.append(
      el('span', cloud ? 'status-dot status-dot--live' : 'status-dot status-dot--warn'),
      el('span', 'field-label', cloud ? t('cloudConnected', lang) : t('localPreview', lang))
    );
    const note = el('span', 'field-hint', cloud ? t('cloudConnectedNote', lang) : t('localPreviewNote', lang));
    strip.append(left, note);
    shell.appendChild(strip);

    // Class Cards Grid
    const grid = el('section', 'class-grid');
    grid.setAttribute('aria-label', t('classesHeading', lang));

    CLASSES_REGISTRY.forEach((cls) => {
      const card = el('article', 'class-card');

      const top = el('div', 'class-card-top');
      const metaRow = el('div', 'class-card-meta');
      metaRow.append(
        el('span', 'mono', `#${cls.code}`),
        el('span', '', pickText(cls.subject, lang))
      );

      const title = el('h2', '', pickText(cls.title, lang));
      const summary = el('p', 'question-desc', pickText(cls.summary, lang));

      const counts = el('div', 'toolbar-group');
      counts.append(
        el('span', 'tag mono', `${formatNum(cls.slides, lang)} ${t('slidesCount', lang)}`),
        el('span', 'tag mono', `${formatNum(cls.questions, lang)} ${t('questionsCount', lang)}`)
      );

      top.append(metaRow, title, summary, counts);

      const actions = el('div', 'class-card-actions');

      const teacherLink = el('a', 'btn btn--primary btn--sm');
      teacherLink.href = buildClassUrl(cls, 'teacher');
      teacherLink.append(createIcon('grid'), el('span', '', t('openTeacher', lang)));

      const studentLink = el('a', 'btn btn--secondary btn--sm');
      studentLink.href = buildClassUrl(cls, 'student');
      studentLink.target = '_blank';
      studentLink.rel = 'noopener';
      studentLink.append(createIcon('external'), el('span', '', t('openStudent', lang)));

      const copyBtn = el('button', 'btn btn--ghost btn--sm');
      copyBtn.type = 'button';
      copyBtn.append(createIcon('copy'), el('span', '', t('copyZoomLink', lang)));
      copyBtn.addEventListener('click', async () => {
        await copyToClipboard(buildClassUrl(cls, 'student'));
        showToast(t('linkCopied', lang));
      });

      actions.append(teacherLink, studentLink, copyBtn);
      card.append(top, actions);
      grid.appendChild(card);
    });

    shell.appendChild(grid);
    root.appendChild(shell);
  }

  render();
}

mountHub();
