/* Wedad Classroom Studio — Shared Kinetic Interaction Primitives
 *
 * Implements all 8 bespoke interaction designs cleanly with prefers-reduced-motion respect:
 *  1. Dark Mode Wipe       (View Transitions API circular clip-path wipe from trigger point)
 *  2. Text Decode          (Crisp glyph-to-text decode on tab switches, Arabic RTL & English safe)
 *  3. Toggle Squash        (Accessible switch with physical horizontal stretch & vertical squash)
 *  4. Magnetic Buttons     (Subtle pointer-following pull on fine pointers for primary CTAs)
 *  5. Bottom Tab Pill Glide(GPU-accelerated sliding pill dock working in both RTL & LTR)
 *  6. Button-to-Progress   (Button morphs into live progress capsule -> checkmark -> restores)
 *  7. Velocity Tilt Drag   (Pointer drag with velocity-proportional rotational inertia)
 *  8. Crossfade Blur Icons (Coordinated via icons.js createMorphIcon + CSS blur crossfade)
 */

import { createIcon, createMorphIcon } from './icons.js';

const THEME_KEY = 'wedad_studio_theme';
const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const isFinePointer = () =>
  window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;

/* =========================================================================
 * 1. DARK MODE WIPE (Modern Web Guidance color-scheme + View Transitions)
 * ========================================================================= */
function getSystemScheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getResolvedTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {}
  return getSystemScheme();
}

function applyThemeMeta(storedOrNull) {
  let meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    document.head.appendChild(meta);
  }
  const content = storedOrNull === 'dark' || storedOrNull === 'light' ? storedOrNull : 'light dark';
  meta.content = content;
  document.documentElement.dataset.theme = storedOrNull || getSystemScheme();
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.content = (storedOrNull || getSystemScheme()) === 'dark' ? '#161513' : '#f7f4ee';
  }
}

export function initThemeSync(onExternalChange) {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    applyThemeMeta(stored === 'dark' || stored === 'light' ? stored : null);
  } catch {
    applyThemeMeta(null);
  }

  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY) {
      applyThemeMeta(e.newValue === 'dark' || e.newValue === 'light' ? e.newValue : null);
      onExternalChange?.(getResolvedTheme());
    }
  });
}

export function toggleThemeWithWipe(triggerEl, onAfterSwitch) {
  const current = getResolvedTheme();
  const target = current === 'dark' ? 'light' : 'dark';
  const system = getSystemScheme();

  // Compute wipe origin from the clicked control
  let x = window.innerWidth / 2;
  let y = 28;
  if (triggerEl && typeof triggerEl.getBoundingClientRect === 'function') {
    const r = triggerEl.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  const maxR = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );
  document.documentElement.style.setProperty('--wipe-x', `${Math.round(x)}px`);
  document.documentElement.style.setProperty('--wipe-y', `${Math.round(y)}px`);
  document.documentElement.style.setProperty('--wipe-r', `${Math.ceil(maxR)}px`);

  const commit = () => {
    try {
      if (target === system) {
        localStorage.removeItem(THEME_KEY);
        applyThemeMeta(null);
      } else {
        localStorage.setItem(THEME_KEY, target);
        applyThemeMeta(target);
      }
    } catch {
      applyThemeMeta(target);
    }
    onAfterSwitch?.(target);
  };

  if (prefersReducedMotion()) {
    commit();
    return target;
  }

  if (typeof document.startViewTransition === 'function') {
    document.documentElement.classList.add('is-theme-wiping');
    const vt = document.startViewTransition(() => commit());
    vt.finished.finally(() => {
      document.documentElement.classList.remove('is-theme-wiping');
    });
    return target;
  }

  // Fallback wipe overlay for browsers without View Transitions API
  const veil = document.createElement('div');
  veil.className = 'theme-wipe-fallback';
  veil.style.setProperty('--wipe-bg', target === 'dark' ? '#161513' : '#f7f4ee');
  document.body.appendChild(veil);
  requestAnimationFrame(() => {
    veil.classList.add('is-active');
    setTimeout(() => {
      commit();
      veil.classList.add('is-done');
      setTimeout(() => veil.remove(), 220);
    }, 220);
  });
  return target;
}

