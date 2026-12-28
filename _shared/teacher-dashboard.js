/* Wedad Classroom Studio — Live Teacher Walkthrough Dashboard
 * Incorporates all 8 bespoke kinetic interactions:
 *   Dark Mode Wipe, Text Decode on tab switches, Toggle Squash (Hide Names & Pause Class),
 *   Magnetic Buttons, Bottom Tabs with Tab Pill Glide (Matrix / By Question / By Student),
 *   Button-to-Progress Morph (Copy Zoom Link / Export CSV / Send Note),
 *   Velocity Tilt Drag to reorder Student Walkthrough Cards, and Crossfade Icons with Blur.
 */

import { createLangSwitcher, formatNum, formatTime, pickText, t } from './i18n.js';
import { createIcon } from './icons.js';
import { createSyncEngine } from './sync-engine.js';
import {
  bindAccessibleFormValidation,
  copyToClipboard,
  enableDialogLightDismissFallback,
  showToast
} from './dialog-utils.js';
import { isAnswered } from './class-engine.js';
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

function flattenQuestions(classData) {
  const out = [];
  classData.slides.forEach((s, slideIndex) => {
    s.questions.forEach((q) => out.push({ ...q, slideIndex, slideTitle: s.title }));
  });
  return out;
}

function formatAnswerPreview(q, val, lang) {
  if (!isAnswered(q, val)) return '';
  if (q.type === 'mcq') {
    const ids = Array.isArray(val) ? val : [val];
    return ids
      .map((id) => {
        const opt = q.options.find((o) => o.id === id);
        return opt ? pickText(opt.label, lang) : id;
      })
      .join(' · ');
  }
  if (q.type === 'short_text' || q.type === 'long_text') {
    return String(val).trim();
  }
  if (q.type === 'fill_blank') {
    return Array.isArray(val) ? val.map((v) => v || '—').join(' / ') : '';
  }
  if (q.type === 'match') {
    return Object.entries(val)
      .map(([leftId, rightId]) => {
        const lp = q.pairs.find((p) => p.id === leftId);
        const rp = q.pairs.find((p) => p.id === rightId);
        return `${lp ? pickText(lp.left, lang) : leftId} → ${rp ? pickText(rp.right, lang) : rightId}`;
      })
      .join('\n');
  }
  if (q.type === 'canvas') {
    return lang === 'ar' ? '[رسم محفوظ]' : '[Saved sketch]';
  }
  return String(val);
}

