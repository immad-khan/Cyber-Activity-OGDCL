// File: public/certificate.js
// Official OGDCL Certificate Generator (landscape A4)

(function (window) {
  'use strict';

  // ── Lazy asset & library loading (only fetched when generating a certificate) ──
  const JSPDF_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  const CERT_ASSETS_URL = 'cert-assets.js?v=7-no-seal';
  let certAssetsPromise = null;
  let jspdfPromise = null;

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === 'true') { resolve(); return; }
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => { script.dataset.loaded = 'true'; resolve(); };
      script.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(script);
    });
  }

  function ensureJsPdfLoaded() {
    if (typeof window.jspdf !== 'undefined' || typeof jsPDF !== 'undefined') {
      return Promise.resolve();
    }
    if (!jspdfPromise) {
      jspdfPromise = loadScriptOnce(JSPDF_CDN_URL).catch((err) => {
        jspdfPromise = null;
        throw err;
      });
    }
    return jspdfPromise;
  }

  function imageToDataUrl(src, alpha) {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          const c = document.createElement('canvas');
          c.width = img.naturalWidth || img.width;
          c.height = img.naturalHeight || img.height;
          const ctx = c.getContext('2d');
          if (!ctx) { resolve(null); return; }
          if (typeof alpha === 'number') ctx.globalAlpha = alpha;
          ctx.drawImage(img, 0, 0);
          resolve(c.toDataURL('image/png'));
        } catch (e) {
          resolve(null);
        }
      };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function ensureCertificateAssets() {
    if (certAssetsPromise) return certAssetsPromise;
    certAssetsPromise = (async () => {
      const existingAssets = window.CERT_ASSETS || {};
      const needScript = !existingAssets.logo || !existingAssets.cybershield || !existingAssets.signature;
      const [_, bgData, cyberData, sigData] = await Promise.all([
        needScript ? loadScriptOnce(CERT_ASSETS_URL).catch(() => {}) : Promise.resolve(),
        !existingAssets.background ? imageToDataUrl('background.webp', 0.1) : Promise.resolve(null),
        !existingAssets.cyberLogo ? imageToDataUrl('cyber-logo.png') : Promise.resolve(null),
        !existingAssets.signature ? imageToDataUrl('signature.png') : Promise.resolve(null)
      ]);

      window.CERT_ASSETS = { ...existingAssets, ...(window.CERT_ASSETS || {}) };
      if (bgData) window.CERT_ASSETS.background = bgData;
      if (cyberData) {
        window.CERT_ASSETS.cyberLogo = cyberData;
        window.CERT_ASSETS.cybershield = cyberData;
      }
      if (sigData) window.CERT_ASSETS.signature = sigData;
      return window.CERT_ASSETS;
    })().catch((err) => {
      certAssetsPromise = null;
      throw err;
    });
    return certAssetsPromise;
  }

  // ── Palette ──
  const C = {
    teal: [73, 193, 165],
    gold: [190, 143, 43],
    blue: [0, 126, 224],
    ink: [25, 38, 58],
    muted: [71, 85, 105],
    white: [255, 255, 255]
  };

  const PT = 25.4 / 72;                              // pt -> mm
  const baseline = (top, pt) => top + pt * PT * 0.94; // layout "top" -> jsPDF text baseline

  const ACTIVITY_PROGRAM_TITLES = {
    activity_1: 'Generative AI Awareness: Use AI Wisely, Protect Company Information',
    'activity 1': 'Generative AI Awareness: Use AI Wisely, Protect Company Information',
    'generative ai': 'Generative AI Awareness: Use AI Wisely, Protect Company Information',

    activity_2: 'Digital Security Essentials: Passwords, MFA & Account Protection',
    'activity 2': 'Digital Security Essentials: Passwords, MFA & Account Protection',
    'digital security': 'Digital Security Essentials: Passwords, MFA & Account Protection',

    activity_3: 'Cyber Threat Awareness: Phishing, Social Engineering & Digital Scams',
    'activity 3': 'Cyber Threat Awareness: Phishing, Social Engineering & Digital Scams',
    'cyber threat': 'Cyber Threat Awareness: Phishing, Social Engineering & Digital Scams',

    activity_4: "Protecting OGDCL's Digital Assets: Data Security & Cyber Incident Reporting",
    'activity 4': "Protecting OGDCL's Digital Assets: Data Security & Cyber Incident Reporting",
    'digital assets': "Protecting OGDCL's Digital Assets: Data Security & Cyber Incident Reporting"
  };

  function resolveCertificateTitle(opts) {
    if (opts && opts.title && opts.title.trim()) return opts.title.trim();
    if (opts && opts.program && opts.program.trim()) return opts.program.trim();
    const actStr = String((opts && (opts.activity || opts.activityName)) || '').toLowerCase();
    for (const [key, val] of Object.entries(ACTIVITY_PROGRAM_TITLES)) {
      if (actStr.includes(key)) return val;
    }
    const path = (typeof window !== 'undefined' && window.location && window.location.pathname) ? window.location.pathname.toLowerCase() : '';
    if (path.includes('mfa')) return ACTIVITY_PROGRAM_TITLES.activity_1;
    if (path.includes('social')) return ACTIVITY_PROGRAM_TITLES.activity_2;
    if (path.includes('phishing')) return ACTIVITY_PROGRAM_TITLES.activity_3;
    if (path.includes('privacy')) return ACTIVITY_PROGRAM_TITLES.activity_4;
    return 'Cybersecurity Awareness Assessment';
  }

  async function downloadOGDCLCertificate(opts) {
    opts = opts || {};
    try {
      await Promise.all([ensureJsPdfLoaded(), ensureCertificateAssets()]);
    } catch (err) {
      console.error('Certificate dependency loading failed:', err);
      alert('PDF library could not be loaded. Please check your connection and try again.');
      throw err;
    }
    if (typeof window.jspdf === 'undefined' && typeof jsPDF === 'undefined') {
      alert('PDF library not loaded. Please refresh the page.');
      return;
    }

    const { jsPDF } = window.jspdf || window;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    const userName = (opts.userName || 'Participant').trim();
    const title = resolveCertificateTitle(opts);
    const currentDate = opts.date || new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    const W = 297, H = 210, CX = W / 2;
    const assets = window.CERT_ASSETS || {};

    // ── Helpers ──
    const font = (f, s, pt, c) => { doc.setFont(f, s); doc.setFontSize(pt); doc.setTextColor(...c); };
    const line = (x1, y1, x2, y2, c, w) => { doc.setDrawColor(...c); doc.setLineWidth(w); doc.line(x1, y1, x2, y2); };
    const width = (t, cs) => doc.getTextWidth(t) + (cs || 0) * Math.max(0, t.length - 1);

    // Draw text; with letter-spacing (cs, mm) alignment is done manually
    function text(t, x, y, align, cs) {
      if (!cs) { doc.text(t, x, y, { align: align || 'left' }); return; }
      const w = width(t, cs);
      const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
      if (doc.setCharSpace) doc.setCharSpace(cs);
      doc.text(t, x0, y);
      if (doc.setCharSpace) doc.setCharSpace(0);
    }

    // Place an image inside a box, keeping aspect ratio (centered)
    function placeImage(data, x, y, w, h) {
      try {
        let dw = w, dh = h;
        if (doc.getImageProperties) {
          const p = doc.getImageProperties(data);
          const r = Math.min(w / p.width, h / p.height);
          dw = p.width * r; dh = p.height * r;
        }
        doc.addImage(data, 'PNG', x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      } catch (e) {
        console.warn('Could not render image in PDF', e);
      }
    }

    // ── Background + frame ──
    doc.setFillColor(...C.white);
    doc.rect(0, 0, W, H, 'F');
    if (assets.background) placeImage(assets.background, 80, 38, 137, 130);
    doc.setDrawColor(...C.teal); doc.setLineWidth(0.8);
    doc.rect(6, 6, W - 12, H - 12);

    // ── Top logos (left: existing logo, right: cybershield logo) ──
    const LOGO_W = 42, LOGO_H = 18, LOGO_MARGIN = 18, LOGO_TOP = 12;
    const rightLogo = assets.cyberLogo || assets.cybershield;
    if (assets.logo) placeImage(assets.logo, LOGO_MARGIN, LOGO_TOP, LOGO_W, LOGO_H);
    // The replacement CyberShield artwork is square; give it a square box so it
    // remains legible instead of being squeezed into the old horizontal logo slot.
    if (rightLogo) placeImage(rightLogo, W - LOGO_MARGIN - 28, 8, 28, 28);

    font('times', 'bold', 30, C.gold);
    text('CERTIFICATE OF PARTICIPATION', CX, baseline(46, 30), 'center', 0.28);
    font('helvetica', 'bold', 16, C.blue);
    text('IS PROUDLY PRESENTED TO', CX, baseline(57, 16), 'center', 0.95);

    const measureName = (pt) => {
      doc.setFont('times', 'italic'); doc.setFontSize(pt);
      return doc.getTextWidth(userName);
    };

    let namePt = 31;
    while (namePt > 12 && measureName(namePt) > 220) namePt -= 0.5;
    font('times', 'italic', namePt, C.ink);
    const nameBase = baseline(78, namePt);
    doc.text(userName, CX, nameBase, { align: 'center' });
    const nameWidth = measureName(namePt);
    line(CX - nameWidth / 2, nameBase + 2, CX + nameWidth / 2, nameBase + 2, C.ink, 0.55);

    const completionText = 'has successfully completed activity on';
    font('helvetica', 'normal', 15, C.ink);
    text(completionText, CX, baseline(102, 15), 'center');

    let titlePt = 26;
    const measureTitle = (pt) => {
      doc.setFont('times', 'bold'); doc.setFontSize(pt);
      return doc.getTextWidth(title);
    };
    while (titlePt > 9 && measureTitle(titlePt) > 260) titlePt -= 0.5;
    font('times', 'bold', titlePt, C.blue);
    text(title, CX, baseline(111, titlePt), 'center');

    font('times', 'bolditalic', 18, C.ink);
    text('Your commitment is our shield and your vigilance is our strength.', CX, baseline(133, 18), 'center');

    font('helvetica', 'normal', 11, C.ink);
    text(currentDate, 66, 185, 'center');
    line(32, 188, 100, 188, C.ink, 0.4);
    font('helvetica', 'normal', 9, C.muted);
    text('Date', 66, 193, 'center');

    if (assets.signature) placeImage(assets.signature, 226, 169, 37, 13);
    font('times', 'italic', 13, C.ink);
    text('M. Danish Hussain', 244.5, 184, 'center');
    line(210, 188, 279, 188, C.ink, 0.4);
    font('helvetica', 'normal', 9, C.muted);
    text('Head of Information/CISO', 244.5, 193, 'center');

    // Save PDF
    const safeFileName = userName.replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`OGDCL_Certificate_${safeFileName}.pdf`);
  }

  function getActivityCertKey(activity) {
    const slug = String(activity || 'default')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return 'ogdcl_cert_claimed_' + slug;
  }

  // Persistent unique identifier for the current browser/device
  function getDeviceId() {
    try {
      let id = localStorage.getItem('ogdcl_device_id');
      if (!id || typeof id !== 'string' || id.length < 8) {
        id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 10);
        localStorage.setItem('ogdcl_device_id', id);
      }
      return id;
    } catch (e) {
      return 'dev_fallback_' + Math.random().toString(36).substring(2, 10);
    }
  }

  // Clears certificate claims and device lock from localStorage (used when admin deletes a user record)
  function clearCertificateClaim(activity) {
    try {
      const actLower = String(activity || '').toLowerCase();
      // Legacy installs stored QR/social-engineering claims under Activity 4.
      // Only clear those keys when Activity 4 itself is removed; Activity 2 is
      // now the QR-code activity and must not clear another module's claim.
      if (actLower.includes('activity 4') || actLower.includes('activity_4')) {
        localStorage.removeItem('ogdcl_cert_claimed_activity_4_qr_code');
        localStorage.removeItem('ogdcl_cert_claimed_activity_4_social_engineering');
        localStorage.removeItem('ogdcl_cert_claimed_activity_4');
        localStorage.removeItem('ogdcl_cert_claimed_social_engineering');
      }
      if (activity) {
        const key = getActivityCertKey(activity);
        localStorage.removeItem(key);
      } else {
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('ogdcl_cert_claimed_')) {
            toRemove.push(k);
          }
        }
        toRemove.forEach(k => localStorage.removeItem(k));
      }
      localStorage.removeItem('ogdcl_certificate_id');
    } catch (e) {
      console.warn('Could not clear certificate claim in localStorage', e);
    }
  }

  function checkCertificateClaimedLocal(activity) {
    try {
      const key = getActivityCertKey(activity);
      const val = localStorage.getItem(key);
      if (!val) return false;
      const parsed = JSON.parse(val);
      return Boolean(parsed && (parsed.claimed === true || parsed.certId));
    } catch (e) {
      return Boolean(localStorage.getItem(getActivityCertKey(activity)));
    }
  }

  // Helper to check if this local device or user already generated a certificate for this specific activity.
  // Uses a two-tier check: localStorage (instant, set on download) THEN server (handles admin deletion).
  async function checkCertificateClaimed(identifier, activity) {
    try {
      const key = getActivityCertKey(activity);
      const val = localStorage.getItem(key);
      const devId = getDeviceId();
      const userName = (identifier || localStorage.getItem('ogdcl_user_name') || '').trim();
      const email = (localStorage.getItem('ogdcl_user_email') || '').trim();

      // ── TIER 1: Check localStorage first (synchronous, most reliable) ──
      let localClaimed = false;
      if (val) {
        try {
          const parsed = JSON.parse(val);
          localClaimed = Boolean(parsed && (parsed.claimed === true || parsed.certId));
        } catch (e) {
          localClaimed = val === 'true' || val.length > 0;
        }
      }

      // ── TIER 2: Verify with live database ──
      try {
        const params = new URLSearchParams({
          activity: activity || '',
          deviceId: devId || '',
          userName: userName || '',
          email: email || '',
          localClaimed: localClaimed ? 'true' : 'false'
        });
        const resp = await fetch(`/api/save-username?${params.toString()}`, {
          method: 'GET',
          cache: 'no-store'
        });
        if (resp.ok) {
          const resData = await resp.json();

          if (resData.alreadyGenerated || resData.claimed) {
            if (!val && resData.certificateId) {
              await markCertificateClaimed(userName, activity, resData.certificateId, false);
            }
            return true;
          }

          // If the server confirms no certificate is claimed for this user+activity
          // (e.g. when the Admin deletes the user's activity record),
          // clear the local claim so the participant can retake and earn a new certificate.
          if (localClaimed) clearCertificateClaim(activity);
          return false;
        }
      } catch (netErr) {
        console.warn('Could not verify certificate status with server; keeping current lock state.', netErr);
        return localClaimed;
      }

      return localClaimed;
    } catch (e) {
      console.warn('Could not verify certificate status; keeping certificate locked.', e);
      return true;
    }
  }

  // Claims on the server first; callers must only generate the PDF when this resolves true.
  async function markCertificateClaimed(identifier, activity, certId, notifyServer = true) {
    try {
      const key = getActivityCertKey(activity);
      const devId = getDeviceId();
      let confirmedCertId = certId;

      if (notifyServer) {
        const response = await fetch('/api/save-username', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            claimCertificate: true,
            userName: identifier || '',
            email: (localStorage.getItem('ogdcl_user_email') || '').trim(),
            activity: activity || '',
            deviceId: devId
          })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.success !== true || result.claimed !== true) return false;
        confirmedCertId = result.certificateId || confirmedCertId;
      }

      localStorage.setItem(key, JSON.stringify({
        claimed: true,
        claimedAt: new Date().toISOString(),
        certId: confirmedCertId || ('OGDCL-' + Date.now().toString(36).toUpperCase()),
        activity: activity || '',
        userName: identifier || '',
        deviceId: devId
      }));
      if (confirmedCertId) localStorage.setItem('ogdcl_certificate_id', confirmedCertId);
      return true;
    } catch (e) {
      console.warn('Could not confirm certificate claim', e);
      return false;
    }
  }

  // UI helper: Grey out and disable certificate download button
  function disableCertButton(btn, reason) {
    if (!btn) return;
    btn.disabled = true;
    btn.onclick = null;
    btn.removeAttribute('onclick');
    btn.style.setProperty('background', '#4a5568', 'important');
    btn.style.setProperty('color', '#a0aec0', 'important');
    btn.style.setProperty('cursor', 'not-allowed', 'important');
    btn.style.setProperty('opacity', '0.65', 'important');
    btn.style.setProperty('box-shadow', 'none', 'important');
    btn.style.setProperty('transform', 'none', 'important');
    btn.style.setProperty('pointer-events', 'none', 'important');
    btn.innerHTML = '🔒 Certificate Already Generated';
    btn.title = reason || 'Certificate already generated for this activity on this device.';
  }

  window.getDeviceId = getDeviceId;
  window.clearCertificateClaim = clearCertificateClaim;
  window.getActivityCertKey = getActivityCertKey;
  window.resolveCertificateTitle = resolveCertificateTitle;
  window.downloadOGDCLCertificate = downloadOGDCLCertificate;
  window.checkCertificateClaimed = checkCertificateClaimed;
  window.checkCertificateClaimedLocal = checkCertificateClaimedLocal;
  window.markCertificateClaimed = markCertificateClaimed;
  window.disableCertButton = disableCertButton;
})(window);