export function createThemeWipeButton(lang, onThemeChange) {
  const isDark = getResolvedTheme() === 'dark';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-wipe-btn';
  const labelText = (dark) =>
    lang === 'ar'
      ? dark ? 'الوضع النهاري' : 'الوضع الداكن'
      : dark ? 'Switch to light theme' : 'Switch to dark theme';
  btn.setAttribute('aria-label', labelText(isDark));
  btn.setAttribute('aria-pressed', String(isDark));
  btn.title = labelText(isDark);

  const icon = createMorphIcon('sun', 'moon', isDark);
  btn.appendChild(icon);

  btn.addEventListener('click', () => {
    const next = toggleThemeWithWipe(btn, (resolved) => {
      const darkNow = resolved === 'dark';
      icon.setState(darkNow);
      btn.setAttribute('aria-pressed', String(darkNow));
      btn.setAttribute('aria-label', labelText(darkNow));
      btn.title = labelText(darkNow);
      onThemeChange?.(resolved);
    });
    return next;
  });

  return btn;
}

/* =========================================================================
 * 2. TEXT DECODE STYLE (Runs when switching tabs)
 * ========================================================================= */
const LATIN_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·—/';
const ARABIC_GLYPHS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
const activeDecodes = new WeakMap();

export function decodeText(element, finalText, { duration = 300 } = {}) {
  if (!element) return;
  const target = String(finalText ?? element.textContent ?? '');
  if (!target || prefersReducedMotion()) {
    element.textContent = target;
    return;
  }

  const prevRaf = activeDecodes.get(element);
  if (prevRaf) cancelAnimationFrame(prevRaf);

  const isArabic = /[\u0600-\u06FF]/.test(target);
  const pool = isArabic ? ARABIC_GLYPHS : LATIN_GLYPHS;
  const chars = Array.from(target);
  const start = performance.now();
  element.classList.add('is-decoding');

  const tick = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const resolvedCount = Math.floor(progress * chars.length);

    if (progress >= 1) {
      element.textContent = target;
      element.classList.remove('is-decoding');
      activeDecodes.delete(element);
      return;
    }

    let out = '';
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === ' ' || ch === '—' || ch === '·' || ch === '،' || ch === '.' || ch === ':') {
        out += ch;
      } else if (i < resolvedCount) {
        out += ch;
      } else if (i < resolvedCount + 4) {
        out += pool[(Math.floor(now / 28) + i * 7) % pool.length];
      } else {
        out += isArabic ? '·' : pool[(i * 13 + Math.floor(now / 45)) % pool.length];
      }
    }
    element.textContent = out;
    activeDecodes.set(element, requestAnimationFrame(tick));
  };

  activeDecodes.set(element, requestAnimationFrame(tick));
}

/* =========================================================================
 * 3. TOGGLE SQUASH DESIGN (Accessible tactile switch with stretch & squash)
 * ========================================================================= */
export function createSquashToggle({
  label,
  checked = false,
  iconOff,
  iconOn,
  danger = false,
  onChange
}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.role = 'switch';
  btn.setAttribute('aria-checked', String(Boolean(checked)));
  btn.className = danger ? 'squash-toggle squash-toggle--danger' : 'squash-toggle';

  let morph = null;
  if (iconOff && iconOn) {
    morph = createMorphIcon(iconOff, iconOn, Boolean(checked));
    btn.appendChild(morph);
  }

  const labelSpan = document.createElement('span');
  labelSpan.className = 'squash-toggle-label';
  labelSpan.textContent = label;

  const track = document.createElement('span');
  track.className = 'squash-track';
  track.setAttribute('aria-hidden', 'true');
  const thumb = document.createElement('span');
  thumb.className = 'squash-thumb';
  track.appendChild(thumb);

  btn.append(labelSpan, track);

  btn.addEventListener('click', () => {
    const next = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', String(next));
    morph?.setState(next);
    if (!prefersReducedMotion()) {
      track.classList.remove('is-squashing');
      // Force single-frame restart of squash keyframe
      void track.offsetWidth;
      track.classList.add('is-squashing');
      setTimeout(() => track.classList.remove('is-squashing'), 340);
    }
    onChange?.(next, btn);
  });

  btn.updateLabel = (text) => {
    labelSpan.textContent = text;
  };
  return btn;
}

