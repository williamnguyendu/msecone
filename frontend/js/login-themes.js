const LOGIN_THEME_CACHE_KEY = 'msec_login_theme_cache';

const THEME_SLUG_MAP = {
  'giang sinh': 'giang-sinh',
  'tet duong lich': 'tet-duong-lich',
  'tet am lich': 'tet-am-lich',
  'van hoa viet nam': 'van-hoa-viet-nam',
  'trung thu': 'trung-thu',
  'giai phong mien nam': 'giai-phong-mien-nam',
  'quoc khanh': 'quoc-khanh'
};

function normalizeThemeKey(name) {
  const clean = removeAccents(String(name || '').trim()).toLowerCase().replace(/\s+/g, ' ');
  return THEME_SLUG_MAP[clean] || '';
}

function getTodayDateStamp() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

async function initLoginTheme() {
  const authSection = document.getElementById('auth-section');
  if (!authSection) return;

  // Hỗ trợ xem trước nhanh qua URL: ?previewTheme=Giáng sinh (tuỳ chọn)
  const params = new URLSearchParams(window.location.search);
  const previewName = params.get('previewTheme');
  if (previewName) {
    applyLoginTheme(previewName);
    return;
  }

  // Áp dụng ngay cache trong ngày (nếu có) để tránh nhấp nháy giao diện
  const todayStamp = getTodayDateStamp();
  try {
    const cachedRaw = sessionStorage.getItem(LOGIN_THEME_CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (cached.date === todayStamp) {
        applyLoginTheme(cached.giaoDien);
      }
    }
  } catch {}

  // Đồng bộ dữ liệu mới nhất từ Google Sheet ChuDeGiaoDien
  try {
    const res = await callAPI('getActiveLoginTheme');
    if (res && res.success) {
      const giaoDien = res.theme ? res.theme.GiaoDien : '';
      try {
        sessionStorage.setItem(LOGIN_THEME_CACHE_KEY, JSON.stringify({
          date: todayStamp,
          giaoDien
        }));
      } catch {}
      applyLoginTheme(giaoDien);
    }
  } catch {}
}

function clearLoginTheme() {
  const authSection = document.getElementById('auth-section');
  if (!authSection) return;

  Object.values(THEME_SLUG_MAP).forEach(slug => {
    authSection.classList.remove(`theme-${slug}`);
  });

  const oldBackdrop = authSection.querySelector('.msec-theme-backdrop');
  if (oldBackdrop) oldBackdrop.remove();

  const cardWrapper = document.getElementById('auth-card-wrapper');
  if (cardWrapper) {
    const oldDecor = cardWrapper.querySelector('.msec-theme-card-decor');
    if (oldDecor) oldDecor.remove();
  }
}

function applyLoginTheme(giaoDienName) {
  clearLoginTheme();
  const slug = normalizeThemeKey(giaoDienName);
  if (!slug) return;

  const authSection = document.getElementById('auth-section');
  const cardWrapper = document.getElementById('auth-card-wrapper');
  if (!authSection || !cardWrapper) return;

  authSection.classList.add(`theme-${slug}`);

  const backdrop = document.createElement('div');
  backdrop.className = 'msec-theme-backdrop';

  const cardDecor = document.createElement('div');
  cardDecor.className = 'msec-theme-card-decor';

  switch (slug) {
    case 'giang-sinh':
      renderChristmasTheme(backdrop, cardDecor);
      break;
    case 'tet-duong-lich':
      renderNewYearTheme(backdrop, cardDecor);
      break;
    case 'tet-am-lich':
      renderLunarNewYearTheme(backdrop, cardDecor);
      break;
    case 'van-hoa-viet-nam':
      renderVietnamCultureTheme(backdrop, cardDecor);
      break;
    case 'trung-thu':
      renderMidAutumnTheme(backdrop, cardDecor);
      break;
    case 'giai-phong-mien-nam':
      renderLiberationDayTheme(backdrop, cardDecor);
      break;
    case 'quoc-khanh':
      renderNationalDayTheme(backdrop, cardDecor);
      break;
  }

  authSection.prepend(backdrop);
  cardWrapper.appendChild(cardDecor);
}

