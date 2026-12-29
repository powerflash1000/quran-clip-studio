// 🎨 موشن جرافيك بالذكاء الاصطناعي: الكود اللي الموديل كتبه بيشتغل في iframe معزول (sandbox من غير same-origin،
// ومن غير نت بالـ CSP) — مايقدرش يوصل لمفاتيحك ولا لأي حاجة في البرنامج. بيرسم على OffscreenCanvas ويرجّع صورة لكل إطار.
// المعاينة: آخر صورة جاهزة + طلب الإطار الجاي (async). التصدير: prepare(t) بيستنى الإطار بالظبط قبل الرسم.
// 🧰 kit: مكتبة رسم جاهزة ومتجرّبة (ناس، قطط، جمال، طيور، سما، جبال، مدينة، مسجد، نخل، مطر، عدّادات، رسوم بيانية)
// بتتحقن جوه الصندوق المعزول، والموديل بيركّب المشهد منها بدل ما يرسم كل حاجة من الصفر. المشاهد القديمة (من غير kit) شغالة زي ما هي.

// 🧰 المكتبة نفسها — دالة مستقلة (مابتستخدمش أي حاجة من برّه) عشان تتنسخ كنص جوه الـ iframe
export function buildKit(rand, ease) {
  const TAU = Math.PI * 2;
  const cl = x => Math.max(0, Math.min(1, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const facingOf = o => (o.facing === -1 || o.facing === 'left' ? -1 : 1);

  function shade(hex, k) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const f = c => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
    return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(c => f(c).toString(16).padStart(2, '0')).join('');
  }
  function rgba(hex, a) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return 'rgba(255,255,255,' + a + ')';
    const n = parseInt(m[1], 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  // طرف من حتتين (فخد + ساق، أو دراع + ساعد): الزوايا من الخط النازل لتحت، والموجب = لقدّام
  function limb(ctx, x, y, a1, l1, a2, l2, w, color) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(ex, ey); ctx.stroke();
    return [ex, ey];
  }
  function groundShadow(ctx, x, y, rx) {
    ctx.save(); ctx.globalAlpha *= 0.22; ctx.fillStyle = '#000000';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.2, 0, 0, TAU); ctx.fill(); ctx.restore();
  }

  // 🧍 شخص بستايل فلات (من غير ملامح وش): x,y = الأرض تحت رجليه، h = طوله بالبكسل
  function person(ctx, x, y, h, t, o) {
    o = o || {};
    const pose = o.pose || 'stand', f = facingOf(o), k = h / 100;
    const skin = o.skin || '#c98e66', top = o.color || '#3f7fa8', hair = o.hair || '#2a1c14', shoe = o.shoes || '#1d1d1d';
    const legs = o.robe ? top : (o.pants || '#2f3542');
    const seated = pose === 'sit' || pose === 'read';
    const ph = (t * num(o.speed, 1) * (pose === 'run' ? 2.6 : 1.7) + num(o.phase, 0)) * TAU;
    if (o.shadow !== false) groundShadow(ctx, x, y, h * (seated || pose === 'sujud' || pose === 'kneel' ? 0.24 : 0.17) * (o.lift ? Math.max(0.4, 1 - num(o.lift, 0) / (h * 2)) : 1));
    ctx.save(); ctx.translate(x, y - num(o.lift, 0)); ctx.scale(f * k, k);
    let hipY = seated ? -26 : -50, lean = 0;
    if (pose === 'walk') hipY -= Math.abs(Math.sin(ph)) * 1.6;
    if (pose === 'run') { hipY -= Math.abs(Math.sin(ph)) * 3.5; lean = 0.16; }
    // 🕌 وضعيات الصلاة وحركات الأكشن: زاوية الجسم (tor) + الرجلين والدراعين + ارتفاع الحوض. لو pose كائن { from, to, k } بيتمزج بين وضعيتين
    const BODY = {
      takbir: { tor: 0, L: [[0.03, 0.03], [-0.03, -0.03]], A: [[1.15, 3.0], [1.05, 2.95]] },
      qiyam: { tor: 0, L: [[0.03, 0.03], [-0.03, -0.03]], A: [[0.15, 1.75], [0.1, 1.7]] },
      ruku: { tor: Math.PI / 2 - 0.05, hip: -49, L: [[0.03, 0.03], [-0.02, -0.02]], A: [[-0.84, -0.84], [-0.8, -0.8]] },
      kneel: { tor: 0.06, hip: -11, L: [[1.12, -Math.PI / 2], [1.05, -Math.PI / 2 + 0.05]], A: [[0.9, 1.3], [0.8, 1.2]] },
      sujud: { tor: 1.95, hip: -23.5, L: [[0.35, -Math.PI / 2], [0.4, -Math.PI / 2 + 0.05]], A: [[1.3, -1.4], [1.25, -1.35]] },
      crouch: { tor: 0.5, hip: -35, L: [[1.0, -0.5], [0.85, -0.6]], A: [[-0.9, -0.6], [-1.0, -0.7]] },
      jump: { tor: 0.3, hip: -42, L: [[1.3, -0.1], [1.1, -0.3]], A: [[2.3, 2.6], [2.1, 2.4]] },
      fall: { tor: -0.5, hip: -46, L: [[0.5, 0.2], [-0.3, -0.6]], A: [[2.6, 2.9], [1.9, 2.2]] },
      sad: { tor: 0.2, head: 0.5, L: [[0.03, 0.03], [-0.03, -0.03]], A: [[0.08, 0.12], [0.04, 0.08]] },
    };
    const mixB = (a, b, k) => ({ tor: lerp(a.tor || 0, b.tor || 0, k), head: lerp(a.head || 0, b.head || 0, k), hip: lerp(a.hip ?? -50, b.hip ?? -50, k),
      L: a.L.map((l, i) => [lerp(l[0], b.L[i][0], k), lerp(l[1], b.L[i][1], k)]), A: a.A.map((l, i) => [lerp(l[0], b.A[i][0], k), lerp(l[1], b.A[i][1], k)]) });
    const STAND_B = { tor: 0, L: [[0.04, 0.04], [-0.04, -0.04]], A: [[0.06, 0.12], [-0.06, 0.02]] };
    let body = null;
    if (o.from && o.to) body = mixB(BODY[o.from] || STAND_B, BODY[o.to] || STAND_B, ease.inOut(cl(num(o.k, 0))));
    else if (BODY[pose]) body = BODY[pose];
    let tor = lean, headTilt = 0;
    if (body) { tor = body.tor || 0; headTilt = body.head || 0; hipY = body.hip ?? -50; }
    if (pose === 'climb') { // طلوع سلم: ركبة عالية وميلة لقدّام (حرّك y مع درجات السلم)
      lean = tor = 0.22; hipY = -47 - Math.abs(Math.sin(ph)) * 2;
    }
    const breath = Math.sin(t * 2.2 + num(o.phase, 0) * 3);
    const bent = Math.abs(tor) > 0.3;
    const shY = bent ? hipY - Math.cos(tor) * 30 : hipY - 30 + (seated ? 0 : breath * 0.2), shX = Math.sin(bent ? tor : lean) * 30;
    let L = [[0.04, 0.04], [-0.04, -0.04]], A;
    if (body) { L = body.L; A = body.A; }
    else if (pose === 'climb') {
      L = [0, Math.PI].map(o2 => { const c = Math.cos(ph + o2), a = Math.sin(ph + o2) * 0.5 + Math.max(0, c) * 0.45; return [a, a - 0.15 - Math.max(0, c) * 1.35]; });
      A = [0, Math.PI].map(o2 => { const a = -Math.sin(ph + o2) * 0.45; return [a, a + 0.4]; });
    } else if (pose === 'walk' || pose === 'run') {
      const amp = pose === 'run' ? 0.75 : 0.45, bend = pose === 'run' ? 1.3 : 0.75, aAmp = pose === 'run' ? 0.9 : 0.5, el = pose === 'run' ? 1.4 : 0.35;
      L = [0, Math.PI].map(o2 => { const a = Math.sin(ph + o2) * amp; return [a, a - Math.max(0, Math.cos(ph + o2)) * bend]; });
      A = [0, Math.PI].map(o2 => { const a = -Math.sin(ph + o2) * aAmp; return [a, a + el]; });
    } else if (seated) {
      L = [[1.45, 0.05], [1.6, 0]];
      A = pose === 'read' ? [[0.55, 1.75], [0.45, 1.65]] : [[0.35, 1.3], [0.25, 1.2]];
    } else if (pose === 'dua') A = [[0.5, 2.55], [0.4, 2.45]];
    else if (pose === 'wave') A = [[0.08, 0.18], [2.5 + Math.sin(t * 9) * 0.25, 3.0 + Math.sin(t * 9) * 0.3]];
    else A = [[0.06 + breath * 0.01, 0.12], [-0.06 - breath * 0.01, 0.02]];
    if (seated && o.seat !== false) {
      ctx.fillStyle = o.seatColor || '#6b4a2f';
      roundRect(ctx, -16, -26, 40, 6, 2); ctx.fill();
      ctx.fillRect(-13, -20, 4, 20); ctx.fillRect(16, -20, 4, 20);
    }
    const arm = (a, col, sk) => {
      const e = limb(ctx, shX, shY + 3, a[0], 17, a[1], 15, 6.5, col);
      ctx.fillStyle = sk; ctx.beginPath(); ctx.arc(e[0], e[1], 3.4, 0, TAU); ctx.fill();
    };
    const leg = (a, col) => {
      const e = limb(ctx, 0, hipY, a[0], 25, a[1], 24, 8.5, col);
      ctx.fillStyle = shoe; ctx.beginPath(); ctx.ellipse(e[0] + 2.5, e[1] - 0.5, 5, 2.8, 0, 0, TAU); ctx.fill();
    };
    arm(A[0], shade(top, -0.25), shade(skin, -0.18));
    leg(L[0], shade(legs, -0.25));
    leg(L[1], legs);
    ctx.fillStyle = top; ctx.beginPath();
    if (bent || (body && (pose === 'kneel' || o.to === 'kneel' || o.from === 'kneel'))) {
      // جسم مايل (ركوع/سجود/قعدة): الجسم على طول المحور، والتوب فوق الفخدين
      const ux = Math.sin(tor), uy = -Math.cos(tor), nx = -uy, ny = ux;
      ctx.moveTo(shX + nx * 9, shY + ny * 9); ctx.lineTo(shX - nx * 9, shY - ny * 9); ctx.lineTo(-nx * 9 - ux * 3, hipY - ny * 9 - uy * 3); ctx.lineTo(nx * 9 - ux * 3, hipY + ny * 9 - uy * 3); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(shX, shY, 9, 0, TAU); ctx.fill();
      if (o.robe) { ctx.strokeStyle = top; ctx.lineWidth = 15; ctx.lineCap = 'round'; for (const l of L) { ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(Math.sin(l[0]) * 24, hipY + Math.cos(l[0]) * 24); ctx.stroke(); } }
    } else {
      const bot = o.robe ? (seated ? hipY + 4 : -7) : hipY + 3, bw = o.robe ? 13 : 8;
      ctx.moveTo(shX - 9, shY); ctx.lineTo(shX + 9, shY); ctx.lineTo(bw, bot); ctx.lineTo(-bw, bot); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(shX, shY + 3, 9, Math.PI, TAU); ctx.fill();
    }
    if (pose === 'read') {
      ctx.save(); ctx.translate(shX + 19, shY + 15); ctx.rotate(-0.5);
      ctx.fillStyle = o.book || '#7a2e2e'; ctx.fillRect(-7, -5, 14, 10);
      ctx.fillStyle = '#f3ead7'; ctx.fillRect(-6, -4.2, 5.6, 8.4); ctx.fillRect(0.4, -4.2, 5.6, 8.4);
      ctx.restore();
    }
    const ht = bent || headTilt ? tor + headTilt : 0;
    let hx = shX + (pose === 'read' ? 2 : 0), hy = shY - 12 + (pose === 'read' ? 1.5 : 0);
    if (ht) { hx = shX + Math.sin(ht) * 12; hy = shY - Math.cos(ht) * 12; }
    ctx.strokeStyle = skin; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(shX, shY + 1); ctx.lineTo(hx - (ht ? Math.sin(ht) * 4 : 0), hy + (ht ? Math.cos(ht) * 4 : 4)); ctx.stroke();
    const head = o.head || 'hair';
    if (ht) { ctx.save(); ctx.translate(hx, hy); ctx.rotate(ht); ctx.translate(-hx, -hy); }
    if (head === 'hijab') {
      ctx.fillStyle = o.scarf || shade(top, 0.25);
      ctx.beginPath(); ctx.arc(hx - 0.5, hy, 10.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx - 10, hy); ctx.quadraticCurveTo(hx - 12, shY + 6, hx - 4, shY + 8); ctx.lineTo(hx + 7, shY + 6);
      ctx.quadraticCurveTo(hx + 10, hy + 6, hx + 9, hy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(hx + 3, hy + 1, 5.2, 6.6, 0, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, 8.5, 0, TAU); ctx.fill();
      if (head === 'hair') {
        ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(hx - 0.8, hy - 0.8, 8.9, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(hx - 3, hy - 1); ctx.closePath(); ctx.fill();
      } else if (head === 'cap') {
        ctx.fillStyle = o.capColor || '#f4f1ea'; ctx.beginPath(); ctx.arc(hx, hy - 2, 8.8, Math.PI, TAU); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = shade(skin, -0.12); ctx.beginPath(); ctx.arc(hx + 8.2, hy + 1.5, 1.6, 0, TAU); ctx.fill();
    }
    if (ht) ctx.restore();
    arm(A[1], top, skin);
    ctx.restore();
  }

  // 🐈 قطة: len = طولها من البوز للضهر
  function cat(ctx, x, y, len, t, o) {
    o = o || {};
    const pose = o.pose || 'walk', f = facingOf(o), col = o.color || '#d9984f', dk = shade(col, -0.3), k = len / 100;
    const ph = (t * num(o.speed, 1) * 2.2 + num(o.phase, 0)) * TAU;
    groundShadow(ctx, x, y, len * 0.42);
    ctx.save(); ctx.translate(x, y); ctx.scale(f * k, k);
    const ear = (ex, ey) => { ctx.beginPath(); ctx.moveTo(ex - 5, ey + 3); ctx.lineTo(ex, ey - 9); ctx.lineTo(ex + 5, ey + 3); ctx.closePath(); ctx.fill(); };
    const eye = (ex, ey, closed) => {
      ctx.fillStyle = '#1b2a1b';
      if (closed) ctx.fillRect(ex - 2.5, ey, 5, 1.2); else { ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, TAU); ctx.fill(); }
    };
    ctx.lineCap = 'round';
    if (pose === 'sleep') {
      const br = 1 + Math.sin(t * 2) * 0.03;
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -13 * br, 34, 13 * br, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = dk; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-32, -8); ctx.quadraticCurveTo(-10, 4, 22, -2); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(28, -12, 11, 0, TAU); ctx.fill(); ear(24, -20); ear(33, -20);
      eye(31, -12, true);
    } else if (pose === 'sit') {
      const sw = Math.sin(t * 2.5 + num(o.phase, 0)) * 6;
      ctx.strokeStyle = dk; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-14, -6); ctx.quadraticCurveTo(-30, -2 + sw * 0.3, -34 - sw, -16); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-2, -28, 18, 27, -0.15, 0, TAU); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(6, -30); ctx.lineTo(9, -2); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(6, -60, 12, 0, TAU); ctx.fill(); ear(0, -69); ear(12, -69);
      eye(11, -61, Math.sin(t * 1.3) > 0.97);
    } else {
      const sw = Math.sin(t * 3 + num(o.phase, 0)) * 8, bob = Math.abs(Math.sin(ph)) * 1.2;
      ctx.strokeStyle = dk; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-32, -42); ctx.quadraticCurveTo(-52, -50, -56 + sw * 0.4, -72 + sw); ctx.stroke();
      const leg = (lx, o2, c) => { const a = Math.sin(ph + o2) * 0.45; limb(ctx, lx, -32, a, 15, a - Math.max(0, Math.cos(ph + o2)) * 0.7, 15, 6, c); };
      leg(20, 0, dk); leg(-24, Math.PI, dk);
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -40 - bob, 34, 14, 0, 0, TAU); ctx.fill();
      leg(24, Math.PI, col); leg(-20, 0, col);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(37, -50 - bob, 12, 0, TAU); ctx.fill(); ear(32, -59 - bob); ear(43, -58 - bob);
      eye(43, -51 - bob, false);
    }
    ctx.restore();
  }

  // 🐪 جمل ماشي: h = ارتفاعه لحد الراس
  function camel(ctx, x, y, h, t, o) {
    o = o || {};
    const f = facingOf(o), col = o.color || '#c8955a', dk = shade(col, -0.25), k = h / 100;
    const ph = (t * num(o.speed, 1) * 1.1 + num(o.phase, 0)) * TAU, bob = Math.sin(ph * 2) * 1.2;
    groundShadow(ctx, x, y, h * 0.4);
    ctx.save(); ctx.translate(x, y); ctx.scale(f * k, k);
    const leg = (lx, o2, c) => { const a = Math.sin(ph + o2) * 0.35; limb(ctx, lx, -52 + bob, a, 27, a - Math.max(0, Math.cos(ph + o2)) * 0.6, 26, 6.5, c); };
    leg(22, 0, dk); leg(-22, 0, dk);
    ctx.strokeStyle = dk; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-32, -62 + bob); ctx.quadraticCurveTo(-40, -52 + bob, -37 + Math.sin(t * 2) * 2, -44 + bob); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -60 + bob, 33, 13, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-4, -72 + bob, 16, 13, 0, Math.PI, TAU); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(26, -62 + bob); ctx.quadraticCurveTo(44, -66 + bob, 40, -90 + bob); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(46, -92 + bob + Math.sin(ph) * 0.8, 10, 6, 0.15, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1e14'; ctx.beginPath(); ctx.arc(48, -94 + bob, 1.3, 0, TAU); ctx.fill();
    leg(26, Math.PI, col); leg(-18, Math.PI, col);
    ctx.restore();
  }

  // 🐦 طير بيرفرف، وسرب طيور بيعدّي الشاشة
  function bird(ctx, x, y, span, t, o) {
    o = o || {};
    const fl = Math.sin(t * num(o.flap, 7) + num(o.phase, 0) * TAU), s = span / 2;
    ctx.strokeStyle = o.color || '#1d2433'; ctx.lineWidth = Math.max(1, span * 0.07); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - s, y - fl * s * 0.45);
    ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.25 - fl * s * 0.2, x, y);
    ctx.quadraticCurveTo(x + s * 0.45, y - s * 0.25 - fl * s * 0.2, x + s, y - fl * s * 0.45);
    ctx.stroke();
  }
  function flock(ctx, W, H, t, o) {
    o = o || {};
    const n = num(o.n, 7), sp = num(o.speed, 60), sz = num(o.size, W * 0.035), y0 = num(o.y, 0.25) * H, seed = num(o.seed, 7);
    for (let i = 0; i < n; i++) {
      const r1 = rand(seed * 100 + i), r2 = rand(seed * 100 + i + 50), r3 = rand(seed * 100 + i + 90);
      const span = W * 1.4, x = ((r1 * span + t * sp * (0.7 + r2 * 0.6)) % span) - W * 0.2;
      bird(ctx, o.dir === -1 ? W - x : x, y0 + (r3 - 0.5) * H * 0.12 + Math.sin(t * 1.3 + i) * sz * 0.3, sz * (0.6 + r2 * 0.6), t, { color: o.color, phase: r3 });
    }
  }

  // 🌄 المنظر
  function sky(ctx, W, H, o) {
    o = o || {};
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, o.top || '#0b1a36'); if (o.mid) g.addColorStop(0.55, o.mid); g.addColorStop(1, o.bottom || '#e7a46a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function glow(ctx, x, y, r, color, a) {
    const c = color || '#ffe7a8', g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(c, 1)); g.addColorStop(1, rgba(c, 0));
    ctx.save(); ctx.globalAlpha *= (a == null ? 0.6 : a); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore();
  }
  function sun(ctx, x, y, r, o) {
    o = o || {}; const c = o.color || '#ffd98a';
    glow(ctx, x, y, r * num(o.glow, 4), c, 0.55);
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function moon(ctx, x, y, r, o) {
    o = o || {}; const c = o.color || '#f5efd8', ph = num(o.phase, 0.62);
    glow(ctx, x, y, r * 3.2, c, 0.35);
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (ph > 0) { ctx.fillStyle = o.sky || '#0b1a36'; ctx.beginPath(); ctx.arc(x + r * ph, y - r * 0.15, r * 0.95, 0, TAU); ctx.fill(); }
  }
  function stars(ctx, W, H, t, o) {
    o = o || {};
    const n = num(o.n, 140), hh = num(o.h, 0.6) * H, seed = num(o.seed, 3), base = ctx.globalAlpha;
    ctx.save(); ctx.fillStyle = o.color || '#ffffff';
    for (let i = 0; i < n; i++) {
      const a = rand(seed * 1000 + i), b = rand(seed * 1000 + i + 3000), c = rand(seed * 1000 + i + 6000);
      ctx.globalAlpha = base * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1 + c * 2) + c * 40)));
      const s = (0.6 + c * 1.8) * W / 1080;
      ctx.fillRect(a * W, b * hh, s * 2, s * 2);
    }
    ctx.restore();
  }
  function clouds(ctx, W, H, t, o) {
    o = o || {};
    const n = num(o.n, 5), sp = num(o.speed, 12), size = num(o.size, W * 0.16), seed = num(o.seed, 11);
    ctx.save(); ctx.fillStyle = o.color || '#ffffff'; ctx.globalAlpha *= num(o.alpha, 0.8);
    for (let i = 0; i < n; i++) {
      const r1 = rand(seed * 100 + i), r2 = rand(seed * 100 + i + 40), span = W + size * 3;
      const cx = ((r1 * span + t * sp * (0.6 + r2)) % span) - size * 1.5, cy = (num(o.y, 0.18) + (r2 - 0.5) * num(o.h, 0.2)) * H, s = size * (0.7 + r2 * 0.6);
      ctx.beginPath();
      ctx.ellipse(cx, cy, s, s * 0.32, 0, 0, TAU);
      ctx.moveTo(cx - s * 0.1 + s * 0.42, cy - s * 0.12); ctx.arc(cx - s * 0.1, cy - s * 0.12, s * 0.42, 0, TAU);
      ctx.moveTo(cx + s * 0.35 + s * 0.3, cy - s * 0.08); ctx.arc(cx + s * 0.35, cy - s * 0.08, s * 0.3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  function hills(ctx, W, H, o) {
    o = o || {};
    const y0 = num(o.y, 0.78) * H, amp = num(o.amp, 0.05) * H, seed = num(o.seed, 1), off = num(o.t, 0) * num(o.speed, 0), steps = Math.max(8, num(o.detail, 48));
    const f1 = 1 + rand(seed) * 2, f2 = 3 + rand(seed + 1) * 4, p1 = rand(seed + 2) * TAU, p2 = rand(seed + 3) * TAU;
    ctx.fillStyle = o.color || '#2c3a4f'; ctx.beginPath(); ctx.moveTo(0, H);
    for (let i = 0; i <= steps; i++) {
      const x = i / steps * W, u = (x + off) / W;
      ctx.lineTo(x, y0 - amp * (0.65 * Math.sin(u * f1 * Math.PI + p1) + 0.35 * Math.sin(u * f2 * Math.PI + p2)));
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  function ground(ctx, W, H, y, color) { ctx.fillStyle = color || '#3a2f2a'; ctx.fillRect(0, y, W, H - y); }
  function city(ctx, W, H, o) {
    o = o || {};
    const base = num(o.y, 0.8) * H, seed = num(o.seed, 5), off = num(o.t, 0) * num(o.speed, 0), n = num(o.n, 14);
    const bw = W / n * 1.1, col = o.color || '#1b2433', lit = o.lights === false ? null : (o.lights || '#ffd27a'), span = bw * (n + 2);
    for (let i = 0; i < n + 2; i++) {
      const r = rand(seed * 77 + i), r2 = rand(seed * 77 + i + 500);
      const bx = ((i * bw - off) % span + span) % span - bw, bh = H * (0.08 + r * 0.22), w = bw * (0.75 + r2 * 0.25);
      ctx.fillStyle = col; ctx.fillRect(bx, base - bh, w, bh + 1);
      if (!lit) continue;
      ctx.fillStyle = lit;
      const ww = w * 0.14, wh = ww * 1.3;
      let row = 0;
      for (let yy = base - bh + wh; yy < base - wh; yy += wh * 2.1, row++) {
        let c = 0;
        for (let xx = bx + ww; xx < bx + w - ww; xx += ww * 2, c++) if (rand(seed * 9973 + i * 401 + row * 17 + c) > 0.62) ctx.fillRect(xx, yy, ww, wh);
      }
    }
  }
  function mosque(ctx, x, y, s, o) {
    o = o || {};
    ctx.fillStyle = o.color || '#141c2b';
    ctx.fillRect(x - s * 0.55, y - s * 0.42, s * 1.1, s * 0.42);
    ctx.beginPath(); ctx.arc(x, y - s * 0.42, s * 0.3, Math.PI, TAU); ctx.fill();
    ctx.fillRect(x - s * 0.012, y - s * 0.86, s * 0.024, s * 0.16);
    ctx.beginPath(); ctx.arc(x, y - s * 0.88, s * 0.03, 0, TAU); ctx.fill();
    for (const side of [-1, 1]) {
      const mx = x + side * s * 0.72;
      ctx.fillRect(mx - s * 0.045, y - s, s * 0.09, s);
      ctx.fillRect(mx - s * 0.07, y - s * 0.78, s * 0.14, s * 0.03);
      ctx.beginPath(); ctx.moveTo(mx - s * 0.05, y - s); ctx.quadraticCurveTo(mx, y - s * 1.12, mx, y - s * 1.16);
      ctx.quadraticCurveTo(mx, y - s * 1.12, mx + s * 0.05, y - s); ctx.closePath(); ctx.fill();
    }
    if (o.lights !== false) {
      ctx.fillStyle = o.lights || '#ffcf73';
      for (let i = -2; i <= 2; i++) {
        const wx = x + i * s * 0.19;
        ctx.beginPath(); ctx.moveTo(wx - s * 0.04, y - s * 0.08); ctx.lineTo(wx - s * 0.04, y - s * 0.24);
        ctx.arc(wx, y - s * 0.24, s * 0.04, Math.PI, TAU); ctx.lineTo(wx + s * 0.04, y - s * 0.08); ctx.closePath(); ctx.fill();
      }
    }
  }
  function palm(ctx, x, y, h, t, o) {
    o = o || {};
    const sw = Math.sin(t * 1.1 + x * 0.01) * h * 0.03, tx = x + h * 0.12 + sw, ty = y - h;
    ctx.lineCap = 'round';
    ctx.strokeStyle = o.trunk || '#5a3d28'; ctx.lineWidth = h * 0.05;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + h * 0.02, y - h * 0.5, tx, ty); ctx.stroke();
    ctx.strokeStyle = o.color || '#2f5d3a'; ctx.lineWidth = h * 0.035;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.48 + Math.sin(t * 1.4 + i) * 0.05, L = h * (0.38 + (i % 2) * 0.06);
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.7 - h * 0.05, tx + Math.cos(a) * L, ty + Math.sin(a) * L * 0.55 + L * 0.35);
      ctx.stroke();
    }
  }
  function tree(ctx, x, y, h, t, o) {
    o = o || {};
    const sw = Math.sin(t * 1.2 + x * 0.013) * h * 0.02, col = o.color || '#3f7d4a';
    ctx.fillStyle = o.trunk || '#5b4030'; ctx.fillRect(x - h * 0.04, y - h * 0.5, h * 0.08, h * 0.5);
    ctx.fillStyle = shade(col, -0.15); ctx.beginPath(); ctx.arc(x - h * 0.14 + sw, y - h * 0.58, h * 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + h * 0.12 + sw, y - h * 0.62, h * 0.21, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + sw, y - h * 0.8, h * 0.22, 0, TAU); ctx.fill();
  }

  // 🌧️ الجو
  function rain(ctx, W, H, t, o) {
    o = o || {};
    const n = num(o.n, 160), sp = num(o.speed, 1.6) * H, len = num(o.len, 0.03) * H, ang = num(o.angle, 0.18);
    ctx.save(); ctx.strokeStyle = o.color || 'rgba(200,220,255,0.45)'; ctx.lineWidth = Math.max(1, W / 900); ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x0 = rand(i + 7000) * W * 1.2 - W * 0.1, yy = ((rand(i + 9000) * H + t * sp * (0.8 + rand(i + 9500) * 0.4)) % (H + len)) - len;
      const xx = x0 - yy * ang * 0.3;
      ctx.moveTo(xx, yy); ctx.lineTo(xx - len * ang, yy + len);
    }
    ctx.stroke(); ctx.restore();
  }
  function particles(ctx, W, H, t, o) {
    o = o || {};
    const n = num(o.n, 60), seed = num(o.seed, 21), rise = num(o.rise, 0.04) * H, size = num(o.size, W * 0.004), drift = num(o.drift, 0.02) * W, base = ctx.globalAlpha;
    ctx.save(); ctx.fillStyle = o.color || '#ffe9b0';
    for (let i = 0; i < n; i++) {
      const a = rand(seed * 1000 + i), b = rand(seed * 1000 + i + 400), c = rand(seed * 1000 + i + 800);
      const yy = (((b * H - t * rise * (0.5 + c)) % H) + H) % H, xx = a * W + Math.sin(t * (0.5 + c) + i) * drift;
      ctx.globalAlpha = base * num(o.alpha, 0.8) * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2 + i)));
      ctx.beginPath(); ctx.arc(xx, yy, size * (0.5 + c), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function vignette(ctx, W, H, a) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (a == null ? 0.55 : a) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // لوحة غامقة خفيفة ورا مكان الآية/الدعاء عشان الكلام يتقري
  function textPanel(ctx, info, o) {
    o = o || {};
    const r = info && info.text; if (!r) return;
    const pad = num(o.pad, r.w * 0.04);
    ctx.save(); ctx.globalAlpha *= num(o.alpha, 0.35); ctx.fillStyle = o.color || '#000000';
    roundRect(ctx, r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2, num(o.radius, r.w * 0.05)); ctx.fill(); ctx.restore();
  }

  // 🔢 أرقام وبيانات
  const AR = '٠١٢٣٤٥٦٧٨٩';
  function fmt(n, o) {
    o = o || {};
    const ar = o.digits === 'ar', parts = Math.abs(num(n, 0)).toFixed(num(o.decimals, 0)).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ar ? '٬' : ',');
    const s = (n < 0 ? '-' : '') + parts.join(ar ? '٫' : '.');
    return ar ? s.replace(/\d/g, c => AR[c]) : s;
  }
  const font = (o, size) => (o.weight || 'bold') + ' ' + Math.round(size) + 'px ' + (o.font || 'sans-serif');
  function counter(ctx, x, y, from, to, p, o) {
    o = o || {};
    const q = cl(p), v = from + (to - from) * ease.out(q), shown = num(o.decimals, 0) ? v : Math.round(v);
    const pop = o.pop === false ? 1 : 0.6 + 0.4 * ease.back(cl(q * 4));
    ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
    ctx.font = font(o, num(o.size, 120)); ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = o.color || '#ffffff'; ctx.fillText((o.prefix || '') + fmt(shown, o) + (o.suffix || ''), 0, 0);
    ctx.restore();
    return shown;
  }
  function label(ctx, text, x, y, o) {
    o = o || {};
    const size = num(o.size, 64), s = String(text);
    ctx.save(); ctx.globalAlpha *= num(o.alpha, 1); ctx.font = font(o, size); ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
    if (o.bg) {
      const w = ctx.measureText(s).width, pad = num(o.pad, size * 0.4), ax = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2;
      ctx.fillStyle = o.bg; roundRect(ctx, ax - pad, y - size * 0.7, w + pad * 2, size * 1.4, size * 0.7); ctx.fill();
    }
    ctx.fillStyle = o.color || '#ffffff'; ctx.fillText(s, x, y);
    ctx.restore();
  }
  function bar(ctx, x, y, w, h, p, o) {
    o = o || {};
    const r = num(o.radius, h / 2), fw = w * ease.out(cl(p));
    ctx.fillStyle = o.bg || 'rgba(255,255,255,0.18)'; roundRect(ctx, x, y, w, h, r); ctx.fill();
    if (fw > 0.5) { ctx.fillStyle = o.color || '#f4c95d'; roundRect(ctx, x, y, fw, h, Math.min(r, fw / 2)); ctx.fill(); }
  }
  function ring(ctx, x, y, r, p, o) {
    o = o || {};
    const q = ease.out(cl(p));
    ctx.save(); ctx.lineWidth = num(o.width, r * 0.16); ctx.lineCap = 'round';
    ctx.strokeStyle = o.bg || 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    if (q > 0) { ctx.strokeStyle = o.color || '#f4c95d'; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + q * TAU); ctx.stroke(); }
    ctx.restore();
  }
  function barChart(ctx, x, y, w, h, values, p, o) {
    o = o || {};
    const vals = (values || []).map(v => num(Number(v), 0)), n = vals.length;
    if (!n) return;
    const max = Math.max(1e-9, ...vals.map(Math.abs)), gap = w / n * 0.25, bw = w / n - gap;
    const cols = o.colors || ['#f4c95d', '#5dc8f4', '#f47b5d', '#7bf45d', '#c05df4'];
    if (o.bg) { ctx.fillStyle = o.bg; ctx.fillRect(x, y, w, h); }
    for (let i = 0; i < n; i++) {
      const q = ease.out(cl(p * (n + 1) - i)), bh = h * Math.abs(vals[i]) / max * q, bx = x + i * (bw + gap) + gap / 2, fs = Math.max(10, bw * 0.32);
      ctx.fillStyle = cols[i % cols.length]; roundRect(ctx, bx, y + h - bh, bw, bh, Math.min(bw * 0.18, bh / 2)); ctx.fill();
      if (o.showValues !== false && q > 0.05) {
        ctx.font = font(o, fs); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = o.valueColor || '#ffffff';
        ctx.fillText(fmt(vals[i] * q, { digits: o.digits, decimals: num(o.decimals, 0) }), bx + bw / 2, y + h - bh - fs * 0.2);
      }
      if (o.labels && o.labels[i] != null) {
        ctx.font = font({ weight: 'normal', font: o.font }, fs * 0.8); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = o.labelColor || 'rgba(255,255,255,0.8)';
        ctx.fillText(String(o.labels[i]), bx + bw / 2, y + h + fs * 0.25);
      }
    }
  }

  // 🎥 حركة وكاميرا وتوقيت
  function camera(ctx, W, H, o) {
    o = o || {}; const z = num(o.zoom, 1);
    ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2 - num(o.x, 0), -H / 2 - num(o.y, 0));
  }
  function across(t, o) {
    o = o || {};
    const from = num(o.from, -200), to = num(o.to, 1300), d = Math.abs(to - from) || 1;
    const v = ((t * num(o.speed, 150) + num(o.offset, 0)) % d + d) % d;
    return from + Math.sign(to - from || 1) * v;
  }
  function fade(info, i, edge) {
    if (!info || info.seg !== i) return 0;
    const e = num(edge, 0.12);
    return cl(Math.min(info.segP / e, (1 - info.segP) / e));
  }

  // ===== 📰 ورق مقصوص (ستايل الشرح / stop-motion) =====
  // ملمس الورق: بلاطة حبيبات بتتعمل مرة واحدة وتتكرر (Pattern)
  let grainTile = null;
  function paperBg(ctx, W, H, o) {
    o = o || {};
    ctx.fillStyle = o.color || '#efe6d4'; ctx.fillRect(0, 0, W, H);
    if (!grainTile && typeof OffscreenCanvas !== 'undefined') {
      grainTile = new OffscreenCanvas(256, 256); const g = grainTile.getContext('2d');
      for (let i = 0; i < 2600; i++) { g.fillStyle = rand(i) > 0.5 ? 'rgba(60,45,20,' + (0.05 + rand(i + 9e3) * 0.08) + ')' : 'rgba(255,255,255,' + (0.06 + rand(i + 7e3) * 0.08) + ')'; const r = 0.6 + rand(i + 3e3) * 1.4; g.fillRect(rand(i + 1e3) * 256, rand(i + 2e3) * 256, r, r); }
      g.strokeStyle = 'rgba(80,60,30,0.07)'; g.lineWidth = 0.8;
      for (let i = 0; i < 90; i++) { const x = rand(i + 4e3) * 256, y = rand(i + 5e3) * 256, a = rand(i + 6e3) * TAU, L = 6 + rand(i + 8e3) * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
    }
    if (grainTile) { ctx.save(); ctx.globalAlpha *= num(o.grain, 1); ctx.fillStyle = ctx.createPattern(grainTile, 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (o.vignette !== false) vignette(ctx, W, H, num(o.vignette, 0.25));
  }
  // ⏱️ حركة متقطّعة زي الـ stop-motion: الوقت بيتحرك ١٢ مرة في الثانية بس
  const boil = (t, fps) => Math.floor(t * num(fps, 12)) / num(fps, 12);
  // رعشة ثابتة لكل عنصر في كل «فريم ورق» (بكسل)
  const jitter = (i, t, amp, fps) => (rand(i * 977 + Math.floor(t * num(fps, 12))) - 0.5) * 2 * num(amp, 2);
  // ✂️ أي رسمة ← قصاصة ورق: حافة بيضا حواليها + ضل ناعم. box = {x,y,w,h} المكان اللي الرسمة جواه، draw(ctx) بترسم بإحداثيات الشاشة العادية
  let cutA = null, cutB = null;
  function cutout(ctx, box, draw, o) {
    o = o || {};
    const border = num(o.border, Math.max(3, box.h * 0.025)), pad = Math.ceil(border * 2 + 4);
    const w = Math.ceil(box.w + pad * 2), h = Math.ceil(box.h + pad * 2);
    if (typeof OffscreenCanvas === 'undefined' || w < 2 || h < 2 || w * h > 4e6) { draw(ctx); return; }
    if (!cutA || cutA.width < w || cutA.height < h) { cutA = new OffscreenCanvas(Math.max(w, cutA ? cutA.width : 0), Math.max(h, cutA ? cutA.height : 0)); cutB = new OffscreenCanvas(cutA.width, cutA.height); }
    const a = cutA.getContext('2d'), b2 = cutB.getContext('2d');
    a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, w, h); a.translate(pad - box.x, pad - box.y); draw(a); a.setTransform(1, 0, 0, 1, 0, 0);
    // الحافة: نفس الشكل أبيض ومزقوق في ٨ اتجاهات
    b2.setTransform(1, 0, 0, 1, 0, 0); b2.clearRect(0, 0, w, h);
    for (let k = 0; k < 8; k++) { const an = k / 8 * TAU; b2.drawImage(cutA, 0, 0, w, h, Math.cos(an) * border, Math.sin(an) * border, w, h); }
    b2.drawImage(cutA, 0, 0, w, h, 0, 0, w, h);
    b2.globalCompositeOperation = 'source-in'; b2.fillStyle = o.edge || '#fbf8f1'; b2.fillRect(0, 0, w, h); b2.globalCompositeOperation = 'source-over';
    const dx = box.x - pad, dy = box.y - pad;
    ctx.save();
    if (o.shadow !== false) { ctx.shadowColor = o.shadowColor || 'rgba(0,0,0,0.32)'; ctx.shadowBlur = num(o.shadow, Math.max(6, box.h * 0.04)); ctx.shadowOffsetY = Math.max(2, box.h * 0.015); ctx.shadowOffsetX = Math.max(1, box.h * 0.006); }
    ctx.drawImage(cutB, 0, 0, w, h, dx, dy, w, h);
    ctx.restore();
    ctx.drawImage(cutA, 0, 0, w, h, dx, dy, w, h);
  }
  // 🧍 شخص ورق: kit.person جوه قصاصة، بحركة stop-motion
  function paperPerson(ctx, x, y, h, t, o) {
    o = o || {};
    const tt = boil(t, o.fps);
    cutout(ctx, { x: x - h * 0.55, y: y - h * 1.12, w: h * 1.1, h: h * 1.16 }, c => person(c, x, y, h, tt, Object.assign({}, o, { shadow: false })), o);
  }
  // 📄 ورقة متقطّعة الأطراف (مكان كلام أو قصاصة)، rot بالراديان
  function torn(ctx, x, y, w, h, o) {
    o = o || {};
    const amp = num(o.amp, Math.max(2, Math.min(w, h) * 0.02)), seed = num(o.seed, 1), edges = o.edges || 'tblr', step = Math.max(5, amp * 1.6);
    const pts = [];
    const side = (x0, y0, x1, y1, on, k) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / step)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L; for (let i = 0; i < n; i++) { const d = on ? (rand(seed * 131 + k * 1009 + i) - 0.5) * 2 * amp : 0; pts.push([x0 + (x1 - x0) * i / n + nx * d, y0 + (y1 - y0) * i / n + ny * d]); } };
    side(0, 0, w, 0, edges.includes('t'), 1); side(w, 0, w, h, edges.includes('r'), 2); side(w, h, 0, h, edges.includes('b'), 3); side(0, h, 0, 0, edges.includes('l'), 4);
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(num(o.rot, 0)); ctx.translate(-w / 2, -h / 2);
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
    if (o.shadow !== false) { ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = num(o.shadow, 14); ctx.shadowOffsetY = 5; }
    ctx.fillStyle = o.color || '#f7f3ea'; ctx.fill();
    ctx.shadowColor = 'transparent';
    if (o.lines) { ctx.clip(); ctx.fillStyle = o.lineColor || 'rgba(60,58,52,0.35)'; for (let ly = h * 0.12, i = 0; ly < h * 0.92; ly += Math.max(8, h * 0.05), i++) { const lw = (i % 6 === 5 ? 0.45 : 0.82 + rand(seed * 7 + i) * 0.12) * w * 0.84; ctx.fillRect(w * 0.08 + (w * 0.84 - lw), ly, lw, Math.max(2, h * 0.012)); } }
    ctx.restore();
  }
  // 🩹 شريط لزق
  function tape(ctx, x, y, w, o) {
    o = o || {};
    const h = num(o.h, Math.max(10, w * 0.22));
    torn(ctx, x - w / 2, y - h / 2, w, h, { rot: num(o.rot, 0), color: o.color || 'rgba(236,226,196,0.8)', edges: 'lr', amp: h * 0.1, shadow: false, seed: num(o.seed, 3) });
  }
  // 🔴 نقط طباعة (هافتون) جوه مستطيل: كثافة من 0 لـ 1 (رقم أو function(x,y) بنسب 0..1)
  function halftone(ctx, x, y, w, h, o) {
    o = o || {};
    const cell = num(o.cell, 10), dens = o.density == null ? 0.5 : o.density;
    ctx.save(); ctx.fillStyle = o.color || '#1e1d22';
    let n = 0;
    for (let yy = 0; yy < h && n < 5000; yy += cell) for (let xx = (yy / cell) % 2 ? cell / 2 : 0; xx < w && n < 5000; xx += cell, n++) {
      const d = typeof dens === 'function' ? dens(xx / w, yy / h) : dens, r = cell * 0.62 * Math.sqrt(cl(d));
      if (r > 0.3) { ctx.beginPath(); ctx.arc(x + xx, y + yy, r, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }
  // ✍️ دايرة أو سهم بالقلم (بيترعشوا مع boil)
  function scribble(ctx, kind, x, y, w, h, t, o) {
    o = o || {};
    const sd = Math.floor(t * num(o.fps, 8)) * 31 + num(o.seed, 1), j = i => (rand(sd + i) - 0.5) * num(o.wobble, Math.max(3, h * 0.04));
    ctx.save(); ctx.strokeStyle = o.color || '#e0352b'; ctx.lineWidth = num(o.width, Math.max(4, h * 0.05)); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const p = cl(num(o.p, 1));
    ctx.beginPath();
    if (kind === 'arrow') {
      const n = 18, m = Math.max(2, Math.round(n * p));
      for (let i = 0; i <= m; i++) { const k = i / n; ctx[i ? 'lineTo' : 'moveTo'](x + w * k + j(i), y + h * k - Math.sin(k * Math.PI) * h * 0.35 + j(i + 50)); }
      ctx.stroke();
      if (p >= 1) { const ex = x + w, ey = y + h, an = Math.atan2(h * 1.3, w), hl = Math.max(14, Math.hypot(w, h) * 0.12); ctx.beginPath(); ctx.moveTo(ex - Math.cos(an - 0.5) * hl, ey - Math.sin(an - 0.5) * hl); ctx.lineTo(ex, ey); ctx.lineTo(ex - Math.cos(an + 0.5) * hl, ey - Math.sin(an + 0.5) * hl); ctx.stroke(); }
    } else if (kind === 'underline') {
      const m = Math.max(2, Math.round(14 * p));
      for (let i = 0; i <= m; i++) ctx[i ? 'lineTo' : 'moveTo'](x + w * i / 14 + j(i), y + Math.sin(i) * h * 0.1 + j(i + 9));
      ctx.stroke();
    } else {
      const n = 44, m = Math.max(2, Math.round(n * p));
      for (let i = 0; i <= m; i++) { const a = -0.5 + i / n * (TAU + 0.5); ctx[i ? 'lineTo' : 'moveTo'](x + w / 2 + Math.cos(a) * w / 2 + j(i), y + h / 2 + Math.sin(a) * h / 2 + j(i + 70)); }
      ctx.stroke();
    }
    ctx.restore();
  }

  // 🖊️ رسم على السبورة: خطوط بتترسم واحد ورا التاني بقلم واحد. strokes = [[[x,y],…] أو {pts,color,width}], p من 0 لـ 1
  function sketch(ctx, strokes, p, o) {
    o = o || {};
    const list = (strokes || []).map(s => (Array.isArray(s) ? { pts: s } : s)).filter(s => s && s.pts && s.pts.length > 1);
    const lens = list.map(s => s.pts.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - s.pts[i - 1][0], q[1] - s.pts[i - 1][1]) : 0), 0));
    let left = lens.reduce((a, b) => a + b, 0) * cl(p), tip = null;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let k = 0; k < list.length && left > 0; k++) {
      const s = list[k], w = num(o.wobble, 2);
      const at = i => [s.pts[i][0] + (rand(k * 997 + i) - 0.5) * w, s.pts[i][1] + (rand(k * 991 + i + 13) - 0.5) * w];
      ctx.strokeStyle = s.color || o.color || '#1b1b1b'; ctx.lineWidth = s.width || num(o.width, 7);
      ctx.beginPath(); ctx.moveTo(...at(0));
      for (let i = 1; i < s.pts.length && left > 0; i++) {
        const [x0, y0] = at(i - 1), [x1, y1] = at(i), d = Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]) || 1, f = Math.min(1, left / d);
        const end = [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
        ctx.lineTo(...end); left -= d;
        if (left <= 0) tip = end;
      }
      ctx.stroke();
    }
    if (tip && o.pen !== false) {
      ctx.translate(tip[0], tip[1]); ctx.rotate(0.62);
      ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, -28); ctx.lineTo(-13, -28); ctx.fill();
      ctx.fillStyle = o.penColor || '#2f6fd6'; ctx.fillRect(-13, -170, 26, 142);
    }
    ctx.restore();
  }
  // أشكال جاهزة للرسم (بترجّع نقط)
  const line = (...v) => { const out = []; for (let i = 0; i + 3 < v.length; i += 2) { const n = Math.max(2, Math.round(Math.hypot(v[i + 2] - v[i], v[i + 3] - v[i + 1]) / 14)); for (let k = i ? 1 : 0; k <= n; k++) out.push([v[i] + (v[i + 2] - v[i]) * k / n, v[i + 1] + (v[i + 3] - v[i + 1]) * k / n]); } return out; };
  const oval = (x, y, rx, ry = rx, a0 = -1.6, a1 = a0 + TAU + 0.2) => Array.from({ length: 40 }, (_, i) => { const a = a0 + (a1 - a0) * i / 39; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
  // رجل عصاية: x,y = مركز الراس، r = نص قطرها، mood: 1 مبسوط / -1 زعلان
  const stickman = (x, y, r, mood = 1) => [
    oval(x, y, r), line(x - r * 0.36, y - r * 0.2, x - r * 0.3, y - r * 0.18), line(x + r * 0.3, y - r * 0.2, x + r * 0.36, y - r * 0.18),
    mood < 0 ? oval(x, y + r * 0.55, r * 0.36, r * 0.22, 3.5, 5.9) : oval(x, y + r * 0.2, r * 0.4, r * 0.28, 0.6, 2.5),
    line(x, y + r, x, y + r * 3.4), line(x - r * 1.25, y + r * 2.6, x, y + r * 1.55, x + r * 1.25, y + r * 2.55), line(x - r, y + r * 5.2, x, y + r * 3.4, x + r * 1.1, y + r * 5.2),
  ];

  return {
    sketch, line, oval, stickman,
    TAU, lerp, clamp: cl, shade, rgba, roundRect, fmt,
    paperBg, boil, jitter, cutout, paperPerson, torn, tape, halftone, scribble,
    person, cat, camel, bird, flock,
    sky, sun, moon, stars, clouds, hills, ground, city, mosque, palm, tree,
    rain, particles, glow, vignette, textPanel,
    counter, label, bar, ring, barChart,
    camera, across, fade,
  };
}

export const SANDBOX = `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'">
<script>
let fn = null, cv = null, g = null;
const rand = n => { let x = (Math.floor(n) + 1) * 2654435761 >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; x = Math.imul(x, 3266489917) >>> 0; x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const clamp = x => Math.max(0, Math.min(1, x));
const ease = { clamp, in: x => clamp(x) ** 2, out: x => 1 - (1 - clamp(x)) ** 2, inOut: x => { x = clamp(x); return x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; }, back: x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; } };
const kit = (${buildKit.toString()})(rand, ease);
onmessage = e => {
  const m = e.data || {};
  if (m.type === 'load') {
    try { fn = new Function('ctx', 'W', 'H', 't', 'info', 'rand', 'ease', 'kit', '"use strict";' + m.code); parent.postMessage({ type: 'loaded', id: m.id }, '*'); }
    catch (err) { fn = null; parent.postMessage({ type: 'loaded', id: m.id, error: String(err && err.message || err) }, '*'); }
  } else if (m.type === 'frame') {
    try {
      if (!fn) throw new Error('no scene');
      if (!cv || cv.width !== m.W || cv.height !== m.H) { cv = new OffscreenCanvas(m.W, m.H); g = cv.getContext('2d'); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.shadowBlur = 0; g.filter = 'none';
      g.clearRect(0, 0, m.W, m.H);
      g.save(); fn(g, m.W, m.H, m.t, m.info, rand, ease, kit); g.restore();
      const bmp = cv.transferToImageBitmap();
      parent.postMessage({ type: 'frame', id: m.id, bmp }, '*', [bmp]);
    } catch (err) { parent.postMessage({ type: 'frame', id: m.id, error: String(err && err.message || err) }, '*'); }
  }
};
<\/script>`;

let frame = null, loadedCode = null, seq = 0;
const waiters = new Map();
let last = null;          // { bmp, t, W, H }
let inflight = false, wanted = null;
let segStarts = [], totalDur = 0;
export let lastError = '';
let onReady = null; // المعاينة بتتعاد لما إطار جديد يجهز
export const setOnReady = fn => { onReady = fn; };

function ensureFrame() {
  if (frame && frame.isConnected) return frame;
  frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10px;top:-10px;border:0;opacity:0;pointer-events:none';
  frame.srcdoc = SANDBOX;
  document.body.appendChild(frame);
  return frame;
}
addEventListener('message', e => {
  if (!frame || e.source !== frame.contentWindow) return;
  const m = e.data || {};
  const w = waiters.get(m.id);
  if (w) { waiters.delete(m.id); clearTimeout(w.to); w.res(m); }
});
function call(msg, ms = 4000) {
  const f = ensureFrame();
  const id = ++seq;
  return new Promise(res => {
    const to = setTimeout(() => { waiters.delete(id); res({ id, error: 'الإطار خد وقت طويل (الكود تقيل أو فيه لفّة مالهاش آخر)' }); }, ms);
    waiters.set(id, { res, to });
    const send = () => f.contentWindow.postMessage({ ...msg, id }, '*');
    if (f.dataset.ok) send(); else f.addEventListener('load', () => { f.dataset.ok = '1'; send(); }, { once: true });
  });
}

// تحميل كود مشهد — بيرجّع '' لو تمام أو رسالة الغلط
export async function load(code) {
  if (!code) { loadedCode = null; last = null; return 'مفيش كود'; }
  if (code === loadedCode) return lastError;
  last = null;
  const r = await call({ type: 'load', code });
  loadedCode = code;
  lastError = r.error || '';
  return lastError;
}
export const hasScene = () => !!loadedCode && !lastError;

// توقيت الكروت (بدايات الجمل) عشان المشهد يتطور جملة بجملة
export function setTimeline(starts, dur) { segStarts = (starts || []).slice(); totalDur = dur || 0; }
export function infoAt(t, W, H, dur = totalDur) {
  const D = dur || totalDur || 10;
  let seg = 0;
  for (let i = 0; i < segStarts.length; i++) if (segStarts[i] <= t + 1e-6) seg = i;
  const s0 = segStarts[seg] ?? 0, s1 = segStarts[seg + 1] ?? D;
  return { dur: D, p: Math.max(0, Math.min(1, t / D)), seg, segCount: Math.max(1, segStarts.length), segP: Math.max(0, Math.min(1, (t - s0) / Math.max(0.01, s1 - s0))), segStarts: segStarts.slice(), text: { x: W * 0.06, y: H * 0.2, w: W * 0.88, h: H * 0.45 } };
}

// إطار بالظبط (للتصدير والاختبار)
export async function render(t, W, H, dur) {
  if (!hasScene()) return null;
  const r = await call({ type: 'frame', t, W, H, info: infoAt(t, W, H, dur) });
  if (r.error) { lastError = r.error; return null; }
  if (last?.bmp && last.bmp !== r.bmp) last.bmp.close?.();
  last = { bmp: r.bmp, t, W, H };
  return r.bmp;
}
export const prepare = render;

// المعاينة: نرسم آخر صورة جاهزة ونطلب الإطار المطلوب في الخلفية — بيرجع true لو رسم حاجة
export function draw(ctx, W, H, t) {
  if (!hasScene()) return false;
  const want = Math.max(0, t || 0);
  if (!last || Math.abs(last.t - want) > 1 / 60 || last.W !== W || last.H !== H) request(want, W, H);
  if (!last?.bmp) return false;
  ctx.drawImage(last.bmp, 0, 0, W, H);
  return true;
}
function request(t, W, H) {
  wanted = { t, W, H };
  if (inflight) return;
  inflight = true;
  const go = async () => {
    const w = wanted; wanted = null;
    const changed = !last || Math.abs(last.t - w.t) > 1 / 60 || last.W !== w.W || last.H !== w.H;
    if (changed) await render(w.t, w.W, w.H);
    if (wanted) return go();
    inflight = false;
    if (changed) onReady?.();
  };
  go();
}

// فحص سريع: ٣ إطارات (أول/نص/آخر) — '' لو تمام
export async function selfTest(W = 270, H = 480, dur = 10) {
  for (const t of [0, dur / 2, dur * 0.95]) {
    const b = await render(t, W, H, dur);
    if (!b) return lastError || 'المشهد مارسمش حاجة';
  }
  return '';
}