/* =========================================================================
 * 4. MAGNETIC BUTTON STYLE (Fine-pointer spring pull on important buttons)
 * ========================================================================= */
export function makeMagnetic(button, { strength = 0.24, maxOffset = 7 } = {}) {
  if (!button || prefersReducedMotion() || !isFinePointer()) return button;
  button.classList.add('btn-magnetic');

  // Wrap child nodes in an inner parallax span for layered depth if not already wrapped
  let inner =
    button.querySelector(':scope > .btn-progress-face') ||
    button.querySelector(':scope > .mag-inner');
  if (!inner) {
    inner = document.createElement('span');
    inner.className = 'mag-inner';
    while (button.firstChild) inner.appendChild(button.firstChild);
    button.appendChild(inner);
  }

  let raf = 0;
  let tx = 0;
  let ty = 0;
  let cx = 0;
  let cy = 0;

  const animate = () => {
    cx += (tx - cx) * 0.24;
    cy += (ty - cy) * 0.24;
    button.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
    inner.style.transform = `translate3d(${(cx * 0.28).toFixed(2)}px, ${(cy * 0.28).toFixed(2)}px, 0)`;

    if (Math.abs(tx - cx) > 0.08 || Math.abs(ty - cy) > 0.08) {
      raf = requestAnimationFrame(animate);
    } else {
      cx = tx;
      cy = ty;
      if (tx === 0 && ty === 0) {
        button.style.transform = '';
        inner.style.transform = '';
      }
      raf = 0;
    }
  };

  button.addEventListener('pointermove', (e) => {
    if (button.disabled || button.classList.contains('is-progressing')) return;
    const rect = button.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    tx = Math.max(-maxOffset, Math.min(maxOffset, dx));
    ty = Math.max(-maxOffset, Math.min(maxOffset, dy));
    if (!raf) raf = requestAnimationFrame(animate);
  });

  button.addEventListener('pointerleave', () => {
    tx = 0;
    ty = 0;
    if (!raf) raf = requestAnimationFrame(animate);
  });

  return button;
}

/* =========================================================================
 * 5. BOTTOM TAB BAR WITH TAB PILL GLIDE (RTL + LTR Accurate)
 * ========================================================================= */
const lastPillMetrics = new Map();

export function createBottomTabBar({ id = 'main-dock', tabs, activeId, onSelect }) {
  const nav = document.createElement('nav');
  nav.className = 'bottom-dock no-print';
  nav.setAttribute('aria-label', 'Navigation tabs');

  const track = document.createElement('div');
  track.className = 'bottom-dock-track';
  track.setAttribute('role', 'tablist');

  const pill = document.createElement('span');
  pill.className = 'tab-pill';
  pill.setAttribute('aria-hidden', 'true');
  track.appendChild(pill);

  const buttons = new Map();

  tabs.forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-tab';
    btn.setAttribute('role', 'tab');
    const isActive = tab.id === activeId;
    btn.setAttribute('aria-selected', String(isActive));
    if (tab.disabled) btn.disabled = true;

    if (tab.icon) {
      btn.appendChild(createIcon(tab.icon));
    }
    const label = document.createElement('span');
    label.className = 'dock-tab-label';
    label.textContent = tab.label;
    btn.appendChild(label);

    if (tab.badge) {
      const badge = document.createElement('span');
      badge.className = 'dock-tab-badge mono';
      badge.textContent = tab.badge;
      btn.appendChild(badge);
    }

    btn.addEventListener('click', () => {
      if (tab.disabled || tab.id === activeId) return;
      // Save current pill box so the next render glides smoothly from it
      const activeBtn = buttons.get(activeId);
      if (activeBtn) {
        const trackRect = track.getBoundingClientRect();
        const btnRect = activeBtn.getBoundingClientRect();
        lastPillMetrics.set(id, {
          left: btnRect.left - trackRect.left + track.scrollLeft,
          width: btnRect.width
        });
      }
      onSelect(tab.id);
    });

    buttons.set(tab.id, btn);
    track.appendChild(btn);
  });

  nav.appendChild(track);

  const positionPill = (animateFromPrevious = true) => {
    const activeBtn = buttons.get(activeId);
    if (!activeBtn) return;
    const trackRect = track.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const nextLeft = btnRect.left - trackRect.left + track.scrollLeft;
    const nextWidth = btnRect.width;

    const prev = animateFromPrevious ? lastPillMetrics.get(id) : null;
    if (prev && !prefersReducedMotion()) {
      pill.style.transition = 'none';
      pill.style.width = `${prev.width}px`;
      pill.style.transform = `translate3d(${prev.left}px, 0, 0)`;
      // Force style flush then glide cleanly to target tab
      void pill.offsetWidth;
      pill.style.transition = '';
    } else {
      pill.style.transition = 'none';
    }

    pill.style.width = `${nextWidth}px`;
    pill.style.transform = `translate3d(${nextLeft}px, 0, 0)`;
    lastPillMetrics.set(id, { left: nextLeft, width: nextWidth });

    if (!prev) {
      requestAnimationFrame(() => {
        pill.style.transition = '';
      });
    }
  };

  // Position once attached to DOM
  requestAnimationFrame(() => positionPill(true));
  const onResize = () => positionPill(false);
  window.addEventListener('resize', onResize, { passive: true });
  nav.cleanup = () => window.removeEventListener('resize', onResize);

  return nav;
}

