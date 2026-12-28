/* Wedad Classroom Studio — Interactive Student Runner & Router
 * Incorporates all 8 kinetic interactions:
 *   Dark Mode Wipe, Text Decode on slide/tab switch, Toggle Squash (Ask for help),
 *   Magnetic Buttons, Bottom Slide Tabs with Tab Pill Glide, Button-to-Progress Submit,
 *   Velocity Tilt Drag on Pair Matching cards, and Crossfade Icons with Blur.
 */

import { applyLang, createLangSwitcher, formatNum, getLang, pickText, t } from './i18n.js';
import { createIcon } from './icons.js';
import { createSyncEngine } from './sync-engine.js';
import { bindAccessibleFormValidation, showToast } from './dialog-utils.js';
import { mountTeacherDashboard } from './teacher-dashboard.js';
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

function getAllQuestions(classData) {
  const list = [];
  classData.slides.forEach((slide, slideIndex) => {
    slide.questions.forEach((q) => list.push({ ...q, slideIndex, slideId: slide.id }));
  });
  return list;
}

export function isAnswered(q, val) {
  if (val == null) return false;
  if (q.type === 'mcq') return Array.isArray(val) ? val.length > 0 : String(val).length > 0;
  if (q.type === 'short_text' || q.type === 'long_text') return String(val).trim().length > 0;
  if (q.type === 'fill_blank') {
    return Array.isArray(val) && val.some((s) => String(s || '').trim().length > 0);
  }
  if (q.type === 'match') {
    return typeof val === 'object' && Object.keys(val).length > 0;
  }
  if (q.type === 'canvas') {
    return typeof val === 'string' && val.startsWith('data:image/');
  }
  return false;
}

export function mountClassApp(classData) {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') === 'teacher' || window.location.hash === '#teacher' ? 'teacher' : 'student';
  const sessionCode = params.get('session') || classData.defaultSession || 'main';
  let lang = applyLang(getLang(classData.defaultLang || 'ar'));

  document.title = `${pickText(classData.title, lang)} — ${t('brand', lang)}`;

  if (mode === 'teacher') {
    mountTeacherDashboard(classData, { sessionCode, initialLang: lang });
    return;
  }

  mountStudentView(classData, { sessionCode, initialLang: lang });
}

