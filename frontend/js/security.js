/**
 * Bộ tiện ích chống Stored XSS & làm sạch URL dùng chung toàn hệ thống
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

  // Cho phép tham số điều hướng nội bộ dạng ?page=...&code=...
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

// Tự động bọc kiểm tra an toàn URL cho modal xem trước tài liệu dùng chung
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