/* =========================================================================
 * 6. BUTTON-TO-PROGRESS MORPH (Button -> Progress Bar -> Check -> Button)
 * ========================================================================= */
export function createProgressButton({
  className = 'btn btn--accent btn--lg',
  iconName = 'check',
  label,
  doneLabel,
  magnetic = true,
  onAction
}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `${className} btn-progress`;

  const face = document.createElement('span');
  face.className = 'btn-progress-face';
  const icon = createMorphIcon(iconName, 'check', false);
  const labelEl = document.createElement('span');
  labelEl.className = 'btn-progress-label';
  labelEl.textContent = label;
  face.append(icon, labelEl);

  const barWrap = document.createElement('span');
  barWrap.className = 'btn-progress-track';
  barWrap.setAttribute('aria-hidden', 'true');
  const barFill = document.createElement('span');
  barFill.className = 'btn-progress-fill';
  barWrap.appendChild(barFill);

  btn.append(face, barWrap);

  if (magnetic) makeMagnetic(btn);

  let busy = false;
  btn.addEventListener('click', async () => {
    if (busy || btn.disabled) return;
    busy = true;
    btn.classList.add('is-progressing');
    btn.style.transform = '';
    barFill.style.transform = 'scaleX(0.08)';

    // Smoothly sweep progress while running the real action
    let progress = 0.08;
    let finished = false;
    const stepTimer = setInterval(() => {
      if (finished) return;
      progress = Math.min(0.86, progress + 0.14);
      barFill.style.transform = `scaleX(${progress})`;
    }, 90);

    try {
      const minBeat = new Promise((r) => setTimeout(r, prefersReducedMotion() ? 60 : 480));
      await Promise.all([Promise.resolve(onAction?.(btn)), minBeat]);
      finished = true;
      clearInterval(stepTimer);
      barFill.style.transform = 'scaleX(1)';

      setTimeout(() => {
        btn.classList.remove('is-progressing');
        btn.classList.add('is-complete');
        icon.setState(true);
        if (doneLabel) labelEl.textContent = doneLabel;

        // Smoothly return back to normal button
        setTimeout(() => {
          btn.classList.remove('is-complete');
          icon.setState(false);
          labelEl.textContent = label;
          barFill.style.transform = 'scaleX(0)';
          busy = false;
        }, prefersReducedMotion() ? 350 : 950);
      }, prefersReducedMotion() ? 40 : 240);
    } catch (err) {
      finished = true;
      clearInterval(stepTimer);
      btn.classList.remove('is-progressing', 'is-complete');
      barFill.style.transform = 'scaleX(0)';
      busy = false;
      throw err;
    }
  });

  btn.setLabel = (nextLabel) => {
    label = nextLabel;
    if (!busy) labelEl.textContent = nextLabel;
  };

  return btn;
}

/* =========================================================================
 * 7. VELOCITY TILT TO DRAG (Pointer velocity -> rotational inertia)
 * ========================================================================= */