/* ==================== 1. CHỦ ĐỀ GIÁNG SINH ==================== */
function renderChristmasTheme(backdrop, cardDecor) {
  // Tuyết rơi nhẹ nhàng
  let snowHtml = '';
  const flakes = ['❄', '❅', '❆', '•'];
  for (let i = 0; i < 24; i++) {
    const left = (i * 4.2 + (i % 3) * 1.5) % 98;
    const size = 10 + (i % 4) * 4;
    const dur = 8 + (i % 5) * 2.2;
    const delay = (i % 7) * 1.1;
    const char = flakes[i % flakes.length];
    snowHtml += `<span class="xmas-snowflake" style="left:${left}%;font-size:${size}px;animation-duration:${dur}s;animation-delay:${delay}s;">${char}</span>`;
  }
  backdrop.innerHTML = snowHtml;

  // Tuyết phủ trên các box + Cây thông Noel tinh tế
  cardDecor.innerHTML = `
    <svg class="xmas-snow-cap-left" viewBox="0 0 360 34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="snowGrad1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#e0f2fe"/>
        </linearGradient>
      </defs>
      <path d="M8 14 C25 2, 65 2, 95 10 C125 18, 165 4, 205 11 C245 18, 290 3, 335 11 C348 13, 355 17, 350 21 C342 26, 326 19, 312 24 C298 29, 286 19, 268 23 C248 27, 232 18, 210 25 C190 31, 174 18, 152 22 C130 26, 114 17, 90 24 C68 30, 50 18, 28 23 C14 26, 2 20, 8 14 Z" fill="url(#snowGrad1)"/>
    </svg>

    <svg class="xmas-snow-cap-right" viewBox="0 0 380 34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 13 C35 3, 75 4, 110 12 C145 20, 185 3, 230 11 C275 19, 315 4, 362 12 C374 14, 376 19, 368 22 C356 27, 340 18, 320 24 C300 30, 282 18, 258 23 C234 28, 212 17, 186 24 C162 30, 142 18, 116 23 C90 28, 66 17, 42 23 C24 27, 4 20, 10 13 Z" fill="url(#snowGrad1)"/>
    </svg>

    <svg class="xmas-tree-corner" viewBox="0 0 140 175" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="61" y="142" width="18" height="24" rx="4" fill="#92400e"/>
      <ellipse cx="70" cy="166" rx="34" ry="6" fill="#bae6fd" opacity="0.75"/>
      <path d="M70 24 L24 84 L46 84 L18 118 L42 118 L14 146 L126 146 L98 118 L122 118 L94 84 L116 84 Z" fill="#0f766e"/>
      <path d="M70 24 L42 66 C56 71, 84 71, 98 66 Z" fill="#14b8a6" opacity="0.55"/>
      <path d="M44 84 C55 89, 64 85, 70 88 C77 85, 86 89, 96 84" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M36 118 C49 124, 60 119, 70 123 C81 119, 92 124, 104 118" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="70,6 74,16 85,16 76,22 79,32 70,26 61,32 64,22 55,16 66,16" fill="#facc15"/>
      <circle class="xmas-twinkle" cx="56" cy="64" r="4" fill="#fb7185"/>
      <circle class="xmas-twinkle-delay" cx="84" cy="72" r="4" fill="#38bdf8"/>
      <circle class="xmas-twinkle" cx="48" cy="104" r="4.5" fill="#facc15"/>
      <circle class="xmas-twinkle-delay" cx="90" cy="106" r="4.5" fill="#fb7185"/>
      <circle class="xmas-twinkle" cx="68" cy="132" r="4.5" fill="#38bdf8"/>
      <circle class="xmas-twinkle-delay" cx="40" cy="135" r="4" fill="#facc15"/>
      <circle class="xmas-twinkle" cx="100" cy="135" r="4" fill="#facc15"/>
    </svg>
  `;
}

