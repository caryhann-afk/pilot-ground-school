/* Social media images for the Share kit, drawn in the browser on a canvas.
   window.SocialPosts.draw(canvas, spec) paints one image. spec:
     format   'post' (1080x1350, Instagram and Facebook feed), 'story' (1080x1920, Stories and Reel covers),
              'wide' (1200x630, link previews on Facebook, X, and LinkedIn)
     theme    a key of DESIGNS: 'light', 'dark', 'blue', 'chart', 'split', 'scan'
     headline [first line, accent line]
     short    the web address printed on the image, e.g. example.com/i/jane-smith
     qr       { n, dark(r, c) } QR matrix for the full link
     name     instructor name for "Recommended by", or '' for the main-site version
     feats    three feature lines
     logos    { light: HTMLImageElement, dark: HTMLImageElement } */
(function () {
  const FORMATS = { post: [1080, 1350], story: [1080, 1920], wide: [1200, 630] };
  

  // Colors for each background. tick = the check mark inside each feature bullet.
  const P = {
    light: { bg0: '#E3EEFA', bg1: '#FFFFFF', ink: '#0B2440', accent: '#1373BE', fine: '#6B7A8C', chart: 'rgba(19,115,190,.10)', mag: 'rgba(154,43,118,.16)', dashed: 'rgba(19,115,190,.22)', check: '#1373BE', tick: '#FFFFFF' },
    dark: { bg0: '#02050A', bg1: '#081627', ink: '#FFFFFF', accent: '#5AA9EE', fine: '#8796A8', chart: 'rgba(90,169,238,.10)', mag: 'rgba(228,134,196,.20)', dashed: 'rgba(90,169,238,.26)', check: '#1E88E5', tick: '#FFFFFF', glow: 'rgba(19,115,190,.28)' },
    blue: { bg0: '#1A82D0', bg1: '#0B2440', ink: '#FFFFFF', accent: '#A8DBFF', fine: '#C6DCEF', chart: 'rgba(255,255,255,.08)', mag: 'rgba(255,255,255,.16)', dashed: 'rgba(168,219,255,.32)', check: '#FFFFFF', tick: '#1373BE' },
    chart: { bg0: '#F1E9D3', bg1: '#FBF7EC', ink: '#0B2440', accent: '#1373BE', fine: '#6E6450', chart: 'rgba(140,110,60,.20)', mag: 'rgba(154,43,118,.40)', dashed: 'rgba(19,115,190,.45)', check: '#9A2B76', tick: '#FFFFFF', grid: 'rgba(19,115,190,.12)' },
    navy: { bg0: '#0B2440', bg1: '#0E3260', ink: '#FFFFFF', accent: '#5AA9EE', fine: '#8796A8', chart: 'rgba(90,169,238,.10)', mag: 'rgba(228,134,196,.22)', dashed: 'rgba(90,169,238,.28)', check: '#1E88E5', tick: '#FFFFFF' },
  };
  // logo: 'light' (full color), 'dark' (logo on black, blended so the black disappears), 'card' (full color on a white panel).
  const DESIGNS = {
    light: { label: 'Light', layout: 'std', pal: 'light', logo: 'light' },
    dark: { label: 'Dark', layout: 'std', pal: 'dark', logo: 'dark' },
    blue: { label: 'Blue', layout: 'std', pal: 'blue', logo: 'card' },
    chart: { label: 'Sectional chart', layout: 'std', pal: 'chart', logo: 'light' },
    split: { label: 'Split', layout: 'split', pal: 'navy', logo: 'card', lower: 'light' },
    scan: { label: 'Big QR', layout: 'scan', pal: 'light', logo: 'light' },
  };
  const F = { head: 'Montserrat, "Arial Black", sans-serif', kick: '"Saira Condensed", "Arial Narrow", sans-serif', body: '"Source Sans 3", "Segoe UI", Arial, sans-serif' };

  async function ready() {
    if (!document.fonts || !document.fonts.load) return;
    await Promise.all(['800 60px Montserrat', '700 30px "Saira Condensed"', '600 30px "Source Sans 3"', '700 30px "Source Sans 3"', '400 30px "Source Sans 3"']
      .map(f => document.fonts.load(f).catch(() => {})));
  }

  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fit(g, text, font, size, maxW, min) { let s = size; g.font = font.replace('{s}', s); while (s > min && g.measureText(text).width > maxW) { s -= 2; g.font = font.replace('{s}', s); } return s; }
  function wrap(g, text, maxW) { const out = []; let cur = ''; text.split(' ').forEach(w => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width <= maxW || !cur) cur = t; else { out.push(cur); cur = w; } }); if (cur) out.push(cur); return out; }
  function spaced(g, text, x, y, track, align) { // letter-spaced caps
    const w = [...text].reduce((a, ch) => a + g.measureText(ch).width + track, -track); let cx = align === 'center' ? x - w / 2 : x;
    g.textAlign = 'left'; [...text].forEach(ch => { g.fillText(ch, cx, y); cx += g.measureText(ch).width + track; }); return w; }

  // Background: gradient with faint sectional-chart lines, a Class C ring pair, and a dashed Class D ring.
  function background(g, x0, y0, W, H, c, strong) {
    g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip();
    const gr = g.createLinearGradient(x0, y0, x0 + W * .3, y0 + H); gr.addColorStop(0, c.bg0); gr.addColorStop(1, c.bg1); g.fillStyle = gr; g.fillRect(x0, y0, W, H);
    if (c.glow) { const rg = g.createRadialGradient(x0 + W * .85, y0 + H * .1, 0, x0 + W * .85, y0 + H * .1, W * .9); rg.addColorStop(0, c.glow); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x0, y0, W, H); }
    if (c.grid) { g.strokeStyle = c.grid; g.lineWidth = 2; const step = W / 6;
      for (let x = x0 + step; x < x0 + W; x += step) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + H); g.stroke(); }
      for (let y = y0 + step; y < y0 + H; y += step) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + W, y); g.stroke(); } }
    g.lineWidth = Math.max(2, W / 500); g.strokeStyle = c.chart;
    for (let i = 0; i < 9; i++) { const yy = y0 + H * (i / 8) + 40; g.beginPath(); g.moveTo(x0 - 40, yy);
      g.bezierCurveTo(x0 + W * .3, yy - H * .05, x0 + W * .55, yy + H * .06, x0 + W + 40, yy - H * .02); g.stroke(); }
    const R = Math.min(W, H) * .34, cx = x0 + W * .9, cy = y0 + H * .5;
    g.strokeStyle = c.mag; g.lineWidth = Math.max(4, W / (strong ? 160 : 220)); [R, R / 2].forEach(r => { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); });
    g.setLineDash([W / 70, W / 100]); g.strokeStyle = c.dashed; g.lineWidth = Math.max(3, W / 300);
    g.beginPath(); g.arc(x0 + W * .08, y0 + H * .9, R * .55, 0, Math.PI * 2); g.stroke(); g.restore();
  }

  // Draws the logo centered on x with its top at y; returns the height used.
  function logo(g, spec, mode, x, y, w) {
    if (mode === 'dark') { const im2 = spec.logos.dark, h = w * im2.naturalHeight / im2.naturalWidth; g.drawImage(im2, x - w / 2, y, w, h); return h; }
    const im = spec.logos.light;
    if (mode === 'card') { const pad = w * .07, iw = w - pad * 2, ih = iw * im.naturalHeight / im.naturalWidth, h = ih + pad * 2;
      g.save(); g.shadowColor = 'rgba(0,0,0,.22)'; g.shadowBlur = w * .05; g.shadowOffsetY = w * .015; g.fillStyle = '#FFFFFF'; rrect(g, x - w / 2, y, w, h, w * .06); g.fill(); g.restore();
      g.drawImage(im, x - iw / 2, y + pad, iw, ih); return h; }
    const h = w * im.naturalHeight / im.naturalWidth; g.drawImage(im, x - w / 2, y, w, h); return h;
  }

  function checkMark(g, x, y, s, c) {
    g.fillStyle = c.check; g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = c.tick; g.lineWidth = s / 8; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x + s * .28, y + s * .52); g.lineTo(x + s * .44, y + s * .68); g.lineTo(x + s * .73, y + s * .35); g.stroke();
  }
  function features(g, spec, c, x, y, maxW, size, gap) {
    spec.feats.forEach(f => { g.font = `600 ${size}px ${F.body}`; const lines = wrap(g, f, maxW - size * 1.6);
      checkMark(g, x, y + size * .1, size * 1.05, c); g.fillStyle = c.ink; g.textAlign = 'left'; g.textBaseline = 'top'; g.font = `600 ${size}px ${F.body}`;
      lines.forEach((ln, i) => g.fillText(ln, x + size * 1.55, y + i * size * 1.22)); y += lines.length * size * 1.22 + gap; });
    return y;
  }

  // White card with the QR code, the web address, and (for an instructor) "Recommended by". Returns its height.
  function qrCard(g, spec, x, y, w, scale) {
    const s = scale, pad = 26 * s, m = spec.qr, quiet = 2, N = m.n + quiet * 2;
    const qs = Math.floor((w - pad * 2) / N) * N, top = 78 * s, nameH = spec.name ? 96 * s : 0, h = top + qs + 64 * s + nameH + pad * .4;
    g.save(); g.shadowColor = 'rgba(11,36,64,.28)'; g.shadowBlur = 30 * s; g.shadowOffsetY = 10 * s; g.fillStyle = '#fff'; rrect(g, x, y, w, h, 26 * s); g.fill(); g.restore();
    g.strokeStyle = '#1373BE'; g.lineWidth = 5 * s; rrect(g, x, y, w, h, 26 * s); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#0B2440';
    g.font = `600 ${24 * s}px ${F.body}`; g.fillText('Scan to try a', x + w / 2, y + 36 * s);
    g.fillStyle = '#1373BE'; fit(g, 'FREE sample test', `800 {s}px ${F.head}`, Math.round(30 * s), w - pad, 14); g.fillText('FREE sample test', x + w / 2, y + 68 * s);
    const k = qs / N, qx = x + (w - qs) / 2, qy = y + top; g.fillStyle = '#0B2440';
    for (let r = 0; r < m.n; r++) for (let cc = 0; cc < m.n; cc++) if (m.dark(r, cc)) g.fillRect(Math.round(qx + (cc + quiet) * k), Math.round(qy + (r + quiet) * k), Math.ceil(k), Math.ceil(k));
    g.fillStyle = '#0B2440'; fit(g, spec.short, `700 {s}px ${F.body}`, Math.round(25 * s), w - pad * 1.4, 12); g.fillText(spec.short, x + w / 2, qy + qs + 40 * s);
    if (spec.name) { const ly = qy + qs + 62 * s; g.strokeStyle = '#D5DDE6'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(x + pad, ly); g.lineTo(x + w - pad, ly); g.stroke();
      g.fillStyle = '#526174'; g.font = `400 ${20 * s}px ${F.body}`; g.fillText('Recommended by', x + w / 2, ly + 30 * s);
      g.fillStyle = '#0B2440'; fit(g, spec.name, `700 {s}px ${F.body}`, Math.round(28 * s), w - pad * 1.4, 12); g.fillText(spec.name, x + w / 2, ly + 64 * s); }
    return h;
  }
  function qrCardH(spec, w, s) { const N = spec.qr.n + 4, qs = Math.floor((w - 52 * s) / N) * N; return 78 * s + qs + 64 * s + (spec.name ? 96 * s : 0) + 10.4 * s; }

  function headline(g, spec, c, x, y, size, align, maxW) {
    const [a, b] = spec.headline; const s1 = fit(g, a, `800 {s}px ${F.head}`, size, maxW, 30), s2 = fit(g, b, `800 {s}px ${F.head}`, size, maxW, 30), s = Math.min(s1, s2);
    g.textAlign = align; g.textBaseline = 'top'; g.font = `800 ${s}px ${F.head}`;
    g.fillStyle = c.ink; g.fillText(a, x, y); g.fillStyle = c.accent; g.fillText(b, x, y + s * 1.12); return y + s * 2.24;
  }
  function kicker(g, c, x, y, size, align) { g.fillStyle = c.accent; g.font = `700 ${size}px ${F.kick}`; g.textBaseline = 'top'; spaced(g, 'FAA PRIVATE PILOT TEST PREP', x, y, size * .14, align); }
  const FINE = 'Not affiliated with or endorsed by the FAA. Completing the course does not guarantee a passing score.';
  function fine(g, c, x, y, size, maxW, align) { g.fillStyle = c.fine; g.font = `400 ${size}px ${F.body}`; g.textAlign = align; g.textBaseline = 'alphabetic'; wrap(g, FINE, maxW).forEach((ln, i) => g.fillText(ln, x, y + i * size * 1.3)); }

  // ---------- layouts ----------
  // Standard: logo, headline, features beside (or above) the QR card.
  function layoutStd(g, spec, d, c, W, H) {
    background(g, 0, 0, W, H, c, d.pal === 'chart');
    const L = (x, y, w) => logo(g, spec, d.logo, x, y, d.logo === 'card' ? w * .82 : w);
    if (spec.format === 'post') {
      const lh = L(W / 2, 46, 470); kicker(g, c, W / 2, 46 + lh + 26, 34, 'center');
      headline(g, spec, c, W / 2, 46 + lh + 80, 78, 'center', W - 120);
      const top = 46 + lh + 290; qrCard(g, spec, W - 60 - 400, top, 400, 1);
      features(g, spec, c, 70, top + 30, 520, 38, 34);
      fine(g, c, W / 2, H - 46, 21, W - 140, 'center');
    } else if (spec.format === 'story') {
      // Stories cover roughly the top 150 px and bottom 220 px with the app's own buttons, so everything sits between.
      const lh = L(W / 2, 160, d.logo === 'dark' ? 560 : 500); kicker(g, c, W / 2, 160 + lh + 24, 36, 'center');
      const hy = headline(g, spec, c, W / 2, 160 + lh + 78, 80, 'center', W - 110);
      const fy = features(g, spec, c, 110, hy + 40, 880, 36, 20);
      const ch = qrCard(g, spec, (W - 430) / 2, fy + 34, 430, 1);
      fine(g, c, W / 2, fy + 34 + ch + 46, 23, W - 200, 'center');
    } else {
      const lh = L(60 + 170, 34, 340); kicker(g, c, 60, 34 + lh + 18, 24, 'left');
      const hy = headline(g, spec, c, 60, 34 + lh + 56, 54, 'left', 760);
      features(g, spec, c, 60, hy + 22, 740, 27, 14);
      const cw = 330; qrCard(g, spec, W - 46 - cw, 40, cw, .82);
      fine(g, c, 60, H - 26, 15, 760, 'left');
    }
  }

  // Split: navy panel with the logo and headline; white panel with the features and QR card.
  function layoutSplit(g, spec, d, c, W, H) {
    const lo = P[d.lower];
    if (spec.format === 'wide') {
      const sx = 760; background(g, 0, 0, sx, H, c); g.fillStyle = '#FFFFFF'; g.fillRect(sx, 0, W - sx, H);
      const lh = logo(g, spec, d.logo, 60 + 140, 36, 280); kicker(g, c, 60, 36 + lh + 18, 24, 'left');
      const hy = headline(g, spec, c, 60, 36 + lh + 54, 52, 'left', sx - 100);
      features(g, spec, c, 60, hy + 20, sx - 90, 25, 12);
      const cw = 340; qrCard(g, spec, sx + (W - sx - cw) / 2, 34, cw, .82);
      fine(g, c, 60, H - 24, 14, sx - 100, 'left');
      return;
    }
    const story = spec.format === 'story', top = story ? 150 : 46;
    // measure the navy panel first: logo + kicker + headline
    const lw = story ? 380 : 380, im = spec.logos.light, lh = (lw * .86) * im.naturalHeight / im.naturalWidth + lw * .14;
    const hs = story ? 74 : 74, seam = top + lh + (story ? 34 : 26) + (story ? 44 : 40) + hs * 2.24 + (story ? 70 : 60);
    background(g, 0, 0, W, seam, c); background(g, 0, seam, W, H - seam, { ...lo, bg0: '#FFFFFF', bg1: '#EEF4FB' });
    g.fillStyle = '#1373BE'; g.fillRect(0, seam - 8, W, 8);
    const h = logo(g, spec, d.logo, W / 2, top, lw); kicker(g, c, W / 2, top + h + (story ? 34 : 26), story ? 36 : 32, 'center');
    headline(g, spec, c, W / 2, top + h + (story ? 34 : 26) + (story ? 44 : 40), hs, 'center', W - 110);
    if (story) {
      const fy = features(g, spec, lo, 110, seam + 44, 880, 34, 16);
      const ch = qrCard(g, spec, (W - 430) / 2, fy + 30, 430, 1);
      fine(g, lo, W / 2, fy + 30 + ch + 46, 23, W - 200, 'center');
    } else {
      const cw = 380, ch = qrCardH(spec, cw, .95); qrCard(g, spec, W - 60 - cw, seam - 70, cw, .95);
      features(g, spec, lo, 70, seam + 46, 560, 36, 30);
      fine(g, lo, W / 2, Math.max(seam - 70 + ch + 50, H - 46), 21, W - 140, 'center');
    }
  }

  // Big QR: the QR card is the hero; a short headline above it.
  function layoutScan(g, spec, d, c, W, H) {
    background(g, 0, 0, W, H, c);
    if (spec.format === 'wide') {
      const lh = logo(g, spec, d.logo, 60 + 170, 40, 340);
      const hy = headline(g, spec, c, 60, 40 + lh + 40, 56, 'left', 640);
      g.fillStyle = c.ink; g.font = `600 30px ${F.body}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('Point your phone camera at the code.', 60, hy + 26);
      const cw = 420, s = .9; qrCard(g, spec, W - 50 - cw, (H - qrCardH(spec, cw, s)) / 2 - 8, cw, s);
      fine(g, c, 60, H - 26, 15, 640, 'left');
      return;
    }
    const story = spec.format === 'story', top = story ? 160 : 44;
    const lh = logo(g, spec, d.logo, W / 2, top, story ? 420 : 330);
    const hy = headline(g, spec, c, W / 2, top + lh + (story ? 40 : 26), story ? 78 : 66, 'center', W - 110);
    const cw = story ? 570 : 540, s = story ? 1.3 : 1.25, cy = hy + (story ? 48 : 34);
    const ch = qrCard(g, spec, (W - cw) / 2, cy, cw, s);
    fine(g, c, W / 2, cy + ch + (story ? 54 : 44), story ? 23 : 20, W - 180, 'center');
  }

  async function draw(cv, spec) {
    await ready();
    const [W, H] = FORMATS[spec.format], d = DESIGNS[spec.theme] || DESIGNS.light, c = P[d.pal];
    cv.width = W; cv.height = H; const g = cv.getContext('2d');
    ({ std: layoutStd, split: layoutSplit, scan: layoutScan })[d.layout](g, spec, d, c, W, H);
    return cv;
  }

  window.SocialPosts = { FORMATS, DESIGNS, draw };
})();