export function attachVelocityDrag(
  el,
  {
    dropSelector,
    onDrop,
    onTap,
    maxTilt = 12,
    dragThreshold = 6
  }
) {
  if (!el) return;
  el.classList.add('vel-draggable');

  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastTime = 0;
  let dragging = false;
  let moved = false;
  let currentTilt = 0;
  let targetTilt = 0;
  let ghost = null;
  let offsetX = 0;
  let offsetY = 0;
  let activeDrop = null;
  let rafId = 0;
  let curClientX = 0;
  let curClientY = 0;

  const updateGhostLoop = () => {
    if (!dragging || !ghost) return;
    // Exponentially damp tilt back toward 0 as pointer slows down
    targetTilt *= 0.84;
    currentTilt += (targetTilt - currentTilt) * 0.28;
    const x = curClientX - offsetX;
    const y = curClientY - offsetY;
    ghost.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${currentTilt.toFixed(2)}deg) scale(1.03)`;
    rafId = requestAnimationFrame(updateGhostLoop);
  };

  const clearDropHighlight = () => {
    if (activeDrop) {
      activeDrop.classList.remove('vel-drop-over');
      activeDrop = null;
    }
  };

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const interactiveChild = e.target?.closest?.('a, button, input, select, textarea');
    if (interactiveChild && interactiveChild !== el) return;
    startX = curClientX = lastX = e.clientX;
    startY = curClientY = e.clientY;
    lastTime = performance.now();
    moved = false;
    dragging = false;
    currentTilt = 0;
    targetTilt = 0;

    const rect = el.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;

    el.setPointerCapture(e.pointerId);

    const onMove = (ev) => {
      const dxTotal = ev.clientX - startX;
      const dyTotal = ev.clientY - startY;
      curClientX = ev.clientX;
      curClientY = ev.clientY;

      if (!dragging && Math.hypot(dxTotal, dyTotal) > dragThreshold) {
        dragging = true;
        moved = true;
        el.classList.add('vel-dragging-source');

        ghost = el.cloneNode(true);
        ghost.className = `${el.className} vel-drag-ghost`;
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.style.left = '0px';
        ghost.style.top = '0px';
        document.body.appendChild(ghost);
        if (!prefersReducedMotion()) {
          rafId = requestAnimationFrame(updateGhostLoop);
        } else {
          ghost.style.transform = `translate3d(${(curClientX - offsetX).toFixed(1)}px, ${(curClientY - offsetY).toFixed(1)}px, 0)`;
        }
      }

      if (!dragging) return;
      ev.preventDefault();

      const now = performance.now();
      const dt = Math.max(8, now - lastTime);
      const vx = (ev.clientX - lastX) / dt; // px per ms
      lastX = ev.clientX;
      lastTime = now;

      if (!prefersReducedMotion()) {
        targetTilt = Math.max(-maxTilt, Math.min(maxTilt, vx * 11));
      } else if (ghost) {
        ghost.style.transform = `translate3d(${(curClientX - offsetX).toFixed(1)}px, ${(curClientY - offsetY).toFixed(1)}px, 0)`;
      }

      if (dropSelector) {
        ghost.style.visibility = 'hidden';
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        ghost.style.visibility = '';
        const dropTarget = under?.closest?.(dropSelector) || null;
        if (dropTarget !== activeDrop) {
          clearDropHighlight();
          if (dropTarget && dropTarget !== el) {
            activeDrop = dropTarget;
            activeDrop.classList.add('vel-drop-over');
          }
        }
      }
    };

    const cleanup = (ev) => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onCancel);
      if (el.hasPointerCapture(ev.pointerId)) {
        el.releasePointerCapture(ev.pointerId);
      }
      cancelAnimationFrame(rafId);
      el.classList.remove('vel-dragging-source');
      const target = activeDrop;
      clearDropHighlight();
      if (ghost) {
        ghost.remove();
        ghost = null;
      }
      const wasDragging = dragging;
      dragging = false;
      return { wasDragging, target };
    };

    const onUp = (ev) => {
      const { wasDragging, target } = cleanup(ev);
      if (wasDragging && target) {
        onDrop?.(target);
      } else if (!moved) {
        onTap?.();
      }
    };

    const onCancel = (ev) => {
      cleanup(ev);
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
  });
}