/* ==================== 2. CHỦ ĐỀ TẾT DƯƠNG LỊCH ==================== */
function renderNewYearTheme(backdrop) {
  const createBurstSVG = (primary, secondary) => `
    <svg viewBox="0 0 160 160" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g stroke="${primary}" stroke-width="2.2" stroke-linecap="round">
        <line x1="80" y1="14" x2="80" y2="42"/><line x1="80" y1="118" x2="80" y2="146"/>
        <line x1="14" y1="80" x2="42" y2="80"/><line x1="118" y1="80" x2="146" y2="80"/>
        <line x1="33" y1="33" x2="53" y2="53"/><line x1="107" y1="107" x2="127" y2="127"/>
        <line x1="127" y1="33" x2="107" y2="53"/><line x1="53" y1="107" x2="33" y2="127"/>
      </g>
      <g stroke="${secondary}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="3 5">
        <line x1="80" y1="26" x2="80" y2="62" transform="rotate(22.5 80 80)"/>
        <line x1="80" y1="26" x2="80" y2="62" transform="rotate(67.5 80 80)"/>
        <line x1="80" y1="26" x2="80" y2="62" transform="rotate(112.5 80 80)"/>
        <line x1="80" y1="26" x2="80" y2="62" transform="rotate(157.5 80 80)"/>
        <line x1="80" y1="26" x2="80" y2="62" transform="rotate(202.5 80 80)"/>
        <line x1="80" y1="26" x2="80" y2="62" transform="rotate(247.5 80 80)"/>
        <line x1="80" y1="26" x2="80" y2="62" transform="rotate(292.5 80 80)"/>
        <line x1="80" y1="26" x2="80" y2="62" transform="rotate(337.5 80 80)"/>
      </g>
      <circle cx="80" cy="80" r="4" fill="${secondary}"/>
    </svg>
  `;

  backdrop.innerHTML = `
    <div class="ny-firework ny-firework-1">${createBurstSVG('#0284c7', '#f59e0b')}</div>
    <div class="ny-firework ny-firework-2">${createBurstSVG('#f59e0b', '#fb7185')}</div>
    <div class="ny-firework ny-firework-3">${createBurstSVG('#38bdf8', '#eab308')}</div>
    <div class="ny-firework ny-firework-4">${createBurstSVG('#f43f5e', '#38bdf8')}</div>
  `;
}

