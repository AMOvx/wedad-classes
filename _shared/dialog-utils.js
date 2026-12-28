/* Modern Web Guidance utilities:
 * - Native <dialog> closedby="any" Safari fallback (pointerdown + pointerup outside rect)
 * - Accessible post-interaction form validation (:user-invalid + aria-invalid sync)
 * - Live-region toast announcements
 */

export function enableDialogLightDismissFallback(dialog) {
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
  const isOutside = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) dialog.close();
  });
}

export function bindAccessibleFormValidation(form) {
  if (!form) return;
  const syncField = (el) => {
    if (!el.matches?.('input, textarea, select')) return;
    const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
    const invalid = supportsUserInvalid ? el.matches(':user-invalid') : !el.validity.valid;
    el.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    if (!supportsUserInvalid) {
      el.classList.toggle('user-invalid-fallback', invalid);
    }
    const errId = el.dataset.error;
    if (errId) {
      const ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errId);
      if (invalid) ids.push(errId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    }
  };

  form.querySelectorAll('input, textarea, select').forEach((el) => {
    el.setAttribute('aria-invalid', 'false');
  });
  form.addEventListener('blur', (e) => syncField(e.target), true);
  form.addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true') syncField(e.target);
  });
  form.addEventListener('invalid', (e) => syncField(e.target), true);
}

let toastEl = null;
let toastTimer = null;

export function showToast(message) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  toastEl.classList.add('toast--show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('toast--show');
  }, 2400);
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}
