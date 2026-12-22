/* =========================================================
   Badirile Early Childhood Development Centre
   Application Logic — Parent Portal, Admin Dashboard, Exports
   POPIA-minded role separation + pure-JS SHA-256 + PDF/XLS
   ========================================================= */

(function () {
  'use strict';

  const STORAGE_KEY = 'badirile_ecd_state_v1';
  const WA_NUMBER = '27661609051';
  const WA_DISPLAY = '066 160 9051';

  /* ---------- Minimal pure-JS SHA-256 (works offline / http / file://) ---------- */
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    const lengthProperty = 'length';
    let i, j;
    let result = '';
    const words = [];
    const asciiBitLength = ascii[lengthProperty] * 8;
    let hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii[lengthProperty] % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) j = j & 0xff;
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words[lengthProperty]] = ((asciiBitLength / maxWord) | 0);
    words[words[lengthProperty]] = (asciiBitLength);
    for (j = 0; j < words[lengthProperty];) {
      const w = words.slice(j, j += 16);
      const oldHash = hash.slice(0);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
        hash.length = 8;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  function hashPassword(password, salt) {
    return sha256(salt + '::badirile_ecd::' + password);
  }

  function makeSalt() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  /* ---------- Utilities ---------- */
  const $ = (id) => document.getElementById(id);

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizePhone(raw) {
    return String(raw || '').replace(/[\s\-()]/g, '');
  }

  function toWaPhone(saPhone) {
    let digits = String(saPhone || '').replace(/\D/g, '');
    if (digits.startsWith('0')) digits = '27' + digits.slice(1);
    else if (!digits.startsWith('27') && digits.length === 9) digits = '27' + digits;
    return digits || WA_NUMBER;
  }

  function formatMoney(n) {
    const num = Number(n) || 0;
    return 'R' + num.toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function formatDateShort(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function calcAgeText(dobStr) {
    if (!dobStr) return '—';
    const dob = new Date(dobStr + 'T00:00:00');
    if (isNaN(dob)) return '—';
    const now = new Date();
    if (dob > now) return 'Future date';
    let years = now.getFullYear() - dob.getFullYear();
    let months = now.getMonth() - dob.getMonth();
    if (now.getDate() < dob.getDate()) months--;
    if (months < 0) { years--; months += 12; }
    if (years <= 0) {
      return months <= 1 ? `${Math.max(0, months)} month` : `${months} months`;
    }
    const yPart = years === 1 ? '1 year' : `${years} years`;
    const mPart = months === 0 ? '' : (months === 1 ? ', 1 month' : `, ${months} months`);
    return yPart + mPart;
  }

  function maskIdNumber(idNum) {
    const s = String(idNum || '').trim();
    if (s.length <= 6) return '••••••';
    return s.slice(0, 6) + ' ' + '•'.repeat(Math.max(4, s.length - 7)) + s.slice(-1);
  }

  function makeSvgPlaceholderDoc(label, colorHex) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="260" viewBox="0 0 420 260">
      <rect width="420" height="260" rx="18" fill="#f8fafc" stroke="${colorHex}" stroke-width="6"/>
      <rect x="24" y="24" width="372" height="44" rx="10" fill="${colorHex}"/>
      <text x="210" y="52" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#ffffff">${label}</text>
      <rect x="34" y="92" width="110" height="128" rx="10" fill="#e2e8f0"/>
      <circle cx="89" cy="136" r="24" fill="#94a3b8"/>
      <path d="M52 204c0-20 16-34 37-34s37 14 37 34" fill="#94a3b8"/>
      <rect x="166" y="100" width="210" height="16" rx="6" fill="#cbd5e1"/>
      <rect x="166" y="128" width="170" height="14" rx="6" fill="#cbd5e1"/>
      <rect x="166" y="154" width="195" height="14" rx="6" fill="#cbd5e1"/>
      <rect x="166" y="184" width="130" height="28" rx="8" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
      <text x="231" y="203" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="bold" fill="#15803d">SAMPLE CERTIFIED</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function showToast(msg, type = 'info') {
    const container = $('toast-container');
    if (!container) return;
    const t = document.createElement('div');
    t.className = 'toast' + (type === 'green' ? ' toast-green' : type === 'red' ? ' toast-red' : '');
    t.textContent = msg;
    container.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transition = 'opacity 0.25s ease';
      setTimeout(() => t.remove(), 260);
    }, 3100);
  }

  function formatBytes(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  /* ---------- Seed / Default State ---------- */
  function createDefaultState() {
    const adminSalt = 'adm_2026_seed';
    const p1Salt = 'p1_seed_2026';
    const p2Salt = 'p2_seed_2026';
    const p3Salt = 'p3_seed_2026';
    const p4Salt = 'p4_seed_2026';

    return {
      settings: {
        adminFee: 100,
        monthlyFee: 300,
        aftercareFee: 0,
        transportFee: 0,
        stationeryFee: 0,
        customLogoDataUrl: null,
        adminUser: 'admin@badirile.co.za',
        adminSalt,
        adminHash: hashPassword('Badirile2026!', adminSalt),
        nextSeq: 5
      },
      parents: [
        {
          id: 'PAR-001',
          firstName: 'Thandi',
          lastName: 'Mokoena',
          idNumber: '9204155123084',
          phone: '082 555 0142',
          address: '42 Jacaranda Street, Brandvlei Badirile Location, Randfontein, 1759',
          nokFirstName: 'Maria',
          nokLastName: 'Mokoena',
          nokRelationship: 'Grandmother',
          nokPhone: '071 555 0198',
          idDoc: {
            name: 'Thandi_Mokoena_Certified_ID.png',
            type: 'image/svg+xml',
            size: 48200,
            dataUrl: makeSvgPlaceholderDoc('SA CERTIFIED ID COPY — SAMPLE', '#1288E0'),
            verified: true
          },
          salt: p1Salt,
          passwordHash: hashPassword('Parent123!', p1Salt),
          popiaConsent: true,
          createdAt: '2026-12-10T08:30:00Z'
        },
        {
          id: 'PAR-002',
          firstName: 'Sipho',
          lastName: 'Ndlovu',
          idNumber: '8811035678081',
          phone: '073 555 0211',
          address: '118 Protea Avenue, Phase 1',
          nokFirstName: 'Bongi',
          nokLastName: 'Ndlovu',
          nokRelationship: 'Partner / Spouse',
          nokPhone: '076 555 0334',
          idDoc: null, // Intentionally missing to demonstrate Missing ID tracking
          salt: p2Salt,
          passwordHash: hashPassword('Sipho2026!', p2Salt),
          popiaConsent: true,
          createdAt: '2026-12-14T11:15:00Z'
        },
        {
          id: 'PAR-003',
          firstName: 'Lerato',
          lastName: 'Khumalo',
          idNumber: '9508220891087',
          phone: '061 555 0490',
          address: '7 Marula Close, Zone 2',
          nokFirstName: 'Jabu',
          nokLastName: 'Khumalo',
          nokRelationship: 'Aunt',
          nokPhone: '083 555 0772',
          idDoc: {
            name: 'Lerato_Khumalo_ID.png',
            type: 'image/svg+xml',
            size: 52100,
            dataUrl: makeSvgPlaceholderDoc('SA CERTIFIED ID COPY — SAMPLE', '#16A34A'),
            verified: false
          },
          salt: p3Salt,
          passwordHash: hashPassword('Lerato2026!', p3Salt),
          popiaConsent: true,
          createdAt: '2026-12-17T09:45:00Z'
        },
        {
          id: 'PAR-004',
          firstName: 'David',
          lastName: 'Molefe',
          idNumber: '9002105432089',
          phone: '079 555 0615',
          address: '15 Acacia Road, Zone 4',
          nokFirstName: 'Grace',
          nokLastName: 'Molefe',
          nokRelationship: 'Sister / Brother',
          nokPhone: '084 555 0819',
          idDoc: {
            name: 'David_Molefe_ID.png',
            type: 'image/svg+xml',
            size: 44800,
            dataUrl: makeSvgPlaceholderDoc('SA CERTIFIED ID COPY — SAMPLE', '#F05219'),
            verified: true
          },
          salt: p4Salt,
          passwordHash: hashPassword('David2026!', p4Salt),
          popiaConsent: true,
          createdAt: '2026-12-19T14:20:00Z'
        }
      ],
      registrations: [
        {
          id: 'BAD-2026-001',
          parentId: 'PAR-001',
          childFirstName: 'Kgosi',
          childLastName: 'Mokoena',
          childIdNumber: '2205145012083',
          dob: '2022-05-14',
          allergies: 'None',
          medicalConditions: '',
          emergencyNumber: '082 555 0142',
          childDoc: {
            name: 'Kgosi_Clinic_Card.png',
            type: 'image/svg+xml',
            size: 38400,
            dataUrl: makeSvgPlaceholderDoc('BIRTH CERT / CLINIC CARD', '#16A34A')
          },
          fees: {
            adminFee: 100,
            monthlyFee: 300,
            aftercareFee: 0,
            transportFee: 0,
            stationeryFee: 0
          },
          paymentDate: '1st',
          paymentMethod: 'Capitec Pay',
          adminFeePaid: true,
          adminFeePaidAt: '2026-12-10',
          monthlyFeePaid: true,
          monthlyFeePaidAt: '2026-12-10',
          status: 'Approved',
          adminNote: 'Welcome to Badirile ECD Centre! All documents verified.',
          createdAt: '2026-12-10T08:30:00Z'
        },
        {
          id: 'BAD-2026-002',
          parentId: 'PAR-002',
          childFirstName: 'Amahle',
          childLastName: 'Ndlovu',
          childIdNumber: '',
          dob: '2023-09-02',
          allergies: 'Peanuts',
          medicalConditions: 'Mild asthma (carries pump)',
          emergencyNumber: '076 555 0334',
          childDoc: null,
          fees: {
            adminFee: 100,
            monthlyFee: 300,
            aftercareFee: 0,
            transportFee: 0,
            stationeryFee: 0
          },
          paymentDate: '25th',
          paymentMethod: 'Cash',
          adminFeePaid: false,
          adminFeePaidAt: null,
          monthlyFeePaid: false,
          monthlyFeePaidAt: null,
          status: 'Pending',
          adminNote: 'Please upload certified parent ID copy before approval.',
          createdAt: '2026-12-14T11:15:00Z'
        },
        {
          id: 'BAD-2026-003',
          parentId: 'PAR-003',
          childFirstName: 'Karabo',
          childLastName: 'Khumalo',
          childIdNumber: '2402190234085',
          dob: '2024-02-19',
          allergies: 'Milk / Dairy',
          medicalConditions: '',
          emergencyNumber: '061 555 0490',
          childDoc: {
            name: 'Karabo_Birth_Cert.png',
            type: 'image/svg+xml',
            size: 41200,
            dataUrl: makeSvgPlaceholderDoc('BIRTH CERTIFICATE — SAMPLE', '#1288E0')
          },
          fees: {
            adminFee: 100,
            monthlyFee: 300,
            aftercareFee: 0,
            transportFee: 0,
            stationeryFee: 0
          },
          paymentDate: '15th',
          paymentMethod: 'EFT',
          adminFeePaid: true,
          adminFeePaidAt: '2026-12-17',
          monthlyFeePaid: false,
          monthlyFeePaidAt: null,
          status: 'Pending',
          adminNote: 'R100 Admin Fee received via EFT. Awaiting first month R300.',
          createdAt: '2026-12-17T09:45:00Z'
        },
        {
          id: 'BAD-2026-004',
          parentId: 'PAR-004',
          childFirstName: 'Lesedi',
          childLastName: 'Molefe',
          childIdNumber: '2108015112082',
          dob: '2021-08-01',
          allergies: 'None',
          medicalConditions: '',
          emergencyNumber: '079 555 0615',
          childDoc: null,
          fees: {
            adminFee: 100,
            monthlyFee: 300,
            aftercareFee: 0,
            transportFee: 0,
            stationeryFee: 0
          },
          paymentDate: '7th',
          paymentMethod: 'Cash',
          adminFeePaid: true,
          adminFeePaidAt: '2026-12-19',
          monthlyFeePaid: true,
          monthlyFeePaidAt: '2026-12-19',
          status: 'Approved',
          adminNote: 'Enrolled for 2027 Grade R readiness group.',
          createdAt: '2026-12-19T14:20:00Z'
        }
      ]
    };
  }

  let state = loadState();
  let session = { role: null, parentId: null }; // 'parent' | 'admin' | null
  let pendingParentIdDoc = null;
  let pendingChildDoc = null;
  let currentRegStep = 1;
  let adminFilter = 'all';
  let revealedParentId = false;
  let confirmCallback = null;
  let activeDetailRegId = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.settings && Array.isArray(parsed.parents) && Array.isArray(parsed.registrations)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('localStorage unavailable, using in-memory store:', e);
    }
    const seed = createDefaultState();
    saveState(seed);
    return seed;
  }

  function saveState(nextState = state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      return true;
    } catch (e) {
      console.warn('Storage quota warning:', e);
      showToast('Note: Browser storage is full — uploaded files kept for this session only.', 'red');
      return false;
    }
  }

  /* ---------- Image / File Processing ---------- */
  function readFileAsCompressedDataUrl(file, maxDim = 900, quality = 0.72) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve(null);
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        if (file.size > 1.8 * 1024 * 1024) {
          showToast('PDF is large — keeping filename & record. Please also send on WhatsApp if needed.', 'info');
          return resolve({
            name: file.name,
            type: 'application/pdf',
            size: file.size,
            dataUrl: null,
            tooLargeForBrowser: true
          });
        }
        const reader = new FileReader();
        reader.onload = () => resolve({ name: file.name, type: 'application/pdf', size: file.size, dataUrl: reader.result });
        reader.onerror = () => reject(new Error('Could not read PDF file'));
        reader.readAsDataURL(file);
        return;
      }
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              const ratio = Math.min(maxDim / width, maxDim / height);
              width = Math.round(width * ratio);
              height = Math.round(height * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            resolve({ name: file.name, type: 'image/jpeg', size: file.size, dataUrl });
          };
          img.onerror = () => reject(new Error('Invalid image file'));
          img.src = ev.target.result;
        };
        reader.onerror = () => reject(new Error('Could not read image'));
        reader.readAsDataURL(file);
        return;
      }
      reject(new Error('Please upload a photo (JPG/PNG) or PDF file.'));
    });
  }

  /* ---------- Logo & Dynamic Fee Display ---------- */
  const DEFAULT_LOGO_SRC = './assets/badirile-logo-opt.jpg';
  function applyLogo() {
    const box = $('header-logo-box');
    if (!box) return;
    const src = state.settings.customLogoDataUrl || DEFAULT_LOGO_SRC;
    box.innerHTML = `<img src="${src}" alt="Badirile Early Childhood Development Centre Logo" />`;
  }

  function regTotalDue(fees) {
    return (Number(fees.adminFee) || 0)
      + (Number(fees.monthlyFee) || 0)
      + (Number(fees.aftercareFee) || 0)
      + (Number(fees.transportFee) || 0)
      + (Number(fees.stationeryFee) || 0);
  }

  function updateFeePreviews() {
    const s = state.settings;
    const total = regTotalDue(s);
    const extras = (Number(s.aftercareFee) || 0) + (Number(s.transportFee) || 0) + (Number(s.stationeryFee) || 0);
    const breakdownText = extras > 0
      ? `${formatMoney(s.adminFee)} Admin + ${formatMoney(s.monthlyFee)} First Month + ${formatMoney(extras)} Extras`
      : `${formatMoney(s.adminFee)} Admin + ${formatMoney(s.monthlyFee)} First Month`;

    if ($('home-total-due')) $('home-total-due').textContent = formatMoney(total);
    if ($('home-fee-breakdown')) $('home-fee-breakdown').textContent = breakdownText;
    if ($('fee-show-admin')) $('fee-show-admin').textContent = formatMoney(s.adminFee);
    if ($('fee-show-monthly')) $('fee-show-monthly').textContent = formatMoney(s.monthlyFee);
    if ($('fee-show-aftercare')) $('fee-show-aftercare').textContent = formatMoney(s.aftercareFee);
    if ($('fee-show-transport')) $('fee-show-transport').textContent = formatMoney(s.transportFee);
    if ($('fee-show-stationery')) $('fee-show-stationery').textContent = formatMoney(s.stationeryFee);
    if ($('fee-show-breakdown')) $('fee-show-breakdown').textContent = breakdownText;
    if ($('fee-show-total')) $('fee-show-total').textContent = formatMoney(total);
  }

  /* ---------- Navigation / View Router ---------- */
  function showView(viewId) {
    document.querySelectorAll('.view-section').forEach((sec) => sec.classList.remove('active'));
    const target = $(`view-${viewId}`);
    if (target) target.classList.add('active');

    document.body.classList.remove('view-home', 'view-form', 'view-admin', 'view-portal');
    if (viewId === 'home') document.body.classList.add('view-home');
    else if (viewId === 'admin-dashboard') document.body.classList.add('view-admin');
    else if (viewId === 'parent-dashboard') document.body.classList.add('view-portal');
    else document.body.classList.add('view-form');

    updateHeaderNav();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (viewId === 'parent-dashboard') renderParentDashboard();
    if (viewId === 'admin-dashboard') renderAdminDashboard();
    if (viewId === 'register') updateFeePreviews();
  }

  function updateHeaderNav() {
    const navParent = $('nav-parent-btn');
    const navAdmin = $('nav-admin-btn');
    if (!navParent || !navAdmin) return;
    if (session.role === 'parent') {
      navParent.innerHTML = `<span aria-hidden="true">👪</span><span class="pill-label-desktop">My Portal</span>`;
      navAdmin.innerHTML = `<span aria-hidden="true">🔒</span><span class="pill-label-desktop">Admin</span>`;
    } else if (session.role === 'admin') {
      navParent.innerHTML = `<span aria-hidden="true">🏠</span><span class="pill-label-desktop">Home</span>`;
      navAdmin.innerHTML = `<span aria-hidden="true">📊</span><span class="pill-label-desktop">Dashboard</span>`;
    } else {
      navParent.innerHTML = `<span aria-hidden="true">👪</span><span class="pill-label-desktop">Parent</span>`;
      navAdmin.innerHTML = `<span aria-hidden="true">🔒</span><span class="pill-label-desktop">Admin</span>`;
    }
  }

  /* ---------- Modals & Confirm ---------- */
  function openModal(id) {
    const m = $(id);
    if (m) m.classList.add('open');
  }

  function closeModal(id) {
    const m = $(id);
    if (m) m.classList.remove('open');
  }

  function askConfirm(title, message, onYes, okLabel = 'Confirm') {
    $('confirm-title').textContent = title;
    $('confirm-msg').textContent = message;
    $('confirm-ok-btn').textContent = okLabel;
    confirmCallback = onYes;
    openModal('modal-confirm');
  }

  function openDocPreview(title, docObj) {
    $('modal-doc-title').textContent = title;
    const body = $('modal-doc-body');
    const dl = $('modal-doc-download');
    if (!docObj) {
      body.innerHTML = `<p class="text-muted">No file uploaded yet.</p>`;
      dl.classList.add('hidden');
      openModal('modal-doc');
      return;
    }
    if (docObj.dataUrl && docObj.type && docObj.type.startsWith('image/')) {
      body.innerHTML = `
        <p style="font-weight:700; margin:0 0 8px;">${esc(docObj.name)}</p>
        <img class="doc-preview-img" src="${docObj.dataUrl}" alt="${esc(title)}" />
      `;
      dl.href = docObj.dataUrl;
      dl.download = docObj.name || 'document.jpg';
      dl.classList.remove('hidden');
    } else if (docObj.dataUrl && docObj.type === 'application/pdf') {
      body.innerHTML = `
        <div style="font-size:46px;" aria-hidden="true">📄</div>
        <p style="font-weight:800; margin:6px 0;">${esc(docObj.name)}</p>
        <p class="text-muted">PDF document (${formatBytes(docObj.size)}). Tap Download below to open it on your device.</p>
        <iframe src="${docObj.dataUrl}" style="width:100%; height:300px; border:1px solid #cbd5e1; border-radius:10px; margin-top:10px;" title="PDF Preview"></iframe>
      `;
      dl.href = docObj.dataUrl;
      dl.download = docObj.name || 'document.pdf';
      dl.classList.remove('hidden');
    } else {
      body.innerHTML = `
        <div style="font-size:42px;" aria-hidden="true">📎</div>
        <p style="font-weight:800;">${esc(docObj.name)}</p>
        <p class="text-muted">File recorded (${formatBytes(docObj.size)}). It exceeded browser preview size, so please ask the parent to send a photo on WhatsApp if needed.</p>
      `;
      dl.classList.add('hidden');
    }
    openModal('modal-doc');
  }

  /* ---------- Registration Wizard ---------- */
  function startRegistration(addingForLoggedParent = false) {
    resetRegForm();
    if (addingForLoggedParent && session.role === 'parent') {
      const parent = state.parents.find((p) => p.id === session.parentId);
      if (parent) {
        $('p-first').value = parent.firstName;
        $('p-last').value = parent.lastName;
        $('p-id').value = parent.idNumber;
        $('p-phone').value = parent.phone;
        $('p-address').value = parent.address;
        $('nok-first').value = parent.nokFirstName;
        $('nok-last').value = parent.nokLastName;
        $('nok-rel').value = parent.nokRelationship;
        $('nok-phone').value = parent.nokPhone;
        pendingParentIdDoc = parent.idDoc || null;
        renderUploadPreview('p-id-doc', pendingParentIdDoc);
        $('pw-section-title').classList.add('hidden');
        $('pw-section-fields').classList.add('hidden');
        $('reg-title').textContent = 'Register Another Child';
        $('reg-subtitle').textContent = `Adding a child to ${parent.firstName} ${parent.lastName}'s account.`;
        goToRegStep(2);
        showView('register');
        return;
      }
    }
    $('pw-section-title').classList.remove('hidden');
    $('pw-section-fields').classList.remove('hidden');
    $('reg-title').textContent = 'Child Registration Form';
    $('reg-subtitle').textContent = 'Fill in these 3 easy steps. Fields with * are required.';
    goToRegStep(1);
    showView('register');
  }

  function resetRegForm() {
    $('registration-form').reset();
    pendingParentIdDoc = null;
    pendingChildDoc = null;
    renderUploadPreview('p-id-doc', null);
    renderUploadPreview('c-doc', null);
    $('c-age-display').classList.add('hidden');
    $('pay-date-val').value = '';
    $('pay-method-val').value = '';
    $('pay-method-hint').classList.add('hidden');
    document.querySelectorAll('.choice-card.selected').forEach((el) => el.classList.remove('selected'));
    document.querySelectorAll('.quick-chip.active').forEach((el) => el.classList.remove('active'));
    document.querySelectorAll('.field.has-error').forEach((el) => el.classList.remove('has-error'));
    document.querySelectorAll('.input.error, .select.error, .textarea.error').forEach((el) => el.classList.remove('error'));
    updateFeePreviews();
  }

  function goToRegStep(step) {
    currentRegStep = step;
    [1, 2, 3].forEach((n) => {
      $(`reg-step-${n}`).classList.toggle('hidden', n !== step);
      const pill = $(`stepper-${n}`);
      pill.classList.toggle('active', n === step);
      pill.classList.toggle('done', n < step);
    });
    if (step === 3) {
      updateFeePreviews();
      const childName = `${$('c-first').value.trim()} ${$('c-last').value.trim()}`.trim();
      const parentName = `${$('p-first').value.trim()} ${$('p-last').value.trim()}`.trim();
      const age = calcAgeText($('c-dob').value);
      const idStatus = pendingParentIdDoc ? 'Uploaded ✓' : 'Not uploaded yet (please send soon)';
      $('review-summary-text').innerHTML = `
        <strong>Quick Check:</strong><br/>
        Child: <strong>${esc(childName || '—')}</strong> (${esc(age)}) · Allergies: <strong>${esc($('c-allergies').value.trim() || '—')}</strong><br/>
        Parent: <strong>${esc(parentName || '—')}</strong> · Certified ID Copy: <strong>${esc(idStatus)}</strong>
      `;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setFieldError(fieldId, inputId, hasErr) {
    const f = $(fieldId);
    const inp = inputId ? $(inputId) : null;
    if (f) f.classList.toggle('has-error', hasErr);
    if (inp) inp.classList.toggle('error', hasErr);
    return hasErr;
  }

  function validateStep1() {
    let bad = null;
    const check = (fieldId, inputId, cond) => {
      if (setFieldError(fieldId, inputId, cond) && !bad) bad = $(fieldId);
    };

    const pFirst = $('p-first').value.trim();
    const pLast = $('p-last').value.trim();
    const pId = $('p-id').value.trim().replace(/\s+/g, '');
    const pPhoneDigits = normalizePhone($('p-phone').value);
    const pAddr = $('p-address').value.trim();
    const nFirst = $('nok-first').value.trim();
    const nLast = $('nok-last').value.trim();
    const nRel = $('nok-rel').value;
    const nPhoneDigits = normalizePhone($('nok-phone').value);

    check('field-p-first', 'p-first', pFirst.length < 2);
    check('field-p-last', 'p-last', pLast.length < 2);
    check('field-p-id', 'p-id', pId.length < 6 || pId.length > 16);
    check('field-p-phone', 'p-phone', pPhoneDigits.length < 9);
    check('field-p-address', 'p-address', pAddr.length < 4);
    check('field-nok-first', 'nok-first', nFirst.length < 2);
    check('field-nok-last', 'nok-last', nLast.length < 2);
    check('field-nok-rel', 'nok-rel', !nRel);
    check('field-nok-phone', 'nok-phone', nPhoneDigits.length < 9);

    if (session.role !== 'parent') {
      const pw1 = $('p-pass').value;
      const pw2 = $('p-pass2').value;
      const consent = $('popia-consent').checked;
      check('field-p-pass', 'p-pass', pw1.length < 6);
      check('field-p-pass2', 'p-pass2', pw1 !== pw2 || !pw2);
      check('field-popia', null, !consent);
    }

    if (bad) {
      bad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('Please fill in the highlighted fields first.', 'red');
      return false;
    }

    if (!pendingParentIdDoc) {
      showToast('Reminder: Certified ID Copy not uploaded yet — you can add it later.', 'info');
    }
    return true;
  }

  function validateStep2() {
    let bad = null;
    const check = (fieldId, inputId, cond) => {
      if (setFieldError(fieldId, inputId, cond) && !bad) bad = $(fieldId);
    };
    const dob = $('c-dob').value;
    const dobValid = dob && new Date(dob + 'T00:00:00') <= new Date();

    check('field-c-first', 'c-first', $('c-first').value.trim().length < 2);
    check('field-c-last', 'c-last', $('c-last').value.trim().length < 2);
    check('field-c-dob', 'c-dob', !dobValid);
    check('field-c-allergies', 'c-allergies', $('c-allergies').value.trim().length < 1);
    check('field-c-emerg', 'c-emerg', normalizePhone($('c-emerg').value).length < 9);

    if (bad) {
      bad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('Please complete your child\'s details.', 'red');
      return false;
    }
    return true;
  }

  function validateStep3() {
    let ok = true;
    const payDate = $('pay-date-val').value;
    const payMethod = $('pay-method-val').value;
    if (setFieldError('field-pay-date', null, !payDate)) ok = false;
    if (setFieldError('field-pay-method', null, !payMethod)) ok = false;
    if (!ok) {
      showToast('Please choose a Payment Date AND Payment Method.', 'red');
    }
    return ok;
  }

  function renderUploadPreview(inputId, docObj) {
    const box = $(`box-${inputId}`);
    const preview = $(`preview-${inputId}`);
    if (!box || !preview) return;
    if (!docObj) {
      box.classList.remove('has-file');
      preview.classList.add('hidden');
      preview.innerHTML = '';
      return;
    }
    box.classList.add('has-file');
    preview.classList.remove('hidden');
    const thumb = (docObj.dataUrl && docObj.type && docObj.type.startsWith('image/'))
      ? `<img src="${docObj.dataUrl}" alt="Uploaded preview" />`
      : `<div style="width:48px;height:48px;border-radius:8px;background:#e0f2fe;display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">📄</div>`;
    preview.innerHTML = `
      <div class="upload-preview">
        ${thumb}
        <div class="upload-meta">
          <div class="upload-name">${esc(docObj.name)}</div>
          <div class="upload-size">Ready to submit ${docObj.size ? '· ' + formatBytes(docObj.size) : ''}</div>
        </div>
        <button type="button" class="btn btn-sm btn-outline" data-clear-upload="${inputId}">Remove</button>
      </div>
    `;
    const rmBtn = preview.querySelector('[data-clear-upload]');
    if (rmBtn) {
      rmBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (inputId === 'p-id-doc') pendingParentIdDoc = null;
        else pendingChildDoc = null;
        $(inputId).value = '';
        renderUploadPreview(inputId, null);
      });
    }
  }

  function handleRegistrationSubmit(e) {
    e.preventDefault();
    if (!validateStep2()) { goToRegStep(2); return; }
    if (!validateStep3()) return;

    const nowIso = new Date().toISOString();
    let parent = null;

    if (session.role === 'parent') {
      parent = state.parents.find((p) => p.id === session.parentId);
    }

    if (!parent) {
      const phoneNorm = normalizePhone($('p-phone').value);
      const idNorm = $('p-id').value.trim().replace(/\s+/g, '');
      const existing = state.parents.find(
        (p) => normalizePhone(p.phone) === phoneNorm || p.idNumber.replace(/\s+/g, '') === idNorm
      );
      if (existing) {
        showToast('An account with this phone or ID number already exists. Please use Parent Login to add another child.', 'red');
        return;
      }
      const salt = makeSalt();
      parent = {
        id: 'PAR-' + String(state.settings.nextSeq).padStart(3, '0'),
        firstName: $('p-first').value.trim(),
        lastName: $('p-last').value.trim(),
        idNumber: idNorm,
        phone: $('p-phone').value.trim(),
        address: $('p-address').value.trim(),
        nokFirstName: $('nok-first').value.trim(),
        nokLastName: $('nok-last').value.trim(),
        nokRelationship: $('nok-rel').value,
        nokPhone: $('nok-phone').value.trim(),
        idDoc: pendingParentIdDoc ? { ...pendingParentIdDoc, verified: false } : null,
        salt,
        passwordHash: hashPassword($('p-pass').value, salt),
        popiaConsent: true,
        createdAt: nowIso
      };
      state.parents.push(parent);
      session = { role: 'parent', parentId: parent.id };
    }

    const regId = 'BAD-2026-' + String(state.settings.nextSeq++).padStart(3, '0');
    const s = state.settings;
    const fees = {
      adminFee: Number(s.adminFee) || 0,
      monthlyFee: Number(s.monthlyFee) || 0,
      aftercareFee: Number(s.aftercareFee) || 0,
      transportFee: Number(s.transportFee) || 0,
      stationeryFee: Number(s.stationeryFee) || 0
    };
    const newReg = {
      id: regId,
      parentId: parent.id,
      childFirstName: $('c-first').value.trim(),
      childLastName: $('c-last').value.trim(),
      childIdNumber: $('c-id').value.trim().replace(/\s+/g, ''),
      dob: $('c-dob').value,
      allergies: $('c-allergies').value.trim(),
      medicalConditions: $('c-med').value.trim(),
      emergencyNumber: $('c-emerg').value.trim(),
      childDoc: pendingChildDoc || null,
      fees,
      paymentDate: $('pay-date-val').value,
      paymentMethod: $('pay-method-val').value,
      adminFeePaid: false,
      adminFeePaidAt: null,
      monthlyFeePaid: false,
      monthlyFeePaidAt: null,
      status: 'Pending',
      adminNote: '',
      createdAt: nowIso
    };

    state.registrations.unshift(newReg);
    saveState();

    // Populate success screen
    const total = regTotalDue(fees);
    $('success-ref').textContent = regId;
    $('success-summary-box').innerHTML = `
      <div class="fee-row"><span class="fee-row-title">Child Name</span><span class="fee-amt">${esc(newReg.childFirstName)} ${esc(newReg.childLastName)}</span></div>
      <div class="fee-row"><span class="fee-row-title">Age</span><span class="fee-amt">${esc(calcAgeText(newReg.dob))}</span></div>
      <div class="fee-row"><span class="fee-row-title">Payment Date</span><span class="fee-amt">${esc(newReg.paymentDate)} of month</span></div>
      <div class="fee-row"><span class="fee-row-title">Payment Method</span><span class="fee-amt">${esc(newReg.paymentMethod)}</span></div>
      <div class="fee-row"><span class="fee-row-title">Certified ID Copy</span><span class="fee-amt">${parent.idDoc ? 'Uploaded ✓' : 'Pending'}</span></div>
      <div class="fee-total-box">
        <div>
          <span class="fee-total-label">TOTAL DUE ON REGISTRATION</span>
          <span class="fee-total-breakdown">${formatMoney(fees.adminFee)} Admin + ${formatMoney(fees.monthlyFee)} First Month</span>
        </div>
        <span class="fee-total-value">${formatMoney(total)}</span>
      </div>
    `;
    const waText = `Hello Badirile ECD Centre! I have registered my child ${newReg.childFirstName} ${newReg.childLastName} (Ref: ${regId}). Total due: ${formatMoney(total)} via ${newReg.paymentMethod} (monthly date: ${newReg.paymentDate}).`;
    $('success-wa-btn').href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waText)}`;

    showToast('Registration submitted successfully!', 'green');
    showView('success');
  }

  /* ---------- Parent Login & Portal (Strict Isolation) ---------- */
  function handleParentLogin(e) {
    e.preventDefault();
    const ident = $('pl-ident').value.trim();
    const pass = $('pl-pass').value;
    const errEl = $('pl-error');
    const identNorm = normalizePhone(ident);
    const parent = state.parents.find(
      (p) => normalizePhone(p.phone) === identNorm || p.idNumber.replace(/\s+/g, '') === ident.replace(/\s+/g, '')
    );
    if (!parent || hashPassword(pass, parent.salt) !== parent.passwordHash) {
      errEl.textContent = 'Phone/ID number or password is incorrect. Please try again.';
      errEl.style.display = 'block';
      return;
    }
    errEl.style.display = 'none';
    session = { role: 'parent', parentId: parent.id };
    revealedParentId = false;
    showToast(`Welcome back, ${parent.firstName}!`, 'green');
    showView('parent-dashboard');
  }

  function renderParentDashboard() {
    if (session.role !== 'parent') { showView('parent-login'); return; }
    const parent = state.parents.find((p) => p.id === session.parentId);
    if (!parent) { session = { role: null, parentId: null }; showView('parent-login'); return; }

    $('pdash-welcome').textContent = `Welcome, ${parent.firstName} ${parent.lastName} · Private Family Portal`;

    const shownId = revealedParentId ? parent.idNumber : maskIdNumber(parent.idNumber);
    $('pdash-parent-card').innerHTML = `
      <div class="child-card-top" style="margin-bottom:10px; padding-bottom:10px;">
        <div>
          <strong style="font-family:var(--font-display); font-size:17px;">Parent / Guardian Profile</strong>
          <div class="text-muted">Only you and Badirile Admin can see this.</div>
        </div>
        <span class="badge ${parent.idDoc ? 'badge-green' : 'badge-amber'}">
          ${parent.idDoc ? '✓ ID Copy Uploaded' : '⚠ ID Copy Missing'}
        </span>
      </div>
      <div class="detail-kv-grid">
        <div class="kv-item"><span class="kv-label">Full Name</span><span class="kv-val">${esc(parent.firstName)} ${esc(parent.lastName)}</span></div>
        <div class="kv-item">
          <span class="kv-label">ID Number (Hidden by default)</span>
          <span class="kv-val mono">${esc(shownId)}
            <button type="button" class="btn btn-sm btn-outline" id="btn-toggle-my-id" style="margin-left:6px; min-height:28px; padding:2px 8px; font-size:11px;">
              ${revealedParentId ? 'Hide' : 'Show'}
            </button>
          </span>
        </div>
        <div class="kv-item"><span class="kv-label">Phone Number</span><span class="kv-val">${esc(parent.phone)}</span></div>
        <div class="kv-item"><span class="kv-label">Next of Kin</span><span class="kv-val">${esc(parent.nokFirstName)} ${esc(parent.nokLastName)} (${esc(parent.nokRelationship)}) · ${esc(parent.nokPhone)}</span></div>
        <div class="kv-item" style="grid-column:1 / -1;"><span class="kv-label">Address</span><span class="kv-val">${esc(parent.address)}</span></div>
      </div>
      <div class="doc-status-row">
        ${parent.idDoc ? `<button type="button" class="btn btn-sm btn-outline" id="btn-parent-view-id">👁 View My ID Copy</button>` : ''}
        <label class="btn btn-sm ${parent.idDoc ? 'btn-outline' : 'btn-orange'}" style="cursor:pointer;">
          ${parent.idDoc ? '↻ Replace ID Copy' : '📤 Upload Certified ID Copy'}
          <input type="file" id="parent-late-id-input" accept="image/*,.pdf" class="hidden" />
        </label>
      </div>
    `;

    $('btn-toggle-my-id')?.addEventListener('click', () => {
      revealedParentId = !revealedParentId;
      renderParentDashboard();
    });
    $('btn-parent-view-id')?.addEventListener('click', () => openDocPreview('My Certified ID Copy', parent.idDoc));
    $('parent-late-id-input')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        parent.idDoc = { ...(await readFileAsCompressedDataUrl(f)), verified: false };
        saveState();
        showToast('Certified ID Copy uploaded!', 'green');
        renderParentDashboard();
      } catch (err) {
        showToast(err.message, 'red');
      }
    });

    // ONLY registrations belonging to this logged-in parent!
    const myRegs = state.registrations.filter((r) => r.parentId === parent.id);
    const listEl = $('pdash-children-list');
    if (myRegs.length === 0) {
      listEl.innerHTML = `<div class="empty-state"><p>No children registered yet. Tap "+ Register Another Child" above.</p></div>`;
      return;
    }

    listEl.innerHTML = myRegs.map((reg) => {
      const total = regTotalDue(reg.fees);
      const statusClass = reg.status === 'Approved' ? 'badge-green' : reg.status === 'Rejected' ? 'badge-red' : 'badge-amber';
      const waMsg = `Hello Badirile ECD Centre, I am ${parent.firstName} ${parent.lastName} asking about ${reg.childFirstName} ${reg.childLastName} (Ref: ${reg.id}).`;
      return `
        <div class="child-card">
          <div class="child-card-top">
            <div>
              <h3 class="child-name">${esc(reg.childFirstName)} ${esc(reg.childLastName)}</h3>
              <span class="mono text-muted">${esc(reg.id)} · Registered ${formatDateShort(reg.createdAt)}</span>
            </div>
            <span class="badge ${statusClass}" style="font-size:13px; padding:6px 12px;">${esc(reg.status)}</span>
          </div>

          <div class="detail-kv-grid">
            <div class="kv-item"><span class="kv-label">Date of Birth &amp; Age</span><span class="kv-val">${formatDateShort(reg.dob)} (${esc(calcAgeText(reg.dob))})</span></div>
            <div class="kv-item"><span class="kv-label">Allergies</span><span class="kv-val">${esc(reg.allergies)}</span></div>
            <div class="kv-item"><span class="kv-label">Medical Conditions</span><span class="kv-val">${esc(reg.medicalConditions || 'None')}</span></div>
            <div class="kv-item"><span class="kv-label">Emergency Number</span><span class="kv-val">${esc(reg.emergencyNumber)}</span></div>
            <div class="kv-item"><span class="kv-label">Payment Plan</span><span class="kv-val">${esc(reg.paymentDate)} of month · ${esc(reg.paymentMethod)}</span></div>
            <div class="kv-item"><span class="kv-label">Total Due</span><span class="kv-val">${formatMoney(total)} (Admin ${formatMoney(reg.fees.adminFee)} + Monthly ${formatMoney(reg.fees.monthlyFee)})</span></div>
          </div>

          ${(reg.fees.aftercareFee > 0 || reg.fees.transportFee > 0 || reg.fees.stationeryFee > 0) ? `
            <div class="mb-2" style="font-size:13px; background:#fffbeb; border:1.5px solid #fde68a; padding:8px 12px; border-radius:10px;">
              <strong>Extra Fees Added by Admin:</strong>
              Aftercare ${formatMoney(reg.fees.aftercareFee)} · Transport ${formatMoney(reg.fees.transportFee)} · Stationery ${formatMoney(reg.fees.stationeryFee)}
            </div>` : ''}

          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <span class="badge ${reg.adminFeePaid ? 'badge-green' : 'badge-red'}">${reg.adminFeePaid ? '✓' : '✗'} Admin Fee (${formatMoney(reg.fees.adminFee)}): ${reg.adminFeePaid ? 'Paid' : 'Unpaid'}</span>
            <span class="badge ${reg.monthlyFeePaid ? 'badge-green' : 'badge-red'}">${reg.monthlyFeePaid ? '✓' : '✗'} Monthly (${formatMoney(reg.fees.monthlyFee)}): ${reg.monthlyFeePaid ? 'Paid' : 'Unpaid'}</span>
            <span class="badge ${reg.childDoc ? 'badge-blue' : 'badge-gray'}">${reg.childDoc ? '✓ Birth Cert / Clinic Card Uploaded' : 'No Birth Cert Uploaded'}</span>
          </div>

          ${reg.adminNote ? `<div class="pay-info-box mb-2"><strong>Message from Badirile Admin:</strong> ${esc(reg.adminNote)}</div>` : ''}

          <div class="doc-status-row">
            <a class="btn btn-whatsapp btn-sm" href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waMsg)}" target="_blank" rel="noopener noreferrer">💬 WhatsApp Centre</a>
            <label class="btn btn-outline btn-sm" style="cursor:pointer;">
              ${reg.childDoc ? '↻ Update Birth Cert / Clinic Card' : '📤 Upload Birth Cert / Clinic Card'}
              <input type="file" data-child-late-doc="${esc(reg.id)}" accept="image/*,.pdf" class="hidden" />
            </label>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-child-late-doc]').forEach((inp) => {
      inp.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reg = state.registrations.find((r) => r.id === inp.dataset.childLateDoc && r.parentId === parent.id);
        if (!reg) return;
        try {
          reg.childDoc = await readFileAsCompressedDataUrl(file);
          saveState();
          showToast('Child document uploaded!', 'green');
          renderParentDashboard();
        } catch (err) {
          showToast(err.message, 'red');
        }
      });
    });
  }

  /* ---------- Admin Login & Dashboard ---------- */
  function handleAdminLogin(e) {
    e.preventDefault();
    const user = $('al-user').value.trim().toLowerCase();
    const pass = $('al-pass').value;
    const errEl = $('al-error');
    const validUser = user === state.settings.adminUser.toLowerCase() || user === 'admin';
    if (!validUser || hashPassword(pass, state.settings.adminSalt) !== state.settings.adminHash) {
      errEl.textContent = 'Invalid admin username or password.';
      errEl.style.display = 'block';
      return;
    }
    errEl.style.display = 'none';
    session = { role: 'admin', parentId: null };
    showToast('Logged in as Badirile Admin', 'green');
    showView('admin-dashboard');
  }

  function getFilteredRegistrations() {
    const query = ($('admin-search')?.value || '').trim().toLowerCase();
    const dateFilter = $('admin-date-filter')?.value || 'all';
    return state.registrations.filter((reg) => {
      const parent = state.parents.find((p) => p.id === reg.parentId);
      if (!parent) return false;
      if (dateFilter !== 'all' && reg.paymentDate !== dateFilter) return false;
      if (adminFilter === 'pending' && reg.status !== 'Pending') return false;
      if (adminFilter === 'approved' && reg.status !== 'Approved') return false;
      if (adminFilter === 'rejected' && reg.status !== 'Rejected') return false;
      if (adminFilter === 'missing-id' && parent.idDoc) return false;
      if (adminFilter === 'admin-unpaid' && reg.adminFeePaid) return false;
      if (adminFilter === 'monthly-unpaid' && reg.monthlyFeePaid) return false;

      if (query) {
        const hay = [
          reg.id, reg.childFirstName, reg.childLastName, reg.childIdNumber,
          parent.firstName, parent.lastName, parent.phone, parent.idNumber,
          reg.allergies, reg.paymentMethod
        ].join(' ').toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }

  function renderAdminDashboard() {
    if (session.role !== 'admin') { showView('admin-login'); return; }

    const all = state.registrations;
    const totalKids = all.length;
    const pendingCount = all.filter((r) => r.status === 'Pending').length;
    const approvedCount = all.filter((r) => r.status === 'Approved').length;
    const missingIdCount = all.filter((r) => {
      const p = state.parents.find((x) => x.id === r.parentId);
      return !p || !p.idDoc;
    }).length;
    const adminPaidCount = all.filter((r) => r.adminFeePaid).length;
    const monthlyPaidCount = all.filter((r) => r.monthlyFeePaid).length;
    const collectedTotal = all.reduce((sum, r) =>
      sum + (r.adminFeePaid ? Number(r.fees.adminFee) : 0) + (r.monthlyFeePaid ? Number(r.fees.monthlyFee) : 0), 0);
    const expectedMonthly = all.filter((r) => r.status !== 'Rejected').reduce((sum, r) =>
      sum + Number(r.fees.monthlyFee) + Number(r.fees.aftercareFee) + Number(r.fees.transportFee) + Number(r.fees.stationeryFee), 0);

    $('admin-kpis').innerHTML = `
      <div class="kpi-card kpi-blue">
        <span class="kpi-label">Registered Children</span>
        <div class="kpi-value">${totalKids}</div>
        <div class="kpi-sub">${approvedCount} approved · ${pendingCount} pending</div>
      </div>
      <div class="kpi-card kpi-red">
        <span class="kpi-label">Missing ID Copies</span>
        <div class="kpi-value">${missingIdCount}</div>
        <div class="kpi-sub">${totalKids - missingIdCount} uploaded</div>
      </div>
      <div class="kpi-card kpi-amber">
        <span class="kpi-label">R100 Admin Fee Paid</span>
        <div class="kpi-value">${adminPaidCount}/${totalKids}</div>
        <div class="kpi-sub">${totalKids - adminPaidCount} still unpaid</div>
      </div>
      <div class="kpi-card kpi-green">
        <span class="kpi-label">R300 Monthly Paid</span>
        <div class="kpi-value">${monthlyPaidCount}/${totalKids}</div>
        <div class="kpi-sub">Collected: ${formatMoney(collectedTotal)} · Est/mo: ${formatMoney(expectedMonthly)}</div>
      </div>
    `;

    const rows = getFilteredRegistrations();
    const tbody = $('admin-table-body');
    const cards = $('admin-mobile-cards');
    const emptyEl = $('admin-empty');

    if (rows.length === 0) {
      tbody.innerHTML = '';
      cards.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    tbody.innerHTML = rows.map((reg) => {
      const parent = state.parents.find((p) => p.id === reg.parentId) || {};
      const statusBadge = reg.status === 'Approved' ? 'badge-green' : reg.status === 'Rejected' ? 'badge-red' : 'badge-amber';
      const hasAllergy = reg.allergies && reg.allergies.toLowerCase() !== 'none';
      const waMsg = `Hello ${parent.firstName}, this is Badirile ECD Centre regarding ${reg.childFirstName} ${reg.childLastName} (Ref: ${reg.id}).`;
      return `
        <tr>
          <td>
            <strong>${esc(reg.childFirstName)} ${esc(reg.childLastName)}</strong>
            <div class="text-muted">${esc(calcAgeText(reg.dob))} · <span class="mono">${esc(reg.id)}</span></div>
            ${hasAllergy ? `<span class="badge badge-orange mt-1">⚠ Allergy: ${esc(reg.allergies)}</span>` : ''}
            <div style="font-size:12.5px; margin-top:3px;">Parent: <strong>${esc(parent.firstName)} ${esc(parent.lastName)}</strong></div>
          </td>
          <td>
            <div class="mono" style="font-weight:700; font-size:12.5px;">${esc(parent.idNumber)}</div>
            <div>${esc(parent.phone)}</div>
            <div class="text-muted">NOK: ${esc(parent.nokFirstName)} (${esc(parent.nokRelationship)})</div>
          </td>
          <td>
            <div style="display:flex; flex-direction:column; gap:5px; align-items:flex-start;">
              <span class="badge ${parent.idDoc ? 'badge-green' : 'badge-red'}">${parent.idDoc ? '✓ ID Copy' : '✗ No ID Copy'}</span>
              <span class="badge ${reg.childDoc ? 'badge-blue' : 'badge-gray'}">${reg.childDoc ? '✓ Birth/Clinic' : '— No Cert'}</span>
            </div>
          </td>
          <td>
            <div style="display:flex; flex-direction:column; gap:5px; align-items:flex-start;">
              <button type="button" class="toggle-fee-btn ${reg.adminFeePaid ? 'paid' : 'unpaid'}" data-toggle-admin-fee="${esc(reg.id)}" title="Click to toggle paid status">
                ${reg.adminFeePaid ? '✓' : '✗'} ${formatMoney(reg.fees.adminFee)} Admin
              </button>
              <button type="button" class="toggle-fee-btn ${reg.monthlyFeePaid ? 'paid' : 'unpaid'}" data-toggle-monthly-fee="${esc(reg.id)}" title="Click to toggle paid status">
                ${reg.monthlyFeePaid ? '✓' : '✗'} ${formatMoney(reg.fees.monthlyFee)} Month
              </button>
              <span class="text-muted">Pay: <strong>${esc(reg.paymentDate)}</strong> · ${esc(reg.paymentMethod)}</span>
            </div>
          </td>
          <td><span class="badge ${statusBadge}">${esc(reg.status)}</span></td>
          <td>
            <div style="display:flex; flex-direction:column; gap:5px; min-width:110px;">
              <button type="button" class="btn btn-blue btn-sm" data-open-detail="${esc(reg.id)}">View / Edit</button>
              <div style="display:flex; gap:4px;">
                <button type="button" class="btn btn-green btn-sm" style="flex:1; padding:6px;" data-quick-status="Approved" data-reg-id="${esc(reg.id)}" title="Approve">✓</button>
                <button type="button" class="btn btn-red btn-sm" style="flex:1; padding:6px;" data-quick-status="Rejected" data-reg-id="${esc(reg.id)}" title="Reject">✗</button>
                <a class="btn btn-whatsapp btn-sm" style="flex:1; padding:6px;" href="https://wa.me/${toWaPhone(parent.phone)}?text=${encodeURIComponent(waMsg)}" target="_blank" rel="noopener noreferrer" title="WhatsApp Parent">💬</a>
              </div>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    cards.innerHTML = rows.map((reg) => {
      const parent = state.parents.find((p) => p.id === reg.parentId) || {};
      const statusBadge = reg.status === 'Approved' ? 'badge-green' : reg.status === 'Rejected' ? 'badge-red' : 'badge-amber';
      const hasAllergy = reg.allergies && reg.allergies.toLowerCase() !== 'none';
      const waMsg = `Hello ${parent.firstName}, this is Badirile ECD Centre regarding ${reg.childFirstName} ${reg.childLastName} (Ref: ${reg.id}).`;
      return `
        <div class="admin-card">
          <div class="admin-card-head">
            <div>
              <h3 style="margin:0; font-family:var(--font-display); font-size:18px;">${esc(reg.childFirstName)} ${esc(reg.childLastName)}</h3>
              <div class="text-muted">${esc(calcAgeText(reg.dob))} · <span class="mono">${esc(reg.id)}</span></div>
            </div>
            <span class="badge ${statusBadge}">${esc(reg.status)}</span>
          </div>
          ${hasAllergy ? `<div class="mb-1"><span class="badge badge-orange">⚠ Allergy: ${esc(reg.allergies)}</span></div>` : ''}
          <div style="font-size:13.5px; margin-bottom:8px;">
            <div><strong>Parent:</strong> ${esc(parent.firstName)} ${esc(parent.lastName)} · ${esc(parent.phone)}</div>
            <div><strong>ID:</strong> <span class="mono">${esc(parent.idNumber)}</span></div>
            <div><strong>Pay Date:</strong> ${esc(reg.paymentDate)} of month · ${esc(reg.paymentMethod)}</div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            <span class="badge ${parent.idDoc ? 'badge-green' : 'badge-red'}">${parent.idDoc ? '✓ ID Copy' : '✗ Missing ID'}</span>
            <button type="button" class="toggle-fee-btn ${reg.adminFeePaid ? 'paid' : 'unpaid'}" data-toggle-admin-fee="${esc(reg.id)}">
              ${reg.adminFeePaid ? '✓' : '✗'} ${formatMoney(reg.fees.adminFee)} Admin
            </button>
            <button type="button" class="toggle-fee-btn ${reg.monthlyFeePaid ? 'paid' : 'unpaid'}" data-toggle-monthly-fee="${esc(reg.id)}">
              ${reg.monthlyFeePaid ? '✓' : '✗'} ${formatMoney(reg.fees.monthlyFee)} Month
            </button>
          </div>
          <div class="admin-card-actions">
            <button type="button" class="btn btn-blue btn-sm" style="flex:1;" data-open-detail="${esc(reg.id)}">View / Edit</button>
            <button type="button" class="btn btn-green btn-sm" data-quick-status="Approved" data-reg-id="${esc(reg.id)}">Approve</button>
            <button type="button" class="btn btn-red btn-sm" data-quick-status="Rejected" data-reg-id="${esc(reg.id)}">Reject</button>
            <a class="btn btn-whatsapp btn-sm" href="https://wa.me/${toWaPhone(parent.phone)}?text=${encodeURIComponent(waMsg)}" target="_blank" rel="noopener noreferrer">💬</a>
          </div>
        </div>
      `;
    }).join('');

    // Wire actions inside both table and cards
    document.querySelectorAll('[data-toggle-admin-fee]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const reg = state.registrations.find((r) => r.id === btn.dataset.toggleAdminFee);
        if (!reg) return;
        reg.adminFeePaid = !reg.adminFeePaid;
        reg.adminFeePaidAt = reg.adminFeePaid ? new Date().toISOString().slice(0, 10) : null;
        saveState();
        showToast(`${reg.childFirstName}: Admin Fee marked ${reg.adminFeePaid ? 'PAID' : 'UNPAID'}`, reg.adminFeePaid ? 'green' : 'info');
        renderAdminDashboard();
      });
    });

    document.querySelectorAll('[data-toggle-monthly-fee]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const reg = state.registrations.find((r) => r.id === btn.dataset.toggleMonthlyFee);
        if (!reg) return;
        reg.monthlyFeePaid = !reg.monthlyFeePaid;
        reg.monthlyFeePaidAt = reg.monthlyFeePaid ? new Date().toISOString().slice(0, 10) : null;
        saveState();
        showToast(`${reg.childFirstName}: Monthly Fee marked ${reg.monthlyFeePaid ? 'PAID' : 'UNPAID'}`, reg.monthlyFeePaid ? 'green' : 'info');
        renderAdminDashboard();
      });
    });

    document.querySelectorAll('[data-quick-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const reg = state.registrations.find((r) => r.id === btn.dataset.regId);
        if (!reg) return;
        reg.status = btn.dataset.quickStatus;
        saveState();
        showToast(`${reg.childFirstName}'s registration marked ${reg.status}`, reg.status === 'Approved' ? 'green' : 'red');
        renderAdminDashboard();
      });
    });

    document.querySelectorAll('[data-open-detail]').forEach((btn) => {
      btn.addEventListener('click', () => openAdminDetailModal(btn.dataset.openDetail));
    });
  }

  function openAdminDetailModal(regId) {
    const reg = state.registrations.find((r) => r.id === regId);
    if (!reg) return;
    const parent = state.parents.find((p) => p.id === reg.parentId);
    if (!parent) return;
    activeDetailRegId = regId;

    $('modal-detail-title').textContent = `${reg.childFirstName} ${reg.childLastName} (${reg.id})`;
    const waMsg = `Hello ${parent.firstName}, this is Badirile ECD Centre regarding ${reg.childFirstName} ${reg.childLastName} (${reg.id}). Status: ${reg.status}.`;

    $('modal-detail-body').innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
        <span class="badge ${reg.status === 'Approved' ? 'badge-green' : reg.status === 'Rejected' ? 'badge-red' : 'badge-amber'}" style="font-size:13px; padding:6px 12px;">Status: ${esc(reg.status)}</span>
        <a class="btn btn-whatsapp btn-sm" href="https://wa.me/${toWaPhone(parent.phone)}?text=${encodeURIComponent(waMsg)}" target="_blank" rel="noopener noreferrer">💬 WhatsApp Parent (${esc(parent.phone)})</a>
      </div>

      <div class="form-section-title green" style="margin-top:0;">🧒 Child Information</div>
      <div class="detail-kv-grid">
        <div class="kv-item"><span class="kv-label">Child Name</span><span class="kv-val">${esc(reg.childFirstName)} ${esc(reg.childLastName)}</span></div>
        <div class="kv-item"><span class="kv-label">Child ID Number</span><span class="kv-val mono">${esc(reg.childIdNumber || 'Not provided')}</span></div>
        <div class="kv-item"><span class="kv-label">Date of Birth / Age</span><span class="kv-val">${formatDateShort(reg.dob)} (${esc(calcAgeText(reg.dob))})</span></div>
        <div class="kv-item"><span class="kv-label">Allergies</span><span class="kv-val" style="color:${reg.allergies.toLowerCase() !== 'none' ? '#c83e0d' : 'inherit'}">${esc(reg.allergies)}</span></div>
        <div class="kv-item"><span class="kv-label">Medical Conditions</span><span class="kv-val">${esc(reg.medicalConditions || 'None')}</span></div>
        <div class="kv-item"><span class="kv-label">Emergency Number</span><span class="kv-val">${esc(reg.emergencyNumber)}</span></div>
      </div>

      <div class="form-section-title">👤 Parent &amp; Next of Kin (Admin Only)</div>
      <div class="detail-kv-grid">
        <div class="kv-item"><span class="kv-label">Parent Name</span><span class="kv-val">${esc(parent.firstName)} ${esc(parent.lastName)}</span></div>
        <div class="kv-item"><span class="kv-label">Parent ID Number</span><span class="kv-val mono">${esc(parent.idNumber)}</span></div>
        <div class="kv-item"><span class="kv-label">Phone Number</span><span class="kv-val">${esc(parent.phone)}</span></div>
        <div class="kv-item"><span class="kv-label">Next of Kin</span><span class="kv-val">${esc(parent.nokFirstName)} ${esc(parent.nokLastName)} (${esc(parent.nokRelationship)}) · ${esc(parent.nokPhone)}</span></div>
        <div class="kv-item" style="grid-column:1 / -1;"><span class="kv-label">Home Address</span><span class="kv-val">${esc(parent.address)}</span></div>
      </div>

      <div class="form-section-title orange">📄 Documents</div>
      <div style="display:flex; flex-wrap:wrap; gap:8px;">
        <button type="button" class="btn btn-sm ${parent.idDoc ? 'btn-blue' : 'btn-outline'}" id="md-view-id" ${parent.idDoc ? '' : 'disabled'}>
          ${parent.idDoc ? '👁 View Certified ID Copy' : '✗ ID Copy Not Uploaded'}
        </button>
        <button type="button" class="btn btn-sm ${reg.childDoc ? 'btn-blue' : 'btn-outline'}" id="md-view-cert" ${reg.childDoc ? '' : 'disabled'}>
          ${reg.childDoc ? '👁 View Birth Cert / Clinic Card' : '— No Birth Cert Uploaded'}
        </button>
      </div>

      <div class="form-section-title green">💰 Fees &amp; Payment Status (Editable by Admin)</div>
      <div style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
        <label class="popia-consent-label" style="flex:1; min-width:190px; background:${reg.adminFeePaid ? 'var(--green-soft)' : '#fff'};">
          <input type="checkbox" id="md-admin-paid" ${reg.adminFeePaid ? 'checked' : ''} />
          <span>Admin Fee Paid</span>
        </label>
        <label class="popia-consent-label" style="flex:1; min-width:190px; background:${reg.monthlyFeePaid ? 'var(--green-soft)' : '#fff'};">
          <input type="checkbox" id="md-monthly-paid" ${reg.monthlyFeePaid ? 'checked' : ''} />
          <span>Monthly Fee Paid</span>
        </label>
      </div>
      <div class="form-grid cols-2">
        <div class="field"><label for="md-fee-admin">Admin Fee (R)</label><input class="input" id="md-fee-admin" type="number" min="0" value="${Number(reg.fees.adminFee)}" /></div>
        <div class="field"><label for="md-fee-monthly">Monthly Fee (R)</label><input class="input" id="md-fee-monthly" type="number" min="0" value="${Number(reg.fees.monthlyFee)}" /></div>
        <div class="field"><label for="md-fee-aftercare">Aftercare Fee (R)</label><input class="input" id="md-fee-aftercare" type="number" min="0" value="${Number(reg.fees.aftercareFee)}" /></div>
        <div class="field"><label for="md-fee-transport">Transport Fee (R)</label><input class="input" id="md-fee-transport" type="number" min="0" value="${Number(reg.fees.transportFee)}" /></div>
        <div class="field"><label for="md-fee-stationery">Stationery Fee (R)</label><input class="input" id="md-fee-stationery" type="number" min="0" value="${Number(reg.fees.stationeryFee)}" /></div>
        <div class="field">
          <label for="md-pay-date">Payment Date</label>
          <select class="select" id="md-pay-date">
            ${['1st', '7th', '15th', '25th'].map((d) => `<option value="${d}" ${reg.paymentDate === d ? 'selected' : ''}>${d} of the month</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="md-pay-method">Payment Method</label>
          <select class="select" id="md-pay-method">
            ${['Cash', 'EFT', 'Capitec Pay'].map((m) => `<option value="${m}" ${reg.paymentMethod === m ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Total Due</label>
          <div class="age-badge" id="md-live-total" style="margin:0;">${formatMoney(regTotalDue(reg.fees))}</div>
        </div>
      </div>

      <div class="field mt-2">
        <label for="md-admin-note">Admin Note / Message to Parent</label>
        <textarea class="textarea" id="md-admin-note" placeholder="Optional note visible to the parent on their portal...">${esc(reg.adminNote)}</textarea>
      </div>
    `;

    $('modal-detail-foot').innerHTML = `
      <button type="button" class="btn btn-outline btn-sm" id="md-delete" style="color:var(--red); margin-right:auto;">Delete</button>
      <button type="button" class="btn btn-red btn-sm" id="md-reject">Reject</button>
      <button type="button" class="btn btn-green btn-sm" id="md-approve">Approve</button>
      <button type="button" class="btn btn-blue btn-sm" id="md-save">Save Changes</button>
    `;

    // Live total recalculation inside modal
    const recalc = () => {
      const t = ['md-fee-admin', 'md-fee-monthly', 'md-fee-aftercare', 'md-fee-transport', 'md-fee-stationery']
        .reduce((s, id) => s + (Number($(id).value) || 0), 0);
      $('md-live-total').textContent = formatMoney(t);
    };
    ['md-fee-admin', 'md-fee-monthly', 'md-fee-aftercare', 'md-fee-transport', 'md-fee-stationery']
      .forEach((id) => $(id).addEventListener('input', recalc));

    $('md-view-id')?.addEventListener('click', () => openDocPreview(`${parent.firstName} ${parent.lastName} — Certified ID`, parent.idDoc));
    $('md-view-cert')?.addEventListener('click', () => openDocPreview(`${reg.childFirstName} — Birth Cert / Clinic Card`, reg.childDoc));

    const saveEdits = (newStatus = null) => {
      reg.adminFeePaid = $('md-admin-paid').checked;
      reg.monthlyFeePaid = $('md-monthly-paid').checked;
      if (reg.adminFeePaid && !reg.adminFeePaidAt) reg.adminFeePaidAt = new Date().toISOString().slice(0, 10);
      if (reg.monthlyFeePaid && !reg.monthlyFeePaidAt) reg.monthlyFeePaidAt = new Date().toISOString().slice(0, 10);
      reg.fees = {
        adminFee: Math.max(0, Number($('md-fee-admin').value) || 0),
        monthlyFee: Math.max(0, Number($('md-fee-monthly').value) || 0),
        aftercareFee: Math.max(0, Number($('md-fee-aftercare').value) || 0),
        transportFee: Math.max(0, Number($('md-fee-transport').value) || 0),
        stationeryFee: Math.max(0, Number($('md-fee-stationery').value) || 0)
      };
      reg.paymentDate = $('md-pay-date').value;
      reg.paymentMethod = $('md-pay-method').value;
      reg.adminNote = $('md-admin-note').value.trim();
      if (newStatus) reg.status = newStatus;
      saveState();
      closeModal('modal-detail');
      showToast(newStatus ? `Saved & marked ${newStatus}!` : 'Changes saved!', 'green');
      renderAdminDashboard();
    };

    $('md-save').addEventListener('click', () => saveEdits(null));
    $('md-approve').addEventListener('click', () => saveEdits('Approved'));
    $('md-reject').addEventListener('click', () => saveEdits('Rejected'));
    $('md-delete').addEventListener('click', () => {
      askConfirm(
        'Delete Registration',
        `Are you sure you want to permanently remove ${reg.childFirstName} ${reg.childLastName} (${reg.id})?`,
        () => {
          state.registrations = state.registrations.filter((r) => r.id !== reg.id);
          saveState();
          closeModal('modal-detail');
          showToast('Registration deleted.', 'info');
          renderAdminDashboard();
        },
        'Yes, Delete'
      );
    });

    openModal('modal-detail');
  }

  /* ---------- DSD Exports: Excel (.xls), CSV (.csv), Real Binary PDF (.pdf), Print ---------- */
  function buildExportRows() {
    return state.registrations.map((reg, idx) => {
      const p = state.parents.find((x) => x.id === reg.parentId) || {};
      return {
        num: idx + 1,
        ref: reg.id,
        childName: `${reg.childFirstName} ${reg.childLastName}`,
        childId: reg.childIdNumber || 'N/A',
        dob: reg.dob,
        age: calcAgeText(reg.dob),
        allergies: reg.allergies,
        medical: reg.medicalConditions || 'None',
        emergency: reg.emergencyNumber,
        parentName: `${p.firstName || ''} ${p.lastName || ''}`.trim(),
        parentId: p.idNumber || '',
        parentPhone: p.phone || '',
        address: p.address || '',
        nok: `${p.nokFirstName || ''} ${p.nokLastName || ''} (${p.nokRelationship || ''}) - ${p.nokPhone || ''}`,
        idUploaded: p.idDoc ? 'YES' : 'NO',
        certUploaded: reg.childDoc ? 'YES' : 'NO',
        payDate: reg.paymentDate,
        payMethod: reg.paymentMethod,
        adminFee: Number(reg.fees.adminFee) || 0,
        adminPaid: reg.adminFeePaid ? 'PAID' : 'UNPAID',
        monthlyFee: Number(reg.fees.monthlyFee) || 0,
        monthlyPaid: reg.monthlyFeePaid ? 'PAID' : 'UNPAID',
        aftercare: Number(reg.fees.aftercareFee) || 0,
        transport: Number(reg.fees.transportFee) || 0,
        stationery: Number(reg.fees.stationeryFee) || 0,
        totalDue: regTotalDue(reg.fees),
        status: reg.status,
        registered: formatDateShort(reg.createdAt)
      };
    });
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 300);
  }

  function exportExcelXls() {
    const rows = buildExportRows();
    const today = new Date().toISOString().slice(0, 10);
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" />
        <style>
          table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 11px; }
          th { background: #1288E0; color: #FFFFFF; font-weight: bold; padding: 6px; border: 1px solid #333; }
          td { padding: 5px; border: 1px solid #999; mso-number-format:"\\@"; }
          .title { font-size: 16px; font-weight: bold; background: #FCC802; padding: 8px; }
          .paid { background: #DCFCE7; color: #15803D; font-weight: bold; }
          .unpaid { background: #FEE2E2; color: #B91C1C; font-weight: bold; }
        </style>
      </head>
      <body>
        <table>
          <tr><td colspan="22" class="title">Badirile Early Childhood Development Centre — Brandvlei Badirile Location, Randfontein, 1759 | DSD Register</td></tr>
          <tr><td colspan="22">Exported: ${today} | WhatsApp: ${WA_DISPLAY} | Total Children: ${rows.length} | POPIA Confidential — Authorised Personnel Only</td></tr>
          <tr>
            <th>#</th><th>Ref</th><th>Child Name</th><th>Child ID</th><th>DOB</th><th>Age</th>
            <th>Allergies</th><th>Medical</th><th>Emergency No</th>
            <th>Parent Name</th><th>Parent ID No</th><th>Parent Phone</th><th>Address</th><th>Next of Kin</th>
            <th>ID Copy Uploaded</th><th>Birth Cert</th><th>Pay Date</th><th>Method</th>
            <th>Admin Fee (R)</th><th>Admin Status</th><th>Monthly Fee (R)</th><th>Monthly Status</th>
            <th>Aftercare (R)</th><th>Transport (R)</th><th>Stationery (R)</th><th>Total Due (R)</th><th>Status</th><th>Date Reg</th>
          </tr>
          ${rows.map((r) => `
            <tr>
              <td>${r.num}</td><td>${esc(r.ref)}</td><td>${esc(r.childName)}</td><td>${esc(r.childId)}</td>
              <td>${esc(r.dob)}</td><td>${esc(r.age)}</td><td>${esc(r.allergies)}</td><td>${esc(r.medical)}</td><td>${esc(r.emergency)}</td>
              <td>${esc(r.parentName)}</td><td>${esc(r.parentId)}</td><td>${esc(r.parentPhone)}</td><td>${esc(r.address)}</td><td>${esc(r.nok)}</td>
              <td class="${r.idUploaded === 'YES' ? 'paid' : 'unpaid'}">${r.idUploaded}</td><td>${r.certUploaded}</td>
              <td>${esc(r.payDate)}</td><td>${esc(r.payMethod)}</td>
              <td>R${r.adminFee}</td><td class="${r.adminPaid === 'PAID' ? 'paid' : 'unpaid'}">${r.adminPaid}</td>
              <td>R${r.monthlyFee}</td><td class="${r.monthlyPaid === 'PAID' ? 'paid' : 'unpaid'}">${r.monthlyPaid}</td>
              <td>R${r.aftercare}</td><td>R${r.transport}</td><td>R${r.stationery}</td><td>R${r.totalDue}</td>
              <td>${esc(r.status)}</td><td>${esc(r.registered)}</td>
            </tr>
          `).join('')}
        </table>
      </body></html>
    `;
    const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    triggerDownload(blob, `Badirile_ECD_DSD_Register_${today}.xls`);
    showToast('Excel (.xls) DSD Register downloaded!', 'green');
  }

  function exportCsv() {
    const rows = buildExportRows();
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      'No', 'Ref', 'Child Name', 'Child ID', 'DOB', 'Age', 'Allergies', 'Medical', 'Emergency No',
      'Parent Name', 'Parent ID Number', 'Parent Phone', 'Address', 'Next of Kin',
      'ID Copy Uploaded', 'Birth Cert Uploaded', 'Pay Date', 'Pay Method',
      'Admin Fee', 'Admin Status', 'Monthly Fee', 'Monthly Status',
      'Aftercare', 'Transport', 'Stationery', 'Total Due', 'Application Status', 'Date Registered'
    ];
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csvLines = [
      headers.map(q).join(','),
      ...rows.map((r) => [
        r.num, r.ref, r.childName, r.childId, r.dob, r.age, r.allergies, r.medical, r.emergency,
        r.parentName, "'" + r.parentId, r.parentPhone, r.address, r.nok,
        r.idUploaded, r.certUploaded, r.payDate, r.payMethod,
        'R' + r.adminFee, r.adminPaid, 'R' + r.monthlyFee, r.monthlyPaid,
        'R' + r.aftercare, 'R' + r.transport, 'R' + r.stationery, 'R' + r.totalDue,
        r.status, r.registered
      ].map(q).join(','))
    ];
    const blob = new Blob(['\ufeff', csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    triggerDownload(blob, `Badirile_ECD_DSD_Register_${today}.csv`);
    showToast('CSV DSD Register downloaded!', 'green');
  }

  /* Pure-JS binary PDF 1.4 generator (A4 Landscape, multi-page, zero CDNs) */
  function pdfEsc(str) {
    return String(str ?? '')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .slice(0, 120);
  }

  function exportRealPdf() {
    const rows = buildExportRows();
    const today = new Date().toISOString().slice(0, 10);
    const pageW = 842; // A4 landscape points
    const pageH = 595;
    const margin = 24;
    const rowsPerPage = 16;
    const totalPages = Math.max(1, Math.ceil(rows.length / rowsPerPage));

    const cols = [
      { label: '#', w: 20 },
      { label: 'Ref', w: 66 },
      { label: 'Child Name', w: 92 },
      { label: 'Age', w: 50 },
      { label: 'Allergies', w: 58 },
      { label: 'Parent Name', w: 86 },
      { label: 'Parent ID', w: 78 },
      { label: 'Phone', w: 68 },
      { label: 'ID Doc', w: 38 },
      { label: 'Pay', w: 34 },
      { label: 'Method', w: 52 },
      { label: 'R100', w: 38 },
      { label: 'R300', w: 38 },
      { label: 'Total', w: 36 },
      { label: 'Status', w: 40 }
    ];

    const pageStreams = [];

    for (let pIdx = 0; pIdx < totalPages; pIdx++) {
      const slice = rows.slice(pIdx * rowsPerPage, (pIdx + 1) * rowsPerPage);
      let s = '';
      // Bright yellow top header banner
      s += '0.99 0.78 0.01 rg\n';
      s += `${margin} ${pageH - 64} ${pageW - margin * 2} 42 re f\n`;
      // Title text
      s += '0.09 0.13 0.2 rg\n';
      s += `BT /F2 14 Tf ${margin + 10} ${pageH - 42} Td (${pdfEsc('Badirile Early Childhood Development Centre - DSD Register')}) Tj ET\n`;
      s += `BT /F1 8.5 Tf ${margin + 10} ${pageH - 56} Td (${pdfEsc(`Brandvlei Badirile Location, Randfontein, 1759  |  WhatsApp: ${WA_DISPLAY}  |  Exported: ${today}  |  Total: ${rows.length}`)}) Tj ET\n`;

      // Table Header
      let y = pageH - 86;
      s += '0.07 0.53 0.88 rg\n';
      s += `${margin} ${y - 4} ${pageW - margin * 2} 18 re f\n`;
      let x = margin + 3;
      s += '1 1 1 rg\n';
      cols.forEach((c) => {
        s += `BT /F2 7.2 Tf ${x} ${y + 2} Td (${pdfEsc(c.label)}) Tj ET\n`;
        x += c.w;
      });
      y -= 22;

      slice.forEach((r, i) => {
        if (i % 2 === 1) {
          s += '0.96 0.97 0.99 rg\n';
          s += `${margin} ${y - 5} ${pageW - margin * 2} 22 re f\n`;
        }
        s += '0.82 0.86 0.90 RG 0.4 w\n';
        s += `${margin} ${y - 5} m ${pageW - margin} ${y - 5} l S\n`;

        const vals = [
          String(r.num), r.ref, r.childName, r.age.replace(' years', 'y').replace(' year', 'y').replace(' months', 'm').replace(' month', 'm'),
          r.allergies, r.parentName, r.parentId, r.parentPhone,
          r.idUploaded, r.payDate, r.payMethod,
          r.adminPaid, r.monthlyPaid, 'R' + r.totalDue, r.status
        ];
        s += '0.1 0.14 0.22 rg\n';
        let cx = margin + 3;
        cols.forEach((c, ci) => {
          const maxChars = Math.max(3, Math.floor(c.w / 4.2));
          const txt = String(vals[ci] || '').slice(0, maxChars);
          s += `BT /F1 6.8 Tf ${cx} ${y + 3} Td (${pdfEsc(txt)}) Tj ET\n`;
          cx += c.w;
        });
        y -= 22;
      });

      // Footer with POPIA notice
      s += '0.35 0.4 0.48 rg\n';
      s += `BT /F1 7.2 Tf ${margin} 20 Td (${pdfEsc('POPIA Confidential: For crèche registration & Department of Social Development compliance at Badirile ECD Centre only.')}) Tj ET\n`;
      s += `BT /F2 7.2 Tf ${pageW - margin - 52} 20 Td (${pdfEsc(`Page ${pIdx + 1} of ${totalPages}`)}) Tj ET\n`;
      pageStreams.push(s);
    }

    // Assemble PDF objects
    const objects = [];
    const addObj = (body) => { objects.push(body); return objects.length; };
    const catalogId = addObj(''); // placeholder 1
    const pagesId = addObj('');   // placeholder 2
    const f1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const f2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
    const pageIds = [];

    pageStreams.forEach((stream) => {
      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] `
        + `/Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    });

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => id + ' 0 R').join(' ')}] /Count ${pageIds.length} >>`;

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((obj, i) => {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    });
    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

    const blob = new Blob([pdf], { type: 'application/pdf' });
    triggerDownload(blob, `Badirile_ECD_DSD_Report_${today}.pdf`);
    showToast('DSD PDF Report downloaded!', 'green');
  }

  function printDsdRegister() {
    const rows = buildExportRows();
    const today = new Date().toLocaleDateString('en-ZA', { day: '2-digit', month: 'long', year: 'numeric' });
    $('print-report-area').innerHTML = `
      <div style="border-bottom:4px solid #1288E0; padding-bottom:8px; margin-bottom:10px;">
        <h2 style="margin:0;">Badirile Early Childhood Development Centre</h2>
        <p style="margin:2px 0;">Brandvlei Badirile Location, Randfontein, 1759 | <strong>Department of Social Development — Learner Registration Register</strong> | Date: ${esc(today)} | WhatsApp: ${WA_DISPLAY}</p>
        <p style="margin:2px 0; font-size:10px;">POPIA Confidential: Your information will only be used for crèche registration at Badirile ECD Centre and will be kept private in line with POPIA.</p>
      </div>
      <table class="print-table">
        <thead>
          <tr>
            <th>#</th><th>Ref</th><th>Child Name</th><th>Child ID</th><th>DOB / Age</th><th>Allergies / Meds</th>
            <th>Parent Name &amp; ID</th><th>Phone / Address</th><th>Next of Kin</th>
            <th>ID Copy</th><th>Birth Cert</th><th>Pay Date &amp; Method</th>
            <th>R100 Admin</th><th>R300 Month</th><th>Extras</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r) => `
            <tr>
              <td>${r.num}</td><td>${esc(r.ref)}</td><td><strong>${esc(r.childName)}</strong></td><td>${esc(r.childId)}</td>
              <td>${esc(r.dob)}<br/>(${esc(r.age)})</td><td>${esc(r.allergies)}${r.medical !== 'None' ? '<br/>' + esc(r.medical) : ''}</td>
              <td><strong>${esc(r.parentName)}</strong><br/>${esc(r.parentId)}</td>
              <td>${esc(r.parentPhone)}<br/>${esc(r.address)}</td><td>${esc(r.nok)}</td>
              <td>${r.idUploaded}</td><td>${r.certUploaded}</td>
              <td>${esc(r.payDate)} · ${esc(r.payMethod)}</td>
              <td>R${r.adminFee} (${r.adminPaid})</td><td>R${r.monthlyFee} (${r.monthlyPaid})</td>
              <td>A:R${r.aftercare} T:R${r.transport} S:R${r.stationery}</td><td><strong>${esc(r.status)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    window.print();
  }

  /* ---------- Settings Modal ---------- */
  function openSettingsModal() {
    $('set-admin-fee').value = state.settings.adminFee;
    $('set-monthly-fee').value = state.settings.monthlyFee;
    $('set-aftercare-fee').value = state.settings.aftercareFee;
    $('set-transport-fee').value = state.settings.transportFee;
    $('set-stationery-fee').value = state.settings.stationeryFee;
    $('set-new-pw').value = '';
    openModal('modal-settings');
  }

  /* ---------- Event Wiring ---------- */
  function bindEvents() {
    // Brand & header nav
    $('btn-brand-home').addEventListener('click', () => showView('home'));
    $('nav-parent-btn').addEventListener('click', () => {
      if (session.role === 'parent') showView('parent-dashboard');
      else if (session.role === 'admin') showView('home');
      else showView('parent-login');
    });
    $('nav-admin-btn').addEventListener('click', () => {
      if (session.role === 'admin') showView('admin-dashboard');
      else showView('admin-login');
    });

    // Home CTAs
    $('home-register-btn').addEventListener('click', () => startRegistration(false));
    $('home-parent-login-btn').addEventListener('click', () => showView(session.role === 'parent' ? 'parent-dashboard' : 'parent-login'));
    $('home-admin-login-btn').addEventListener('click', () => showView(session.role === 'admin' ? 'admin-dashboard' : 'admin-login'));

    // Generic data-nav buttons
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => {
        const dest = el.dataset.nav;
        if (dest === 'register') startRegistration(false);
        else showView(dest);
      });
    });

    // Registration nav
    $('reg-back-home').addEventListener('click', () => showView(session.role === 'parent' ? 'parent-dashboard' : 'home'));
    $('btn-to-step-2').addEventListener('click', () => { if (validateStep1()) goToRegStep(2); });
    $('btn-back-step-1').addEventListener('click', () => goToRegStep(1));
    $('btn-to-step-3').addEventListener('click', () => { if (validateStep2()) goToRegStep(3); });
    $('btn-back-step-2').addEventListener('click', () => goToRegStep(2));

    // Stepper click
    document.querySelectorAll('.step-item').forEach((pill) => {
      pill.addEventListener('click', () => {
        const target = Number(pill.dataset.step);
        if (target < currentRegStep) goToRegStep(target);
        else if (target === 2 && validateStep1()) goToRegStep(2);
        else if (target === 3 && validateStep1() && validateStep2()) goToRegStep(3);
      });
    });

    // Live DOB age auto-calculation
    $('c-dob').max = new Date().toISOString().slice(0, 10);
    $('c-dob').addEventListener('input', () => {
      const val = $('c-dob').value;
      const badge = $('c-age-display');
      if (val) {
        badge.textContent = '🎂 Auto-calculated Age: ' + calcAgeText(val);
        badge.classList.remove('hidden');
        setFieldError('field-c-dob', 'c-dob', false);
      } else {
        badge.classList.add('hidden');
      }
    });

    // Allergies quick buttons
    $('btn-allergy-none').addEventListener('click', () => {
      $('c-allergies').value = 'None';
      document.querySelectorAll('[data-allergy-preset]').forEach((b) => b.classList.remove('active'));
      $('btn-allergy-none').classList.add('active');
      setFieldError('field-c-allergies', 'c-allergies', false);
    });
    document.querySelectorAll('[data-allergy-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('btn-allergy-none').classList.remove('active');
        const cur = $('c-allergies').value.trim();
        const preset = btn.dataset.allergyPreset;
        if (!cur || cur.toLowerCase() === 'none') $('c-allergies').value = preset;
        else if (!cur.toLowerCase().includes(preset.toLowerCase())) $('c-allergies').value = cur + ', ' + preset;
        btn.classList.add('active');
        setFieldError('field-c-allergies', 'c-allergies', false);
      });
    });

    // Quick copy phone to Emergency Number
    $('btn-copy-parent-phone').addEventListener('click', () => {
      const v = $('p-phone').value.trim();
      if (v) { $('c-emerg').value = v; showToast('Copied Parent phone number.'); }
    });
    $('btn-copy-nok-phone').addEventListener('click', () => {
      const v = $('nok-phone').value.trim();
      if (v) { $('c-emerg').value = v; showToast('Copied Next of Kin phone number.'); }
    });

    // File uploads
    $('p-id-doc').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        pendingParentIdDoc = await readFileAsCompressedDataUrl(f);
        renderUploadPreview('p-id-doc', pendingParentIdDoc);
        showToast('Certified ID Copy attached!', 'green');
      } catch (err) {
        showToast(err.message, 'red');
      }
    });
    $('c-doc').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        pendingChildDoc = await readFileAsCompressedDataUrl(f);
        renderUploadPreview('c-doc', pendingChildDoc);
        showToast('Birth Cert / Clinic Card attached!', 'green');
      } catch (err) {
        showToast(err.message, 'red');
      }
    });

    // Payment date tap cards
    document.querySelectorAll('[data-pay-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-pay-date]').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        $('pay-date-val').value = btn.dataset.payDate;
        setFieldError('field-pay-date', null, false);
      });
    });

    // Payment method tap cards
    document.querySelectorAll('[data-pay-method]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-pay-method]').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        const m = btn.dataset.payMethod;
        $('pay-method-val').value = m;
        setFieldError('field-pay-method', null, false);
        const hint = $('pay-method-hint');
        hint.classList.remove('hidden');
        if (m === 'Cash') {
          hint.innerHTML = '💵 <strong>Cash Payment:</strong> Please bring cash to Badirile ECD Centre, Brandvlei Badirile Location, Randfontein, 1759 to receive your receipt.';
        } else if (m === 'EFT') {
          hint.innerHTML = `🏦 <strong>EFT Payment:</strong> Use your child\'s name as reference and send proof of payment on WhatsApp to <strong>${WA_DISPLAY}</strong>.`;
        } else {
          hint.innerHTML = `📱 <strong>Capitec Pay:</strong> Ask us for our Capitec Pay details or send proof of payment on WhatsApp to <strong>${WA_DISPLAY}</strong>.`;
        }
      });
    });

    // Form submit
    $('registration-form').addEventListener('submit', handleRegistrationSubmit);

    // Clear error highlight as user types
    document.querySelectorAll('.input, .select, .textarea').forEach((inp) => {
      inp.addEventListener('input', () => {
        inp.classList.remove('error');
        inp.closest('.field')?.classList.remove('has-error');
      });
    });

    // Show / Hide password buttons
    document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = $(btn.dataset.togglePw);
        if (!inp) return;
        const isPw = inp.type === 'password';
        inp.type = isPw ? 'text' : 'password';
        btn.textContent = isPw ? 'Hide' : 'Show';
      });
    });

    // Success buttons
    $('success-go-portal').addEventListener('click', () => showView('parent-dashboard'));
    $('success-go-home').addEventListener('click', () => showView('home'));

    // Parent login & demo fill
    $('parent-login-form').addEventListener('submit', handleParentLogin);
    $('fill-demo-parent').addEventListener('click', () => {
      $('pl-ident').value = '0825550142';
      $('pl-pass').value = 'Parent123!';
    });
    $('pdash-add-child').addEventListener('click', () => startRegistration(true));
    $('pdash-logout').addEventListener('click', () => {
      session = { role: null, parentId: null };
      showToast('Logged out safely.');
      showView('home');
    });

    // Admin login & demo fill
    $('admin-login-form').addEventListener('submit', handleAdminLogin);
    $('fill-demo-admin').addEventListener('click', () => {
      $('al-user').value = 'admin@badirile.co.za';
      $('al-pass').value = 'Badirile2026!';
    });
    $('btn-admin-logout').addEventListener('click', () => {
      session = { role: null, parentId: null };
      showToast('Admin logged out safely.');
      showView('home');
    });

    // Admin search & filters
    $('admin-search').addEventListener('input', renderAdminDashboard);
    $('admin-date-filter').addEventListener('change', renderAdminDashboard);
    document.querySelectorAll('#admin-filter-pills .filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('#admin-filter-pills .filter-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        adminFilter = pill.dataset.filter;
        renderAdminDashboard();
      });
    });

    // Admin exports & settings
    $('btn-export-excel').addEventListener('click', exportExcelXls);
    $('btn-export-pdf').addEventListener('click', exportRealPdf);
    $('btn-print-dsd').addEventListener('click', printDsdRegister);
    $('btn-export-csv').addEventListener('click', exportCsv);
    $('btn-admin-settings').addEventListener('click', openSettingsModal);

    // Settings modal events
    $('set-logo-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const res = await readFileAsCompressedDataUrl(f, 320, 0.85);
        state.settings.customLogoDataUrl = res.dataUrl;
        saveState();
        applyLogo();
        showToast('Centre logo updated!', 'green');
      } catch (err) {
        showToast(err.message, 'red');
      }
    });
    $('btn-reset-logo').addEventListener('click', () => {
      state.settings.customLogoDataUrl = null;
      saveState();
      applyLogo();
      showToast('Reset to official Badirile logo.');
    });
    $('btn-save-settings').addEventListener('click', () => {
      state.settings.adminFee = Math.max(0, Number($('set-admin-fee').value) || 0);
      state.settings.monthlyFee = Math.max(0, Number($('set-monthly-fee').value) || 0);
      state.settings.aftercareFee = Math.max(0, Number($('set-aftercare-fee').value) || 0);
      state.settings.transportFee = Math.max(0, Number($('set-transport-fee').value) || 0);
      state.settings.stationeryFee = Math.max(0, Number($('set-stationery-fee').value) || 0);
      const newPw = $('set-new-pw').value;
      if (newPw && newPw.length >= 6) {
        const salt = makeSalt();
        state.settings.adminSalt = salt;
        state.settings.adminHash = hashPassword(newPw, salt);
      } else if (newPw && newPw.length < 6) {
        showToast('Admin password must be at least 6 characters.', 'red');
        return;
      }
      saveState();
      updateFeePreviews();
      closeModal('modal-settings');
      showToast('Settings & default fees saved!', 'green');
      renderAdminDashboard();
    });
    $('btn-reset-demo').addEventListener('click', () => {
      askConfirm(
        'Restore Demo Data',
        'This resets all registrations, fees, and logo back to the original 4 sample records. Continue?',
        () => {
          state = createDefaultState();
          saveState();
          applyLogo();
          updateFeePreviews();
          closeModal('modal-settings');
          renderAdminDashboard();
          showToast('Sample demo data restored!', 'green');
        },
        'Restore Data'
      );
    });

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.remove('open');
      });
    });
    $('confirm-ok-btn').addEventListener('click', () => {
      const cb = confirmCallback;
      confirmCallback = null;
      closeModal('modal-confirm');
      if (typeof cb === 'function') cb();
    });
  }

  /* ---------- Init ---------- */
  applyLogo();
  updateFeePreviews();
  bindEvents();
  updateHeaderNav();
})();
