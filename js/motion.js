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
    groundShadow(ctx, x, y, h * (seated || pose === 'sujud' || pose === 'kneel' ? 0.24 : 0.17) * (o.lift ? Math.max(0.4, 1 - num(o.lift, 0) / (h * 2)) : 1));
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

  return {
    TAU, lerp, clamp: cl, shade, rgba, roundRect, fmt,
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