export function mountTeacherDashboard(classData, { sessionCode, initialLang }) {
  let lang = initialLang;
  let currentSession = sessionCode;
  let sync = createSyncEngine(classData.id, currentSession);
  let authState = { isTeacher: !sync.isCloud, email: sync.teacherEmail, preview: !sync.isCloud };
  let sessionData = { students: {}, control: { paused: false, lockedSlide: null }, feedback: {} };
  let activeView = 'matrix'; // 'matrix' | 'question' | 'student'
  let shouldDecodeHeader = false;
  let anonymize = false;
  let selectedQuestionId = classData.slides[0]?.questions[0]?.id || '';
  let selectedStudentUid = '';
  let customStudentOrder = [];
  const compareUids = new Set();
  let unsubSession = null;
  let unsubAuth = null;
  let activeDock = null;

  initThemeSync();

  const allQuestions = flattenQuestions(classData);
  const root = document.getElementById('app');

  const spotlightDialog = document.createElement('dialog');
  spotlightDialog.className = 'dialog--wide';
  spotlightDialog.setAttribute('closedby', 'any');
  spotlightDialog.setAttribute('aria-labelledby', 'spotlight-title');
  enableDialogLightDismissFallback(spotlightDialog);
  spotlightDialog.addEventListener('close', () => {
    spotlightDialog.returnValue = '';
  });
  document.body.appendChild(spotlightDialog);

  function getSortedStudents() {
    const raw = Object.entries(sessionData.students || {})
      .map(([uid, s]) => ({ uid, ...s }))
      .sort((a, b) => (b.needsHelp ? 1 : 0) - (a.needsHelp ? 1 : 0) || (a.joinedAt || 0) - (b.joinedAt || 0));

    // Apply teacher's manual drag-reordered sequence when present
    if (customStudentOrder.length) {
      const rank = new Map(customStudentOrder.map((id, i) => [id, i]));
      raw.sort((a, b) => {
        const ra = rank.has(a.uid) ? rank.get(a.uid) : 9999;
        const rb = rank.has(b.uid) ? rank.get(b.uid) : 9999;
        return ra - rb;
      });
    }
    return raw;
  }

  function displayName(student, idx) {
    if (!anonymize) return student.name || `${t('participantAlias', lang)} ${formatNum(idx + 1, lang)}`;
    return `${t('participantAlias', lang)} ${formatNum(idx + 1, lang)}`;
  }

  function getStudentZoomUrl() {
    const url = new URL(window.location.href);
    url.hash = '';
    url.searchParams.delete('mode');
    url.searchParams.set('session', sync.sessionId);
    url.searchParams.set('lang', lang);
    return url.toString();
  }

  function startSessionSubscription() {
    unsubSession?.();
    if (!authState.isTeacher) return;
    unsubSession = sync.subscribeTeacherSession((data) => {
      sessionData = data || { students: {}, control: { paused: false, lockedSlide: null }, feedback: {} };
      render();
    });
  }

  function switchSession(nextCode) {
    const clean = String(nextCode || '').trim();
    if (!clean) return;
    currentSession = clean;
    compareUids.clear();
    customStudentOrder = [];
    unsubSession?.();
    sync.destroy();
    sync = createSyncEngine(classData.id, currentSession);
    const url = new URL(window.location.href);
    url.searchParams.set('session', sync.sessionId);
    url.searchParams.set('mode', 'teacher');
    window.history.replaceState({}, '', url.toString());
    startSessionSubscription();
    render();
  }

  function openSpotlight(question, studentEntries) {
    spotlightDialog.replaceChildren();

    const head = el('div', 'dialog-head');
    const titleWrap = el('div', '');
    const title = el('h1', '', pickText(question.prompt, lang));
    title.id = 'spotlight-title';
    title.style.fontSize = 'var(--text-lg)';
    titleWrap.append(title);

    const closeBtn = el('button', 'btn btn--ghost btn--sm');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', t('close', lang));
    closeBtn.append(createIcon('x'));
    closeBtn.addEventListener('click', () => spotlightDialog.close());
    head.append(titleWrap, closeBtn);

    const body = el('div', 'dialog-body');
    const grid = el('div', 'spotlight-grid');
    const sorted = getSortedStudents();

    studentEntries.forEach((stu) => {
      const idx = sorted.findIndex((s) => s.uid === stu.uid);
      const sheet = el('article', 'spotlight-sheet');
      const label = el('div', 'response-card-head');
      const nameBdi = document.createElement('bdi');
      nameBdi.textContent = displayName(stu, idx >= 0 ? idx : 0);
      const nameWrap = el('span', 'field-label');
      nameWrap.appendChild(nameBdi);
      label.append(nameWrap, el('span', 'mono field-hint', formatTime(stu.updatedAt, lang)));
      sheet.appendChild(label);

      const ans = stu.answers?.[question.id];
      if (question.type === 'canvas' && typeof ans === 'string' && ans.startsWith('data:image/')) {
        const img = document.createElement('img');
        img.src = ans;
        img.alt = displayName(stu, idx >= 0 ? idx : 0);
        img.className = 'response-sketch';
        img.style.maxBlockSize = '420px';
        sheet.appendChild(img);
      } else {
        const txt = formatAnswerPreview(question, ans, lang) || t('emptyAnswer', lang);
        sheet.appendChild(el('div', 'spotlight-text', txt));
      }
      grid.appendChild(sheet);
    });

    body.appendChild(grid);

    const foot = el('div', 'dialog-foot');
    const anonSwitch = createSquashToggle({
      label: anonymize ? t('anonymizeOn', lang) : t('anonymizeOff', lang),
      checked: anonymize,
      iconOff: 'eye',
      iconOn: 'eye-off',
      onChange: (next) => {
        anonymize = next;
        openSpotlight(question, studentEntries);
        render();
      }
    });

    const doneBtn = el('button', 'btn btn--primary btn--sm', t('close', lang));
    doneBtn.type = 'button';
    doneBtn.autofocus = true;
    makeMagnetic(doneBtn);
    doneBtn.addEventListener('click', () => spotlightDialog.close());

    foot.append(anonSwitch, doneBtn);
    spotlightDialog.append(head, body, foot);
    if (!spotlightDialog.open) spotlightDialog.showModal();
  }

  function exportCsv() {
    const students = getSortedStudents();
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      t('studentColumn', lang),
      t('statusColumn', lang),
      ...allQuestions.map((q, i) => `Q${i + 1}: ${pickText(q.prompt, lang)}`)
    ];
    const rows = [headers.map(esc).join(',')];

    students.forEach((stu, idx) => {
      const row = [
        displayName(stu, idx),
        stu.submitted ? t('submitted', lang) : stu.online ? t('online', lang) : t('offline', lang),
        ...allQuestions.map((q) => formatAnswerPreview(q, stu.answers?.[q.id], lang))
      ];
      rows.push(row.map(esc).join(','));
    });

    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${classData.id}_${sync.sessionId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function buildTopbar() {
    const bar = el('header', 'topbar');
    const inner = el('div', 'topbar-inner');

    const left = el('div', 'toolbar-group');
    const hubLink = el('a', 'btn btn--ghost btn--sm');
    hubLink.href = '../index.html';
    hubLink.append(createIcon('arrow-left'), el('span', '', t('backToHub', lang)));

    const brand = el('div', 'brand');
    const mark = document.createElement('img');
    mark.src = '../_shared/icon.svg';
    mark.alt = '';
    mark.className = 'brand-mark';
    brand.append(mark, el('span', '', `${pickText(classData.title, lang)} · ${t('teacherPortal', lang)}`));
    left.append(hubLink, brand);

    const right = el('div', 'topbar-meta');
    const modeStatus = el('span', 'status-inline');
    modeStatus.append(
      el('span', sync.isCloud ? 'status-dot status-dot--live' : 'status-dot status-dot--warn'),
      el('span', '', sync.isCloud ? t('cloudConnected', lang) : t('localPreview', lang))
    );
    right.appendChild(modeStatus);

    if (authState.isTeacher && sync.isCloud) {
      const outBtn = el('button', 'btn btn--ghost btn--sm');
      outBtn.type = 'button';
      outBtn.append(createIcon('log-out'), el('span', '', t('signOut', lang)));
      outBtn.addEventListener('click', () => sync.signOutTeacher());
      right.appendChild(outBtn);
    }

    right.append(
      createThemeWipeButton(lang),
      createLangSwitcher(lang, (next) => {
        lang = next;
        shouldDecodeHeader = true;
        document.title = `${pickText(classData.title, lang)} — ${t('teacherPortal', lang)}`;
        render();
      })
    );

    inner.append(left, right);
    bar.appendChild(inner);
    return bar;
  }

  function renderSignInGate() {
    const shell = el('main', 'page-shell page-shell--narrow enter');
    const wrap = el('div', 'join-wrap');
    const card = el('section', 'card card--sheet');

    card.append(
      el('h1', '', t('signInTitle', lang)),
      el('p', 'hub-subtitle', t('signInDesc', lang))
    );

    const emailNote = el('p', 'field-hint');
    emailNote.style.marginBlockStart = '12px';
    const bdi = document.createElement('bdi');
    bdi.className = 'mono';
    bdi.textContent = sync.teacherEmail;
    emailNote.append(bdi);
    card.appendChild(emailNote);

    const errBanner = el('p', 'error-msg');
    errBanner.style.marginBlockStart = '12px';

    const googleBtn = el('button', 'btn btn--accent btn--lg', t('signInGoogle', lang));
    googleBtn.type = 'button';
    googleBtn.style.marginBlockStart = '20px';
    googleBtn.style.inlineSize = '100%';
    makeMagnetic(googleBtn);
    googleBtn.addEventListener('click', async () => {
      errBanner.style.display = 'none';
      try {
        await sync.signInTeacherGoogle();
      } catch (err) {
        errBanner.textContent = err.message === 'UNAUTHORIZED' ? t('unauthorized', lang) : err.message;
        errBanner.style.display = 'block';
      }
    });

    const form = el('form', 'join-form');
    const emailField = el('div', 'field');
    const emailLbl = el('label', 'field-label', t('emailLabel', lang));
    emailLbl.htmlFor = 'teacher-email';
    const emailInp = el('input', 'input input--ltr');
    emailInp.id = 'teacher-email';
    emailInp.type = 'email';
    emailInp.required = true;
    emailInp.value = sync.teacherEmail;
    emailField.append(emailLbl, emailInp);

    const passField = el('div', 'field');
    const passLbl = el('label', 'field-label', t('passwordLabel', lang));
    passLbl.htmlFor = 'teacher-pass';
    const passInp = el('input', 'input input--ltr');
    passInp.id = 'teacher-pass';
    passInp.type = 'password';
    passInp.required = true;
    passField.append(passLbl, passInp);

    const emailBtn = el('button', 'btn btn--secondary btn--lg', t('signInEmail', lang));
    emailBtn.type = 'submit';
    makeMagnetic(emailBtn);
    form.append(emailField, passField, emailBtn);
    bindAccessibleFormValidation(form);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      errBanner.style.display = 'none';
      try {
        await sync.signInTeacherEmail(emailInp.value, passInp.value);
      } catch (err) {
        errBanner.textContent = err.message === 'UNAUTHORIZED' ? t('unauthorized', lang) : err.message;
        errBanner.style.display = 'block';
      }
    });

    card.append(googleBtn, errBanner, form);
    wrap.appendChild(card);
    shell.appendChild(wrap);
    return shell;
  }

  function renderDashboardBody() {
    const shell = el('main', 'page-shell enter');
    const students = getSortedStudents();
    const ctrl = sessionData.control || { paused: false, lockedSlide: null };

    // View Title Header (Text Decode fires when switching bottom tabs)
    const viewTitles = {
      matrix: t('viewMatrix', lang),
      question: t('viewByQuestion', lang),
      student: t('viewByStudent', lang)
    };
    const headRow = el('div', 'margin-accent');
    headRow.style.marginBlockEnd = '20px';
    const viewTitleEl = el('h1', '', viewTitles[activeView]);
    headRow.appendChild(viewTitleEl);
    shell.appendChild(headRow);
    if (shouldDecodeHeader) {
      shouldDecodeHeader = false;
      decodeText(viewTitleEl, viewTitles[activeView]);
    }

    // Session & Zoom Link Strip
    const sessionBar = el('section', 'setup-strip');
    const sessLeft = el('div', 'toolbar-group');
    const sessLabel = el('span', 'field-label', t('sessionCodePrompt', lang));
    const sessInput = el('input', 'input input--ltr mono');
    sessInput.style.inlineSize = '160px';
    sessInput.style.minBlockSize = '34px';
    sessInput.value = sync.sessionId;
    sessInput.setAttribute('aria-label', t('sessionCodePrompt', lang));

    const switchBtn = el('button', 'btn btn--secondary btn--sm', t('changeSession', lang));
    switchBtn.type = 'button';
    switchBtn.addEventListener('click', () => switchSession(sessInput.value));
    sessInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') switchSession(sessInput.value);
    });
    sessLeft.append(sessLabel, sessInput, switchBtn);

    const sessRight = el('div', 'toolbar-group');
    // Button-to-Progress + Magnetic on Copy Zoom Link
    const copyLinkBtn = createProgressButton({
      className: 'btn btn--accent btn--sm',
      iconName: 'copy',
      label: t('copyZoomLink', lang),
      doneLabel: t('copiedShort', lang),
      magnetic: true,
      onAction: async () => {
        await copyToClipboard(getStudentZoomUrl());
        showToast(t('linkCopied', lang));
      }
    });

    const openStuBtn = el('a', 'btn btn--secondary btn--sm');
    openStuBtn.href = getStudentZoomUrl();
    openStuBtn.target = '_blank';
    openStuBtn.rel = 'noopener';
    openStuBtn.append(createIcon('external'), el('span', '', t('openStudent', lang)));
    makeMagnetic(openStuBtn);

    sessRight.append(copyLinkBtn, openStuBtn);
    sessionBar.append(sessLeft, sessRight);
    shell.appendChild(sessionBar);

    // Compact Stat Cards
    const onlineCount = students.filter((s) => s.online).length;
    const submittedCount = students.filter((s) => s.submitted).length;
    const helpCount = students.filter((s) => s.needsHelp).length;
    const avgPct = students.length
      ? Math.round(
          (students.reduce((sum, s) => {
            const done = allQuestions.filter((q) => isAnswered(q, s.answers?.[q.id])).length;
            return sum + (allQuestions.length ? done / allQuestions.length : 0);
          }, 0) /
            students.length) *
            100
        )
      : 0;

    const stats = el('section', 'stats-row');
    [
      { label: t('statOnline', lang), val: `${formatNum(onlineCount, lang)} / ${formatNum(students.length, lang)}` },
      { label: t('statSubmitted', lang), val: formatNum(submittedCount, lang) },
      { label: t('statHelp', lang), val: formatNum(helpCount, lang), accent: helpCount > 0 },
      { label: t('statCompletion', lang), val: `${formatNum(avgPct, lang)}%` }
    ].forEach((sd) => {
      const card = el('div', 'stat-card');
      card.append(
        el('span', 'stat-label', sd.label),
        el('span', sd.accent ? 'stat-value stat-value--accent' : 'stat-value', sd.val)
      );
      stats.appendChild(card);
    });
    shell.appendChild(stats);

    // Zoom Controls Strip (Toggle Squash + Crossfade Blur Icons + Button-to-Progress Export)
    const toolbar = el('section', 'dashboard-toolbar');

    const togglesGroup = el('div', 'toolbar-group');
    togglesGroup.append(
      createSquashToggle({
        label: anonymize ? t('anonymizeOn', lang) : t('anonymizeOff', lang),
        checked: anonymize,
        iconOff: 'eye',
        iconOn: 'eye-off',
        onChange: (next) => {
          anonymize = next;
          render();
        }
      }),
      createSquashToggle({
        label: ctrl.paused ? t('resumeClass', lang) : t('pauseClass', lang),
        checked: Boolean(ctrl.paused),
        iconOff: 'pause',
        iconOn: 'play',
        danger: true,
        onChange: (next) => {
          sync.updateControl({ paused: next });
        }
      })
    );

    const rightControls = el('div', 'toolbar-group');

    const pacingSel = el('select', 'select');
    pacingSel.style.inlineSize = 'auto';
    pacingSel.style.minBlockSize = '34px';
    pacingSel.style.fontSize = 'var(--text-xs)';
    pacingSel.setAttribute('aria-label', t('pacingLock', lang));
    const freeOpt = el('option', '', t('pacingAll', lang));
    freeOpt.value = '';
    pacingSel.appendChild(freeOpt);
    classData.slides.forEach((s, idx) => {
      const o = el('option', '', `${t('pacingLock', lang)} ${formatNum(idx + 1, lang)}`);
      o.value = String(idx);
      if (ctrl.lockedSlide === idx) o.selected = true;
      pacingSel.appendChild(o);
    });
    pacingSel.addEventListener('change', () => {
      const val = pacingSel.value === '' ? null : Number(pacingSel.value);
      sync.updateControl({ lockedSlide: val });
    });

    // Button-to-Progress Morph on Export CSV
    const csvBtn = createProgressButton({
      className: 'btn btn--secondary btn--sm',
      iconName: 'download',
      label: t('exportCsv', lang),
      doneLabel: t('exportedLabel', lang),
      magnetic: true,
      onAction: async () => {
        exportCsv();
      }
    });

    const printBtn = el('button', 'btn btn--ghost btn--sm');
    printBtn.type = 'button';
    printBtn.append(createIcon('printer'), el('span', '', t('printReport', lang)));
    printBtn.addEventListener('click', () => window.print());

    rightControls.append(pacingSel, csvBtn, printBtn);
    toolbar.append(togglesGroup, rightControls);
    shell.appendChild(toolbar);

    if (students.length === 0) {
      const empty = el('section', 'card');
      empty.appendChild(el('p', 'hub-subtitle', t('noStudentsYet', lang)));
      shell.appendChild(empty);
      return shell;
    }

    if (activeView === 'matrix') shell.appendChild(renderMatrixView(students));
    else if (activeView === 'question') shell.appendChild(renderByQuestionView(students));
    else shell.appendChild(renderByStudentView(students));

    return shell;
  }

  function renderMatrixView(students) {
    const wrap = el('div', 'table-wrapper');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-labelledby', 'matrix-caption');

    const table = el('table', 'matrix-table');
    const caption = el('caption', '', `${pickText(classData.title, lang)} — ${t('viewMatrix', lang)}`);
    caption.id = 'matrix-caption';
    table.appendChild(caption);

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    headRow.append(el('th', '', t('studentColumn', lang)), el('th', '', t('statusColumn', lang)));
    allQuestions.forEach((q, i) => {
      const th = el('th', 'mono', `Q${formatNum(i + 1, lang)}`);
      th.title = pickText(q.prompt, lang);
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    students.forEach((stu, idx) => {
      const tr = document.createElement('tr');

      const nameTh = document.createElement('th');
      const nameRow = el('div', 'status-inline');
      nameRow.append(el('span', stu.online ? 'status-dot status-dot--live' : 'status-dot'));
      const nameBtn = el('button', 'cell-btn');
      nameBtn.type = 'button';
      const bdi = document.createElement('bdi');
      bdi.textContent = displayName(stu, idx);
      nameBtn.appendChild(bdi);
      nameBtn.addEventListener('click', () => {
        selectedStudentUid = stu.uid;
        activeView = 'student';
        shouldDecodeHeader = true;
        render();
      });
      nameRow.appendChild(nameBtn);
      nameTh.appendChild(nameRow);
      tr.appendChild(nameTh);

      const statusTd = document.createElement('td');
      statusTd.dataset.label = t('statusColumn', lang);
      if (stu.needsHelp) {
        const helpTag = el('button', 'tag tag--warn');
        helpTag.type = 'button';
        helpTag.append(createIcon('hand'), el('span', '', t('handRaised', lang)));
        helpTag.addEventListener('click', () => sync.clearStudentHelp(stu.uid));
        statusTd.appendChild(helpTag);
      } else if (stu.submitted) {
        statusTd.appendChild(el('span', 'tag tag--positive', t('submitted', lang)));
      } else {
        statusTd.appendChild(el('span', 'field-hint', stu.online ? t('online', lang) : t('offline', lang)));
      }
      tr.appendChild(statusTd);

      allQuestions.forEach((q, qi) => {
        const td = document.createElement('td');
        td.dataset.label = `Q${formatNum(qi + 1, lang)}`;
        const ans = stu.answers?.[q.id];
        const done = isAnswered(q, ans);
        const btn = el('button', 'cell-btn');
        btn.type = 'button';
        btn.append(
          el('span', done ? 'status-dot status-dot--live' : 'status-dot'),
          el('span', '', done ? formatAnswerPreview(q, ans, lang).slice(0, 26) : '—')
        );
        btn.addEventListener('click', () => openSpotlight(q, [stu]));
        td.appendChild(btn);
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function renderByQuestionView(students) {
    const layout = el('div', 'walkthrough-layout');
    const activeQ = allQuestions.find((q) => q.id === selectedQuestionId) || allQuestions[0];
    selectedQuestionId = activeQ.id;

    const side = el('aside', 'question-sidebar');
    side.appendChild(el('span', 'field-hint', t('allQuestions', lang)));
    allQuestions.forEach((q, idx) => {
      const answeredCount = students.filter((s) => isAnswered(q, s.answers?.[q.id])).length;
      const item = el('button', 'sidebar-item');
      item.type = 'button';
      if (q.id === activeQ.id) item.setAttribute('aria-current', 'true');
      const label = el('span', '', `${formatNum(idx + 1, lang)}. ${pickText(q.prompt, lang).slice(0, 28)}`);
      const count = el('span', 'mono field-hint', `${formatNum(answeredCount, lang)}/${formatNum(students.length, lang)}`);
      item.append(label, count);
      item.addEventListener('click', () => {
        selectedQuestionId = q.id;
        compareUids.clear();
        render();
        const heading = root.querySelector('[data-question-heading]');
        if (heading) decodeText(heading, pickText(q.prompt, lang));
      });
      side.appendChild(item);
    });

    const stage = el('section', '');
    const qBanner = el('div', 'card');
    qBanner.style.marginBlockEnd = '20px';

    const bannerTop = el('div', 'response-card-head');
    const qTitleEl = el('h2', '', pickText(activeQ.prompt, lang));
    qTitleEl.dataset.questionHeading = 'true';
    bannerTop.append(qTitleEl);

    if (compareUids.size > 0) {
      const cmpActions = el('div', 'toolbar-group');
      const cmpBtn = el('button', 'btn btn--accent btn--sm');
      cmpBtn.type = 'button';
      cmpBtn.append(
        createIcon('maximize'),
        el('span', '', `${t('compareSelected', lang)} (${formatNum(compareUids.size, lang)})`)
      );
      makeMagnetic(cmpBtn);
      cmpBtn.addEventListener('click', () => {
        const chosen = students.filter((s) => compareUids.has(s.uid));
        openSpotlight(activeQ, chosen);
      });
      const clrBtn = el('button', 'btn btn--ghost btn--sm', t('clearCompare', lang));
      clrBtn.type = 'button';
      clrBtn.addEventListener('click', () => {
        compareUids.clear();
        render();
      });
      cmpActions.append(cmpBtn, clrBtn);
      bannerTop.append(cmpActions);
    }
    qBanner.appendChild(bannerTop);
    if (students.length > 1) {
      const hint = el('p', 'field-hint', t('dragHintTeacher', lang));
      hint.style.marginBlockStart = '8px';
      qBanner.appendChild(hint);
    }

    if (activeQ.type === 'mcq') {
      const bars = el('div', 'poll-bars');
      bars.style.marginBlockStart = '16px';
      const counts = activeQ.options.map((opt) => {
        const n = students.filter((s) => {
          const val = s.answers?.[activeQ.id];
          return Array.isArray(val) ? val.includes(opt.id) : val === opt.id;
        }).length;
        return { opt, n };
      });
      const maxN = Math.max(1, ...counts.map((c) => c.n));
      counts.forEach(({ opt, n }) => {
        const pct = students.length ? Math.round((n / students.length) * 100) : 0;
        const row = el('div', 'poll-row');
        const head = el('div', 'poll-row-head');
        head.append(
          el('span', '', pickText(opt.label, lang)),
          el('span', 'mono field-hint', `${formatNum(n, lang)} (${formatNum(pct, lang)}%)`)
        );
        const track = el('div', 'poll-track');
        const fill = el('div', n === maxN && n > 0 ? 'poll-fill poll-fill--lead' : 'poll-fill');
        fill.style.inlineSize = `${pct}%`;
        track.appendChild(fill);
        row.append(head, track);
        bars.appendChild(row);
      });
      qBanner.appendChild(bars);
    }
    stage.appendChild(qBanner);

    const grid = el('div', 'responses-grid');
    students.forEach((stu, idx) => {
      const selectedForCmp = compareUids.has(stu.uid);
      const card = el('article', selectedForCmp ? 'response-card response-card--compare' : 'response-card');
      card.dataset.stuCard = stu.uid;

      const head = el('div', 'response-card-head');
      const leftMeta = el('div', 'status-inline');
      const grip = el('span', 'drag-grip');
      grip.appendChild(createIcon('grip'));
      leftMeta.append(grip, el('span', stu.online ? 'status-dot status-dot--live' : 'status-dot'));
      const bdi = document.createElement('bdi');
      bdi.className = 'field-label';
      bdi.textContent = displayName(stu, idx);
      leftMeta.appendChild(bdi);

      const cardTools = el('div', 'toolbar-group');
      const cmpToggle = el('button', selectedForCmp ? 'btn btn--active btn--sm' : 'btn btn--ghost btn--sm', selectedForCmp ? t('selectedCompare', lang) : t('addCompare', lang));
      cmpToggle.type = 'button';
      cmpToggle.addEventListener('click', () => {
        if (compareUids.has(stu.uid)) compareUids.delete(stu.uid);
        else compareUids.add(stu.uid);
        render();
      });

      const spotBtn = el('button', 'btn btn--secondary btn--sm');
      spotBtn.type = 'button';
      spotBtn.setAttribute('aria-label', t('spotlight', lang));
      spotBtn.append(createIcon('maximize'));
      makeMagnetic(spotBtn, { maxOffset: 5 });
      spotBtn.addEventListener('click', () => openSpotlight(activeQ, [stu]));

      cardTools.append(cmpToggle, spotBtn);
      head.append(leftMeta, cardTools);
      card.appendChild(head);

      const ans = stu.answers?.[activeQ.id];
      if (activeQ.type === 'canvas' && typeof ans === 'string' && ans.startsWith('data:image/')) {
        const img = document.createElement('img');
        img.src = ans;
        img.alt = displayName(stu, idx);
        img.className = 'response-sketch';
        card.appendChild(img);
      } else {
        const preview = formatAnswerPreview(activeQ, ans, lang);
        const box = el('div', 'response-answer-box', preview || t('emptyAnswer', lang));
        if (!preview) box.style.color = 'var(--text-muted)';
        card.appendChild(box);
      }

      card.appendChild(renderFeedbackComposer(stu.uid, activeQ.id));

      // Velocity Tilt Drag on Student Cards (only from card header so inputs stay freely selectable)
      attachVelocityDrag(head, {
        dropSelector: '[data-stu-card]',
        onDrop: (targetCard) => {
          const ids = students.map((s) => s.uid);
          const from = ids.indexOf(stu.uid);
          const to = ids.indexOf(targetCard.dataset.stuCard);
          if (from >= 0 && to >= 0 && from !== to) {
            ids.splice(from, 1);
            ids.splice(to, 0, stu.uid);
            customStudentOrder = ids;
            render();
          }
        }
      });

      grid.appendChild(card);
    });

    stage.appendChild(grid);
    layout.append(side, stage);
    return layout;
  }

  function renderByStudentView(students) {
    const layout = el('div', 'walkthrough-layout');
    const activeStu = students.find((s) => s.uid === selectedStudentUid) || students[0];
    selectedStudentUid = activeStu.uid;

    const side = el('aside', 'question-sidebar');
    side.appendChild(el('span', 'field-hint', t('studentsList', lang)));
    students.forEach((stu, idx) => {
      const item = el('button', 'sidebar-item');
      item.type = 'button';
      if (stu.uid === activeStu.uid) item.setAttribute('aria-current', 'true');
      const nameSpan = document.createElement('bdi');
      nameSpan.textContent = displayName(stu, idx);
      const done = allQuestions.filter((q) => isAnswered(q, stu.answers?.[q.id])).length;
      item.append(nameSpan, el('span', 'mono field-hint', `${formatNum(done, lang)}/${formatNum(allQuestions.length, lang)}`));
      item.addEventListener('click', () => {
        selectedStudentUid = stu.uid;
        render();
        const heading = root.querySelector('[data-student-heading]');
        if (heading) decodeText(heading, displayName(stu, idx));
      });
      side.appendChild(item);
    });

    const stage = el('section', 'question-stack');
    const activeIdx = students.findIndex((s) => s.uid === activeStu.uid);
    const header = el('div', 'margin-accent');
    const h2 = el('h2', '');
    const bdi = document.createElement('bdi');
    bdi.dataset.studentHeading = 'true';
    bdi.textContent = displayName(activeStu, activeIdx);
    h2.appendChild(bdi);
    header.append(h2);
    stage.appendChild(header);

    allQuestions.forEach((q, qi) => {
      const card = el('article', 'response-card');
      const head = el('div', 'response-card-head');
      head.append(el('span', 'field-label', `${formatNum(qi + 1, lang)}. ${pickText(q.prompt, lang)}`));
      const spotBtn = el('button', 'btn btn--secondary btn--sm');
      spotBtn.type = 'button';
      spotBtn.append(createIcon('maximize'), el('span', '', t('spotlight', lang)));
      makeMagnetic(spotBtn, { maxOffset: 5 });
      spotBtn.addEventListener('click', () => openSpotlight(q, [activeStu]));
      head.appendChild(spotBtn);
      card.appendChild(head);

      const ans = activeStu.answers?.[q.id];
      if (q.type === 'canvas' && typeof ans === 'string' && ans.startsWith('data:image/')) {
        const img = document.createElement('img');
        img.src = ans;
        img.alt = pickText(q.prompt, lang);
        img.className = 'response-sketch';
        card.appendChild(img);
      } else {
        const txt = formatAnswerPreview(q, ans, lang);
        const box = el('div', 'response-answer-box', txt || t('emptyAnswer', lang));
        if (!txt) box.style.color = 'var(--text-muted)';
        card.appendChild(box);
      }

      card.appendChild(renderFeedbackComposer(activeStu.uid, q.id));
      stage.appendChild(card);
    });

    layout.append(side, stage);
    return layout;
  }

  function renderFeedbackComposer(studentUid, questionId) {
    const existing = sessionData.feedback?.[studentUid]?.[questionId] || { note: '', status: 'reviewed' };
    const form = el('form', 'field no-print');
    form.style.paddingBlockStart = '12px';
    form.style.borderBlockStart = '1px solid var(--border-hairline)';

    const row = el('div', 'toolbar-group');
    row.style.flexWrap = 'nowrap';

    const input = el('input', 'input');
    input.type = 'text';
    input.dataset.fbKey = `${studentUid}:${questionId}`;
    input.style.minBlockSize = '34px';
    input.style.fontSize = 'var(--text-xs)';
    input.placeholder = t('feedbackPlaceholder', lang);
    input.value = existing.note || '';

    const statusSel = el('select', 'select');
    statusSel.style.inlineSize = 'auto';
    statusSel.style.minBlockSize = '34px';
    statusSel.style.fontSize = 'var(--text-xs)';
    [
      { id: 'reviewed', label: t('statusReviewed', lang) },
      { id: 'excellent', label: t('statusExcellent', lang) },
      { id: 'revise', label: t('statusRevise', lang) }
    ].forEach((st) => {
      const o = el('option', '', st.label);
      o.value = st.id;
      if (existing.status === st.id) o.selected = true;
      statusSel.appendChild(o);
    });

    const sendBtn = createProgressButton({
      className: 'btn btn--secondary btn--sm',
      iconName: 'message',
      label: t('sendFeedback', lang),
      doneLabel: t('doneLabel', lang),
      magnetic: false,
      onAction: async () => {
        await sync.sendTeacherFeedback(studentUid, questionId, {
          note: input.value,
          status: statusSel.value
        });
        showToast(t('feedbackSent', lang));
      }
    });

    row.append(input, statusSel, sendBtn);
    form.appendChild(row);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      sendBtn.click();
    });

    return form;
  }

  function render() {
    activeDock?.cleanup?.();

    const active = document.activeElement;
    const preserved = active?.dataset?.fbKey
      ? {
          key: active.dataset.fbKey,
          value: active.value,
          start: active.selectionStart,
          end: active.selectionEnd
        }
      : null;

    root.replaceChildren();
    root.appendChild(buildTopbar());
    root.appendChild(authState.isTeacher ? renderDashboardBody() : renderSignInGate());

    // Bottom Tab Bar with Tab Pill Glide (Teacher Views)
    if (authState.isTeacher) {
      activeDock = createBottomTabBar({
        id: `teacher-dock-${classData.id}`,
        activeId: activeView,
        tabs: [
          { id: 'matrix', icon: 'grid', label: t('viewMatrix', lang) },
          { id: 'question', icon: 'layers', label: t('viewByQuestion', lang) },
          { id: 'student', icon: 'users', label: t('viewByStudent', lang) }
        ],
        onSelect: (nextView) => {
          activeView = nextView;
          shouldDecodeHeader = true;
          render();
        }
      });
      root.appendChild(activeDock);
    }

    if (preserved) {
      const target = root.querySelector(`[data-fb-key="${CSS.escape(preserved.key)}"]`);
      if (target) {
        target.value = preserved.value;
        target.focus();
        if (typeof preserved.start === 'number') {
          target.setSelectionRange(preserved.start, preserved.end);
        }
      }
    }
  }

  sync.getTeacherAuthState((nextAuth) => {
    authState = nextAuth;
    if (authState.isTeacher) startSessionSubscription();
    render();
  }).then((unsub) => {
    unsubAuth = unsub;
  });

  window.addEventListener('beforeunload', () => {
    unsubSession?.();
    unsubAuth?.();
    activeDock?.cleanup?.();
    sync.destroy();
  });

  render();
}