/* ==================== 3. CHỦ ĐỀ TẾT ÂM LỊCH (MAI - ĐÀO - BAO LÌ XÌ) ==================== */
function renderLunarNewYearTheme(backdrop, cardDecor) {
  // Cánh hoa mai & hoa đào bay nhẹ
  let petalsHtml = '';
  for (let i = 0; i < 16; i++) {
    const left = (i * 6.3 + 3) % 96;
    const isMai = i % 2 === 0;
    const bg = isMai ? '#facc15' : '#fda4af';
    const dur = 9 + (i % 4) * 2.5;
    const delay = (i % 6) * 1.2;
    petalsHtml += `<span class="tet-petal" style="left:${left}%;width:10px;height:10px;background:${bg};animation-duration:${dur}s;animation-delay:${delay}s;"></span>`;
  }
  backdrop.innerHTML = petalsHtml;

  cardDecor.innerHTML = `
    <!-- Nhánh Đào (Trái) + Bao lì xì -->
    <svg class="tet-branch-left" viewBox="0 0 220 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M6 12 C58 34, 108 58, 178 112 M72 42 C102 32, 128 24, 156 18 M104 62 C118 88, 126 112, 134 142" stroke="#78350f" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Bao lì xì treo nhánh đào -->
      <g class="tet-lixi-swing">
        <line x1="128" y1="115" x2="128" y2="132" stroke="#eab308" stroke-width="1.8"/>
        <rect x="114" y="132" width="28" height="42" rx="4" fill="#dc2626" stroke="#facc15" stroke-width="1.5"/>
        <path d="M114 142 Q128 150 142 142" fill="none" stroke="#facc15" stroke-width="1.5"/>
        <circle cx="128" cy="153" r="5" fill="#facc15"/>
      </g>
      <!-- Hoa đào -->
      <g transform="translate(65,36)">
        <circle cx="0" cy="-9" r="7" fill="#fda4af"/><circle cx="9" cy="-3" r="7" fill="#fda4af"/>
        <circle cx="5" cy="8" r="7" fill="#fda4af"/><circle cx="-5" cy="8" r="7" fill="#fda4af"/>
        <circle cx="-9" cy="-3" r="7" fill="#fda4af"/><circle cx="0" cy="0" r="3.5" fill="#e11d48"/>
      </g>
      <g transform="translate(148,20) scale(0.85)">
        <circle cx="0" cy="-9" r="7" fill="#fbcfe8"/><circle cx="9" cy="-3" r="7" fill="#fbcfe8"/>
        <circle cx="5" cy="8" r="7" fill="#fbcfe8"/><circle cx="-5" cy="8" r="7" fill="#fbcfe8"/>
        <circle cx="-9" cy="-3" r="7" fill="#fbcfe8"/><circle cx="0" cy="0" r="3.5" fill="#be123c"/>
      </g>
      <g transform="translate(174,108) scale(0.9)">
        <circle cx="0" cy="-9" r="7" fill="#fda4af"/><circle cx="9" cy="-3" r="7" fill="#fda4af"/>
        <circle cx="5" cy="8" r="7" fill="#fda4af"/><circle cx="-5" cy="8" r="7" fill="#fda4af"/>
        <circle cx="-9" cy="-3" r="7" fill="#fda4af"/><circle cx="0" cy="0" r="3.5" fill="#e11d48"/>
      </g>
    </svg>

    <!-- Nhánh Mai Vàng (Phải) + Bao lì xì -->
    <svg class="tet-branch-right" viewBox="0 0 220 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M214 12 C162 34, 112 58, 42 112 M148 42 C118 32, 92 24, 64 18 M116 62 C102 88, 94 112, 86 142" stroke="#78350f" stroke-width="4.5" stroke-linecap="round"/>
      <g class="tet-lixi-swing">
        <line x1="92" y1="115" x2="92" y2="132" stroke="#dc2626" stroke-width="1.8"/>
        <rect x="78" y="132" width="28" height="42" rx="4" fill="#dc2626" stroke="#facc15" stroke-width="1.5"/>
        <path d="M78 142 Q92 150 106 142" fill="none" stroke="#facc15" stroke-width="1.5"/>
        <circle cx="92" cy="153" r="5" fill="#facc15"/>
      </g>
      <!-- Hoa mai vàng -->
      <g transform="translate(154,36)">
        <circle cx="0" cy="-9" r="7" fill="#facc15"/><circle cx="9" cy="-3" r="7" fill="#facc15"/>
        <circle cx="5" cy="8" r="7" fill="#facc15"/><circle cx="-5" cy="8" r="7" fill="#facc15"/>
        <circle cx="-9" cy="-3" r="7" fill="#facc15"/><circle cx="0" cy="0" r="3.5" fill="#b45309"/>
      </g>
      <g transform="translate(72,20) scale(0.85)">
        <circle cx="0" cy="-9" r="7" fill="#fde047"/><circle cx="9" cy="-3" r="7" fill="#fde047"/>
        <circle cx="5" cy="8" r="7" fill="#fde047"/><circle cx="-5" cy="8" r="7" fill="#fde047"/>
        <circle cx="-9" cy="-3" r="7" fill="#fde047"/><circle cx="0" cy="0" r="3.5" fill="#b45309"/>
      </g>
      <g transform="translate(46,108) scale(0.9)">
        <circle cx="0" cy="-9" r="7" fill="#facc15"/><circle cx="9" cy="-3" r="7" fill="#facc15"/>
        <circle cx="5" cy="8" r="7" fill="#facc15"/><circle cx="-5" cy="8" r="7" fill="#facc15"/>
        <circle cx="-9" cy="-3" r="7" fill="#facc15"/><circle cx="0" cy="0" r="3.5" fill="#b45309"/>
      </g>
    </svg>
  `;
}