function mountStudentView(classData, { sessionCode, initialLang }) {
  let lang = initialLang;
  let sync = createSyncEngine(classData.id, sessionCode);
  let studentUid = null;
  let studentName = '';
  let answers = {};
  let feedback = {};
  let control = { paused: false, lockedSlide: null };
  let currentSlide = 0;
  let needsHelp = false;
  let submitted = false;
  let saveState = 'saved';
  let saveTimer = null;
  let unsubSignals = null;
  let shouldDecodeSlide = false;
  let activeDock = null;
  const draftKey = `wedad_draft_${classData.id}_${sync.sessionId}`;

  initThemeSync();

  let savedDraft = null;
  try {
    const raw = localStorage.getItem(draftKey);
    if (raw) savedDraft = JSON.parse(raw);
  } catch {}

  const root = document.getElementById('app');
  const pauseDialog = createPauseDialog();
  document.body.appendChild(pauseDialog);

  function createPauseDialog() {
    const d = document.createElement('dialog');
    d.id = 'pause-dialog';
    d.setAttribute('closedby', 'none');
    d.setAttribute('aria-labelledby', 'pause-dialog-title');
    d.addEventListener('cancel', (e) => {
      if (control.paused) e.preventDefault();
    });
    return d;
  }

  function updatePauseDialog() {
    pauseDialog.replaceChildren();
    const head = el('div', 'dialog-head');
    const title = el('h1', '', t('pausedTitle', lang));
    title.id = 'pause-dialog-title';
    head.append(title);

    const body = el('div', 'dialog-body');
    body.append(el('p', 'hub-subtitle', t('pausedBody', lang)));
    pauseDialog.append(head, body);

    if (control.paused && studentUid) {
      if (!pauseDialog.open) pauseDialog.showModal();
    } else if (pauseDialog.open) {
      pauseDialog.close();
    }
  }

  function persistLocalDraft() {
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ name: studentName, answers, currentSlide, submitted })
      );
    } catch {}
  }

  async function flushCloudSave() {
    persistLocalDraft();
    if (!studentUid) return;
    saveState = 'saving';
    updateSaveIndicator();
    try {
      await sync.saveStudentPatch(studentUid, {
        answers,
        currentSlide,
        needsHelp,
        submitted
      });
      saveState = 'saved';
    } catch {
      saveState = 'offline';
    }
    updateSaveIndicator();
  }

  function queueCloudSave(immediate = false) {
    persistLocalDraft();
    if (!studentUid) return;
    saveState = 'saving';
    updateSaveIndicator();
    clearTimeout(saveTimer);
    if (immediate) flushCloudSave();
    else saveTimer = setTimeout(flushCloudSave, 850);
  }

  let saveIndicatorEl = null;
  function updateSaveIndicator() {
    if (!saveIndicatorEl) return;
    saveIndicatorEl.replaceChildren();
    const dot = el('span', 'status-dot');
    let label = t('saved', lang);
    if (saveState === 'saved') dot.classList.add('status-dot--live');
    else if (saveState === 'saving') {
      dot.classList.add('status-dot--warn');
      label = t('saving', lang);
    } else {
      dot.classList.add('status-dot--error');
      label = t('offlineSaved', lang);
    }
    saveIndicatorEl.append(dot, el('span', 'mono', label));
  }

  function buildTopbar() {
    const bar = el('header', 'topbar');
    const inner = el('div', 'topbar-inner');

    const brand = el('div', 'brand');
    const mark = document.createElement('img');
    mark.src = '../_shared/icon.svg';
    mark.alt = '';
    mark.className = 'brand-mark';
    brand.append(mark, el('span', '', pickText(classData.title, lang)));

    const meta = el('div', 'topbar-meta');

    if (studentUid) {
      saveIndicatorEl = el('span', 'status-inline');
      updateSaveIndicator();
      meta.appendChild(saveIndicatorEl);

      // Toggle Squash + Crossfade Blur Icon for "Ask for help"
      const helpSwitch = createSquashToggle({
        label: needsHelp ? t('handRaised', lang) : t('raiseHand', lang),
        checked: needsHelp,
        iconOff: 'hand',
        iconOn: 'check',
        onChange: (next) => {
          needsHelp = next;
          helpSwitch.updateLabel(needsHelp ? t('handRaised', lang) : t('raiseHand', lang));
          queueCloudSave(true);
        }
      });
      meta.appendChild(helpSwitch);

      const nameTag = el('span', 'tag');
      const bdi = document.createElement('bdi');
      bdi.textContent = studentName;
      nameTag.appendChild(bdi);
      meta.appendChild(nameTag);
    } else {
      const sessTag = el('span', 'tag mono');
      const bdi = document.createElement('bdi');
      bdi.textContent = sync.sessionId;
      sessTag.appendChild(bdi);
      meta.appendChild(sessTag);
    }

    meta.append(
      createThemeWipeButton(lang),
      createLangSwitcher(lang, (nextLang) => {
        lang = nextLang;
        shouldDecodeSlide = true;
        document.title = `${pickText(classData.title, lang)} — ${t('brand', lang)}`;
        render();
        updatePauseDialog();
      })
    );

    inner.append(brand, meta);
    bar.appendChild(inner);
    return bar;
  }

  function renderJoinScreen() {
    const shell = el('main', 'page-shell page-shell--narrow enter');
    const wrap = el('div', 'join-wrap');
    const card = el('section', 'card card--sheet');

    const head = el('div', 'hub-intro');
    const meta = el('div', 'status-inline');
    const dot = el('span', sync.isCloud ? 'status-dot status-dot--live' : 'status-dot status-dot--warn');
    meta.append(dot, el('span', '', sync.isCloud ? t('cloudConnected', lang) : t('localPreview', lang)));

    const h1 = el('h1', '', pickText(classData.title, lang));
    const sub = el('p', 'hub-subtitle', pickText(classData.subtitle || classData.description, lang) || t('joinPrompt', lang));
    head.append(meta, h1, sub);

    const form = el('form', 'join-form');

    const nameField = el('div', 'field');
    const nameLabel = el('label', 'field-label', t('studentNameLabel', lang));
    nameLabel.htmlFor = 'student-name-input';
    const nameHint = el('span', 'field-hint', t('studentNameHint', lang));
    nameHint.id = 'student-name-hint';

    const nameInput = el('input', 'input');
    nameInput.id = 'student-name-input';
    nameInput.name = 'studentName';
    nameInput.type = 'text';
    nameInput.required = true;
    nameInput.minLength = 2;
    nameInput.autocomplete = 'name';
    nameInput.placeholder = t('studentNamePlaceholder', lang);
    nameInput.value = savedDraft?.name || '';
    nameInput.setAttribute('aria-describedby', 'student-name-hint');
    nameInput.dataset.error = 'student-name-error';

    const nameErr = el('div', 'error-msg', t('studentNameError', lang));
    nameErr.id = 'student-name-error';
    nameField.append(nameLabel, nameHint, nameInput, nameErr);

    const submitBtn = el('button', 'btn btn--accent btn--lg');
    submitBtn.type = 'submit';
    submitBtn.append(el('span', '', t('enterClass', lang)), createIcon('arrow-right'));
    makeMagnetic(submitBtn);

    form.append(nameField, submitBtn);
    bindAccessibleFormValidation(form);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      submitBtn.disabled = true;
      try {
        studentName = nameInput.value.trim();
        const { uid, existing } = await sync.connectStudent(studentName);
        studentUid = uid;
        answers = { ...(savedDraft?.answers || {}), ...(existing?.answers || {}) };
        currentSlide = typeof existing?.currentSlide === 'number' ? existing.currentSlide : (savedDraft?.currentSlide || 0);
        submitted = Boolean(existing?.submitted || savedDraft?.submitted);
        needsHelp = Boolean(existing?.needsHelp);
        shouldDecodeSlide = true;

        unsubSignals?.();
        unsubSignals = sync.subscribeStudentSignals(studentUid, {
          onControl: (nextCtrl) => {
            const prevLocked = control.lockedSlide;
            const prevPaused = control.paused;
            control = nextCtrl || { paused: false, lockedSlide: null };
            let needsRender = prevLocked !== control.lockedSlide;
            if (typeof control.lockedSlide === 'number' && control.lockedSlide >= 0 && control.lockedSlide < classData.slides.length) {
              if (currentSlide !== control.lockedSlide) {
                currentSlide = control.lockedSlide;
                shouldDecodeSlide = true;
                needsRender = true;
              }
            }
            if (needsRender) render();
            if (prevPaused !== control.paused) updatePauseDialog();
          },
          onFeedback: (nextFb) => {
            const nextStr = JSON.stringify(nextFb || {});
            const prevStr = JSON.stringify(feedback || {});
            if (nextStr === prevStr) return;
            feedback = nextFb || {};
            render();
          }
        });

        queueCloudSave(true);
        render();
        updatePauseDialog();
      } catch (err) {
        submitBtn.disabled = false;
        showToast(err.message || 'Could not connect');
      }
    });

    card.append(head, form);
    wrap.appendChild(card);
    shell.appendChild(wrap);
    return shell;
  }

  function goToSlide(idx) {
    const isLocked = typeof control.lockedSlide === 'number';
    if (isLocked && idx !== control.lockedSlide) return;
    if (idx < 0 || idx >= classData.slides.length) return;
    currentSlide = idx;
    shouldDecodeSlide = true;
    queueCloudSave(true);
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderWorkspace() {
    const shell = el('main', 'page-shell page-shell--narrow enter');
    const slide = classData.slides[currentSlide] || classData.slides[0];
    const isLocked = typeof control.lockedSlide === 'number';

    if (isLocked) {
      const lockBar = el('div', 'slide-nav');
      const lockTag = el('span', 'tag tag--accent');
      lockTag.append(createIcon('lock'), el('span', '', t('lockedByTeacher', lang)));
      lockBar.appendChild(lockTag);
      shell.appendChild(lockBar);
    }

    // Slide Header (runs Text Decode whenever switching slide tabs)
    const slideHead = el('div', 'margin-accent');
    slideHead.style.marginBlockEnd = '24px';
    const slideTitle = pickText(slide.title, lang);
    const h1 = el('h1', '', slideTitle);
    slideHead.append(h1);
    if (slide.instructions) {
      const desc = el('p', 'hub-subtitle', pickText(slide.instructions, lang));
      desc.style.marginBlockStart = '8px';
      slideHead.append(desc);
    }
    shell.appendChild(slideHead);

    if (shouldDecodeSlide) {
      shouldDecodeSlide = false;
      decodeText(h1, slideTitle);
    }

    if (slide.passage) {
      const passageCard = el('article', 'card');
      passageCard.style.marginBlockEnd = '20px';
      const passageText = el('p', '', pickText(slide.passage, lang));
      passageText.style.whiteSpace = 'pre-wrap';
      passageCard.appendChild(passageText);
      shell.appendChild(passageCard);
    }

    const stack = el('div', 'question-stack');
    const allQs = getAllQuestions(classData);

    slide.questions.forEach((q) => {
      const globalNum = allQs.findIndex((item) => item.id === q.id) + 1;
      const qCard = el('section', 'question-card');

      const qHead = el('div', 'question-head');
      const qLeft = el('div', '');
      qLeft.style.display = 'flex';
      qLeft.style.flexDirection = 'column';
      qLeft.style.gap = '6px';
      qLeft.append(
        el('span', 'question-num', `${formatNum(globalNum, lang)} / ${formatNum(allQs.length, lang)}`),
        el('h2', 'question-prompt', pickText(q.prompt, lang))
      );
      if (q.hint) qLeft.append(el('p', 'question-desc', pickText(q.hint, lang)));
      qHead.append(qLeft);
      qCard.appendChild(qHead);

      if (q.type === 'mcq') qCard.appendChild(renderMcqWidget(q));
      else if (q.type === 'short_text' || q.type === 'long_text') qCard.appendChild(renderTextWidget(q));
      else if (q.type === 'fill_blank') qCard.appendChild(renderFillBlankWidget(q));
      else if (q.type === 'match') qCard.appendChild(renderMatchWidget(q));
      else if (q.type === 'canvas') qCard.appendChild(renderCanvasWidget(q));

      const fb = feedback[q.id];
      if (fb && (fb.note || fb.status)) {
        const noteBox = el('aside', 'teacher-note');
        const noteMeta = el('div', 'teacher-note-meta');
        noteMeta.append(el('span', '', t('teacherFeedback', lang)));
        const statusKey =
          fb.status === 'excellent'
            ? 'statusExcellent'
            : fb.status === 'revise'
              ? 'statusRevise'
              : 'statusReviewed';
        noteMeta.append(
          el(
            'span',
            fb.status === 'excellent' ? 'tag tag--positive' : fb.status === 'revise' ? 'tag tag--warn' : 'tag',
            t(statusKey, lang)
          )
        );
        noteBox.appendChild(noteMeta);
        if (fb.note) noteBox.appendChild(el('p', '', fb.note));
        qCard.appendChild(noteBox);
      }

      stack.appendChild(qCard);
    });

    shell.appendChild(stack);

    // Footer Navigation — Magnetic Prev/Next & Button-to-Progress Morph for Submit / Save Progress
    const foot = el('div', 'slide-nav');
    foot.style.marginBlockStart = '28px';

    const prevBtn = el('button', 'btn btn--secondary btn--lg');
    prevBtn.type = 'button';
    prevBtn.disabled = currentSlide === 0 || isLocked;
    prevBtn.append(createIcon('arrow-left'), el('span', '', t('prevSlide', lang)));
    makeMagnetic(prevBtn);
    prevBtn.addEventListener('click', () => goToSlide(currentSlide - 1));

    const isLast = currentSlide === classData.slides.length - 1;
    let actionBtn;
    if (!isLast) {
      actionBtn = createProgressButton({
        className: 'btn btn--primary btn--lg',
        iconName: 'arrow-right',
        label: t('nextSlide', lang),
        doneLabel: t('saved', lang),
        magnetic: true,
        onAction: async () => {
          await flushCloudSave();
          if (!isLocked) {
            setTimeout(() => goToSlide(currentSlide + 1), 320);
          }
        }
      });
      actionBtn.disabled = isLocked;
    } else {
      actionBtn = createProgressButton({
        className: 'btn btn--accent btn--lg',
        iconName: 'check',
        label: submitted ? t('submitted', lang) : t('submitWork', lang),
        doneLabel: t('submitted', lang),
        magnetic: true,
        onAction: async () => {
          submitted = true;
          await flushCloudSave();
          showToast(t('submittedNotice', lang));
          setTimeout(() => render(), 1250);
        }
      });
    }

    foot.append(prevBtn, actionBtn);
    shell.appendChild(foot);

    if (submitted) {
      const notice = el('div', 'teacher-note');
      notice.style.borderInlineStartColor = 'var(--positive)';
      notice.appendChild(el('p', '', t('submittedNotice', lang)));
      shell.appendChild(notice);
    }

    return shell;
  }

  function renderMcqWidget(q) {
    const list = el('div', 'mcq-list');
    list.setAttribute('role', q.multi ? 'group' : 'radiogroup');
    const selected = answers[q.id];
    const letters = lang === 'ar' ? ['أ', 'ب', 'ج', 'د', 'هـ'] : ['A', 'B', 'C', 'D', 'E'];

    q.options.forEach((opt, idx) => {
      const isSel = q.multi
        ? Array.isArray(selected) && selected.includes(opt.id)
        : selected === opt.id;
      const btn = el('button', 'mcq-option');
      btn.type = 'button';
      btn.setAttribute('role', q.multi ? 'checkbox' : 'radio');
      btn.setAttribute('aria-checked', String(isSel));
      btn.append(
        el('span', 'mcq-key', letters[idx] || String(idx + 1)),
        el('span', '', pickText(opt.label, lang))
      );
      btn.addEventListener('click', () => {
        if (q.multi) {
          const cur = Array.isArray(answers[q.id]) ? [...answers[q.id]] : [];
          const pos = cur.indexOf(opt.id);
          if (pos >= 0) cur.splice(pos, 1);
          else cur.push(opt.id);
          answers[q.id] = cur;
        } else {
          answers[q.id] = opt.id;
        }
        queueCloudSave(true);
        render();
      });
      list.appendChild(btn);
    });
    return list;
  }

  function renderTextWidget(q) {
    const wrap = el('div', 'field');
    const isLong = q.type === 'long_text';
    const input = document.createElement(isLong ? 'textarea' : 'input');
    input.className = isLong ? 'textarea' : 'input';
    input.dataset.stuInput = `text:${q.id}`;
    if (!isLong) input.type = 'text';
    input.placeholder = pickText(q.placeholder, lang) || t('writeAnswerPlaceholder', lang);
    input.value = typeof answers[q.id] === 'string' ? answers[q.id] : '';
    input.setAttribute('aria-label', pickText(q.prompt, lang));

    const counter = el('span', 'field-hint mono');
    const updateCounter = () => {
      const words = input.value.trim() ? input.value.trim().split(/\s+/).length : 0;
      counter.textContent = `${formatNum(words, lang)} ${t('words', lang)}`;
    };
    updateCounter();

    input.addEventListener('input', () => {
      answers[q.id] = input.value;
      updateCounter();
      queueCloudSave(false);
    });
    input.addEventListener('blur', () => queueCloudSave(true));

    wrap.append(input, counter);
    return wrap;
  }

  function renderFillBlankWidget(q) {
    const parts = pickText(q.template, lang).split('___');
    const saved = Array.isArray(answers[q.id]) ? [...answers[q.id]] : [];
    const wrap = el('div', 'blank-sentence');

    parts.forEach((part, idx) => {
      if (part) wrap.appendChild(el('span', '', part));
      if (idx < parts.length - 1) {
        const inp = el('input', 'blank-input');
        inp.type = 'text';
        inp.dataset.stuInput = `blank:${q.id}:${idx}`;
        inp.value = saved[idx] || '';
        inp.setAttribute('aria-label', `${formatNum(idx + 1, lang)}`);
        inp.addEventListener('input', () => {
          saved[idx] = inp.value;
          answers[q.id] = saved;
          queueCloudSave(false);
        });
        inp.addEventListener('blur', () => queueCloudSave(true));
        wrap.appendChild(inp);
      }
    });
    return wrap;
  }

  /* ----- Widget 4: Velocity Tilt Drag-to-Match (plus accessible Tap-to-Match) ----- */
  function renderMatchWidget(q) {
    const wrap = el('div', 'field');
    wrap.appendChild(el('p', 'field-hint', t('matchHint', lang)));

    const currentPairs = typeof answers[q.id] === 'object' && answers[q.id] ? { ...answers[q.id] } : {};
    let activeLeft = null;

    const board = el('div', 'match-board');
    const leftCol = el('div', 'match-col');
    const rightCol = el('div', 'match-col');

    const assignPair = (leftId, rightId) => {
      for (const k of Object.keys(currentPairs)) {
        if (currentPairs[k] === rightId) delete currentPairs[k];
      }
      currentPairs[leftId] = rightId;
      activeLeft = null;
      answers[q.id] = { ...currentPairs };
      queueCloudSave(true);
      drawBoard();
    };

    const drawBoard = () => {
      leftCol.replaceChildren(el('div', 'match-col-title', pickText(q.leftTitle, lang) || t('matchLeftTitle', lang)));
      rightCol.replaceChildren(el('div', 'match-col-title', pickText(q.rightTitle, lang) || t('matchRightTitle', lang)));

      q.pairs.forEach((pair, idx) => {
        const num = formatNum(idx + 1, lang);
        const btn = el('button', 'match-item');
        btn.type = 'button';
        btn.dataset.leftId = pair.id;
        if (activeLeft === pair.id) btn.classList.add('match-item--selected');
        if (currentPairs[pair.id]) btn.classList.add('match-item--paired');

        const lead = el('span', 'status-inline');
        const grip = el('span', 'drag-grip');
        grip.appendChild(createIcon('grip'));
        lead.append(grip, el('span', '', pickText(pair.left, lang)));
        btn.append(lead, el('span', 'match-badge', currentPairs[pair.id] ? num : ''));

        // Velocity Tilt Drag onto right-column drop targets (or simple tap fallback)
        attachVelocityDrag(btn, {
          dropSelector: `[data-match-right="${q.id}"]`,
          onDrop: (target) => {
            const rightId = target.dataset.rightId;
            if (rightId) assignPair(pair.id, rightId);
          },
          onTap: () => {
            activeLeft = activeLeft === pair.id ? null : pair.id;
            drawBoard();
          }
        });

        leftCol.appendChild(btn);
      });

      const rightItems = q.rightOrder
        ? q.rightOrder.map((id) => q.pairs.find((p) => p.id === id)).filter(Boolean)
        : [...q.pairs].reverse();

      rightItems.forEach((pair) => {
        const matchedLeftId = Object.keys(currentPairs).find((k) => currentPairs[k] === pair.id);
        const matchedIndex = matchedLeftId ? q.pairs.findIndex((p) => p.id === matchedLeftId) : -1;
        const btn = el('button', 'match-item');
        btn.type = 'button';
        btn.dataset.matchRight = q.id;
        btn.dataset.rightId = pair.id;
        if (matchedLeftId) btn.classList.add('match-item--paired');
        btn.append(el('span', '', pickText(pair.right, lang)));
        if (matchedIndex >= 0) {
          btn.append(el('span', 'match-badge', formatNum(matchedIndex + 1, lang)));
        }
        btn.addEventListener('click', () => {
          if (!activeLeft) return;
          assignPair(activeLeft, pair.id);
        });
        rightCol.appendChild(btn);
      });
    };

    drawBoard();
    board.append(leftCol, rightCol);

    const resetBtn = el('button', 'btn btn--ghost btn--sm', t('resetMatch', lang));
    resetBtn.type = 'button';
    resetBtn.style.alignSelf = 'flex-start';
    resetBtn.addEventListener('click', () => {
      for (const k of Object.keys(currentPairs)) delete currentPairs[k];
      answers[q.id] = {};
      activeLeft = null;
      queueCloudSave(true);
      drawBoard();
    });

    wrap.append(board, resetBtn);
    return wrap;
  }

  function renderCanvasWidget(q) {
    const shell = el('div', 'canvas-shell');
    const toolbar = el('div', 'canvas-toolbar');

    const colors = [
      { id: 'ink', hex: '#1f1b16' },
      { id: 'terracotta', hex: '#9f3e20' },
      { id: 'forest', hex: '#1f7a4c' },
      { id: 'cobalt', hex: '#1d4ed8' }
    ];
    let penColor = colors[0].hex;
    let erasing = false;
    const history = [];

    const swatches = el('div', 'canvas-swatches');
    const swatchBtns = [];
    colors.forEach((c) => {
      const b = el('button', 'swatch');
      b.type = 'button';
      b.style.backgroundColor = c.hex;
      b.setAttribute('aria-label', c.id);
      b.setAttribute('aria-pressed', String(c.hex === penColor));
      b.addEventListener('click', () => {
        erasing = false;
        penColor = c.hex;
        swatchBtns.forEach((sb, i) => sb.setAttribute('aria-pressed', String(colors[i].hex === penColor)));
        eraserBtn.classList.remove('btn--active');
      });
      swatchBtns.push(b);
      swatches.appendChild(b);
    });

    const actions = el('div', 'toolbar-group');
    const eraserBtn = el('button', 'btn btn--sm btn--secondary');
    eraserBtn.type = 'button';
    eraserBtn.append(createIcon('eraser'), el('span', '', t('eraser', lang)));
    eraserBtn.addEventListener('click', () => {
      erasing = !erasing;
      eraserBtn.classList.toggle('btn--active', erasing);
    });

    const undoBtn = el('button', 'btn btn--sm btn--secondary');
    undoBtn.type = 'button';
    undoBtn.append(createIcon('undo'), el('span', '', t('undo', lang)));

    const clearBtn = el('button', 'btn btn--sm btn--ghost');
    clearBtn.type = 'button';
    clearBtn.append(createIcon('trash'), el('span', '', t('clearCanvas', lang)));

    actions.append(eraserBtn, undoBtn, clearBtn);
    toolbar.append(swatches, actions);

    const stage = el('div', 'canvas-stage');
    const canvas = document.createElement('canvas');
    const logicalW = 760;
    const logicalH = 280;
    canvas.width = logicalW;
    canvas.height = logicalH;
    const ctx = canvas.getContext('2d');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const restoreDataUrl = (url) => {
      ctx.clearRect(0, 0, logicalW, logicalH);
      if (!url || !url.startsWith('data:image/')) return;
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, logicalW, logicalH);
      img.src = url;
    };

    if (typeof answers[q.id] === 'string') {
      restoreDataUrl(answers[q.id]);
    }

    const pushHistory = () => {
      history.push(canvas.toDataURL('image/png'));
      if (history.length > 20) history.shift();
    };

    let drawing = false;
    const getPoint = (ev) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / rect.width) * logicalW,
        y: ((ev.clientY - rect.top) / rect.height) * logicalH
      };
    };

    canvas.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      canvas.setPointerCapture(ev.pointerId);
      pushHistory();
      drawing = true;
      const pt = getPoint(ev);
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.globalCompositeOperation = erasing ? 'destination-out' : 'source-over';
      ctx.strokeStyle = penColor;
      ctx.lineWidth = erasing ? 18 : 3;
      ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
      ctx.stroke();
    });

    canvas.addEventListener('pointermove', (ev) => {
      if (!drawing) return;
      const pt = getPoint(ev);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    });

    const finishStroke = () => {
      if (!drawing) return;
      drawing = false;
      ctx.globalCompositeOperation = 'source-over';
      answers[q.id] = canvas.toDataURL('image/png');
      queueCloudSave(true);
    };

    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);

    undoBtn.addEventListener('click', () => {
      if (!history.length) return;
      const prev = history.pop();
      restoreDataUrl(prev);
      answers[q.id] = prev;
      queueCloudSave(true);
    });

    clearBtn.addEventListener('click', () => {
      pushHistory();
      ctx.clearRect(0, 0, logicalW, logicalH);
      answers[q.id] = '';
      queueCloudSave(true);
    });

    stage.appendChild(canvas);
    shell.append(toolbar, stage);
    return shell;
  }

  function render() {
    activeDock?.cleanup?.();

    const active = document.activeElement;
    const preserved = active?.dataset?.stuInput
      ? {
          key: active.dataset.stuInput,
          start: active.selectionStart,
          end: active.selectionEnd
        }
      : null;

    root.replaceChildren();
    root.appendChild(buildTopbar());
    root.appendChild(studentUid ? renderWorkspace() : renderJoinScreen());

    // Bottom Slide Tabs with Tab Pill Glide (active while inside student workspace)
    if (studentUid) {
      const isLocked = typeof control.lockedSlide === 'number';
      activeDock = createBottomTabBar({
        id: `stu-slides-${classData.id}`,
        activeId: String(currentSlide),
        tabs: classData.slides.map((s, idx) => {
          const done = s.questions.every((q) => isAnswered(q, answers[q.id]));
          return {
            id: String(idx),
            icon: done ? 'check' : 'layers',
            label: `${lang === 'ar' ? 'شريحة' : 'Slide'} ${formatNum(idx + 1, lang)}`,
            disabled: isLocked && idx !== control.lockedSlide
          };
        }),
        onSelect: (id) => goToSlide(Number(id))
      });
      root.appendChild(activeDock);
    }

    if (preserved) {
      const target = root.querySelector(`[data-stu-input="${CSS.escape(preserved.key)}"]`);
      if (target) {
        target.focus();
        if (typeof preserved.start === 'number') {
          target.setSelectionRange(preserved.start, preserved.end);
        }
      }
    }
  }

  render();
}
