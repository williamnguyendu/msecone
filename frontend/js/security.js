/**
 * Bộ tiện ích chống Stored XSS, làm sạch URL & khoá chống bấm đúp (Race Condition UI)
 */
function escapeHTML(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

function sanitizeUrl(url, allowRelativeQuery = false) {
  if (!url) return '#';
  const raw = String(url).trim();
  if (!raw) return '#';

  if (allowRelativeQuery && raw.startsWith('?') && !raw.startsWith('//')) {
    return raw;
  }

  try {
    const parsed = new URL(raw, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {}

  return '#';
}

function sanitizeImageUrl(url) {
  if (!url) return '';
  const raw = String(url).trim();
  if (!raw) return '';

  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-zA-Z0-9+/=]+$/i.test(raw)) {
    return raw;
  }

  try {
    const parsed = new URL(raw, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {}

  return '';
}

const _inFlightActionLocks = new Set();

async function runWithActionLock(lockKey, triggerEl, asyncFn) {
  if (_inFlightActionLocks.has(lockKey)) return;
  _inFlightActionLocks.add(lockKey);

  let btn = null;
  if (triggerEl) {
    btn = triggerEl.tagName === 'FORM'
      ? triggerEl.querySelector('button[type="submit"]')
      : triggerEl;
  }
  const prevDisabled = btn ? btn.disabled : false;
  if (btn) btn.disabled = true;

  try {
    return await asyncFn();
  } finally {
    _inFlightActionLocks.delete(lockKey);
    if (btn) btn.disabled = prevDisabled;
  }
}

(function wrapGlobalFilePreview() {
  if (typeof window.openFilePreview === 'function') {
    const origOpenFilePreview = window.openFilePreview;
    window.openFilePreview = function (url, title) {
      const safeUrl = sanitizeUrl(url, false);
      if (safeUrl === '#') {
        if (typeof showToast === 'function') {
          showToast('Liên kết tài liệu không hợp lệ hoặc không an toàn.', 'error');
        }
        return;
      }
      return origOpenFilePreview.call(this, safeUrl, String(title || 'Xem trước tài liệu'));
    };
  }
})();