/* ==================== SVG BẢN ĐỒ VIỆT NAM (BAO GỒM HOÀNG SA & TRƯỜNG SA) ==================== */
function getVietnamMapSVG(className = 'vn-map-backdrop') {
  return `
    <svg class="${className}" viewBox="0 0 320 560" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Hoạ tiết trống đồng tinh tế -->
      <circle cx="155" cy="270" r="135" stroke="#0284c7" stroke-width="1" stroke-dasharray="4 6" opacity="0.45"/>
      <circle cx="155" cy="270" r="105" stroke="#eab308" stroke-width="1" stroke-dasharray="2 5" opacity="0.55"/>
      <!-- Dải đất chữ S Việt Nam -->
      <path d="M118 28 L142 26 L160 44 L172 68 L156 88 L144 108 L132 132 L138 164 L156 196 L184 228 L206 264 L214 304 L206 346 L186 382 L156 410 L124 432 L98 462 L84 446 L96 418 L118 394 L144 374 L164 344 L168 308 L156 270 L132 232 L112 194 L104 152 L92 114 L78 86 L94 56 Z"
        fill="rgba(2, 132, 199, 0.14)" stroke="#0284c7" stroke-width="2" stroke-linejoin="round"/>
      <!-- Phú Quốc -->
      <ellipse cx="66" cy="426" rx="5" ry="9" fill="rgba(2, 132, 199, 0.22)" stroke="#0284c7" stroke-width="1.3"/>
      <!-- Quần đảo Hoàng Sa -->
      <g fill="#0284c7">
        <circle cx="252" cy="222" r="2.6"/><circle cx="262" cy="218" r="2.2"/><circle cx="258" cy="229" r="2.2"/>
        <text x="236" y="244" font-size="9" font-weight="700" fill="#0369a1">Hoàng Sa</text>
      </g>
      <!-- Quần đảo Trường Sa -->
      <g fill="#0284c7">
        <circle cx="248" cy="396" r="2.6"/><circle cx="260" cy="390" r="2.2"/><circle cx="256" cy="404" r="2.4"/><circle cx="270" cy="400" r="2"/>
        <text x="234" y="420" font-size="9" font-weight="700" fill="#0369a1">Trường Sa</text>
      </g>
    </svg>
  `;
}

/* ==================== 4. CHỦ ĐỀ VĂN HOÁ VIỆT NAM ==================== */
function renderVietnamCultureTheme(backdrop, cardDecor) {
  backdrop.innerHTML = `
    ${getVietnamMapSVG('vn-map-backdrop')}
    <!-- Sóng nước & Thuyền ba lá -->
    <div class="vn-boat-water">
      <svg class="vn-boat-glide" viewBox="0 0 180 65" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 44 Q90 60 166 44 Q146 56 90 56 Q34 56 14 44 Z" fill="#92400e"/>
        <path d="M22 44 Q90 53 158 44" stroke="#f59e0b" stroke-width="1.5"/>
        <!-- Người chèo & Nón lá -->
        <polygon points="62,18 46,30 78,30" fill="#fde68a" stroke="#d97706" stroke-width="1.4"/>
        <path d="M54 30 Q62 42 70 30" fill="#0284c7"/>
        <line x1="68" y1="32" x2="96" y2="58" stroke="#78350f" stroke-width="2.2" stroke-linecap="round"/>
      </svg>
      <svg class="w-full h-7 absolute bottom-0 left-0" viewBox="0 0 1200 28" preserveAspectRatio="none">
        <path d="M0 14 Q150 2 300 14 T600 14 T900 14 T1200 14 L1200 28 L0 28 Z" fill="rgba(56, 189, 248, 0.22)"/>
      </svg>
    </div>
  `;

  // Nón lá tinh tế góc thẻ đăng nhập
  cardDecor.innerHTML = `
    <svg class="vn-nonla-corner" viewBox="0 0 130 110" fill="none" xmlns="http://www.w3.org/2000/svg">
      <polygon points="65,12 10,66 120,66" fill="#fef3c7" stroke="#d97706" stroke-width="2" stroke-linejoin="round"/>
      <line x1="65" y1="12" x2="35" y2="66" stroke="#f59e0b" stroke-width="1.2"/>
      <line x1="65" y1="12" x2="65" y2="66" stroke="#f59e0b" stroke-width="1.2"/>
      <line x1="65" y1="12" x2="95" y2="66" stroke="#f59e0b" stroke-width="1.2"/>
      <path d="M24 52 Q65 58 106 52" stroke="#d97706" stroke-width="1.2" fill="none"/>
      <path d="M42 66 Q65 98 88 66" stroke="#f43f5e" stroke-width="2.2" fill="none"/>
    </svg>
  `;
}

/* ==================== 5. CHỦ ĐỀ TRUNG THU ==================== */
function renderMidAutumnTheme(backdrop, cardDecor) {
  backdrop.innerHTML = `
    <svg class="midautumn-moon" viewBox="0 0 140 140" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="70" cy="70" r="46" fill="#fde047"/>
      <circle cx="56" cy="56" r="8" fill="#facc15" opacity="0.6"/>
      <circle cx="84" cy="78" r="11" fill="#facc15" opacity="0.5"/>
      <path d="M18 96 Q36 86 54 96 Q70 86 86 96 L86 106 L18 106 Z" fill="#ffffff" opacity="0.85"/>
    </svg>
  `;

  cardDecor.innerHTML = `
    <!-- Lồng đèn ông sao -->
    <svg class="midautumn-lantern" viewBox="0 0 120 155" fill="none" xmlns="http://www.w3.org/2000/svg">
      <line x1="60" y1="0" x2="60" y2="24" stroke="#d97706" stroke-width="2.2"/>
      <circle cx="60" cy="68" r="44" stroke="#facc15" stroke-width="2.5" fill="rgba(254, 240, 138, 0.25)"/>
      <polygon points="60,24 72,54 104,54 78,73 88,104 60,85 32,104 42,73 16,54 48,54"
        fill="#ef4444" stroke="#facc15" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="60" cy="66" r="9" fill="#fef08a"/>
      <line x1="60" y1="112" x2="60" y2="146" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>
      <line x1="55" y1="114" x2="52" y2="142" stroke="#facc15" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="65" y1="114" x2="68" y2="142" stroke="#facc15" stroke-width="1.8" stroke-linecap="round"/>
    </svg>

    <!-- Bánh trung thu -->
    <svg class="midautumn-mooncake" viewBox="0 0 110 110" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="55" cy="58" r="38" fill="#d97706" stroke="#92400e" stroke-width="3"/>
      <circle cx="55" cy="58" r="29" fill="#f59e0b" stroke="#78350f" stroke-width="1.8" stroke-dasharray="5 3"/>
      <circle cx="55" cy="58" r="14" stroke="#78350f" stroke-width="2"/>
      <path d="M55 44 L55 72 M41 58 L69 58" stroke="#78350f" stroke-width="2"/>
    </svg>
  `;
}

/* ==================== CỜ VIỆT NAM BAY PHẤP PHỚI (18 DẢI SÓNG MƯỢT) ==================== */
function getWavingVietnamFlagHTML() {
  const flagSvg = `
    <svg viewBox="0 0 162 108" xmlns="http://www.w3.org/2000/svg">
      <rect width="162" height="108" fill="#da251d"/>
      <polygon points="81,22 88.5,45 112.5,45 93,59 100.5,82 81,68 61.5,82 69,59 49.5,45 73.5,45" fill="#ffff00"/>
    </svg>
  `;

  let slices = '';
  for (let i = 0; i < 18; i++) {
    slices += `<div class="vn-flag-slice" style="--i:${i};">${flagSvg}</div>`;
  }

  return `
    <div class="vn-flag-stage">
      <div class="vn-flag-pole"></div>
      <div class="vn-flag-cloth">${slices}</div>
    </div>
  `;
}

/* ==================== 6. CHỦ ĐỀ GIẢI PHÓNG MIỀN NAM ==================== */
function renderLiberationDayTheme(backdrop) {
  backdrop.innerHTML = getWavingVietnamFlagHTML();
}

/* ==================== 7. CHỦ ĐỀ QUỐC KHÁNH ==================== */
function renderNationalDayTheme(backdrop) {
  backdrop.innerHTML = `
    ${getWavingVietnamFlagHTML()}
    ${getVietnamMapSVG('vn-map-backdrop')}
  `;
}