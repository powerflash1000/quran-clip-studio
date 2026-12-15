// 🧍 مكتبة شخصيات جاهزة للموشن (بتتحقن جوه الـ sandbox بـ toString): ناس وقطط وكلاب وعصافير، مرسومين سيلويت ناعم بحركة طبيعية.
// الموديل بيكتب: rig.person(ctx, x, groundY, h, rig.walk(t * 4), { color, robe: true }) بدل ما يرسم بني آدم من الصفر.
// ⚠️ الدالة دي بتتنسخ كنص للـ iframe: ممنوع تستخدم أي حاجة من برّاها (imports أو متغيرات عامة).
export function rigLib() {
  const PI = Math.PI, lerp = (a, b, u) => a + (b - a) * u;
  const clamp01 = x => Math.max(0, Math.min(1, x));
  // الوضعيات: زوايا «عالمية» (0 = لتحت، موجب = لقدّام). torso: 0 = واقف، PI/2 = راكع
  const P = o => Object.assign({ torso: 0.04, head: 0, thL: 0.02, shL: 0, thR: -0.02, shR: -0.02, armL: 0.06, foreL: 0.16, armR: -0.04, foreR: 0.1, ftL: PI / 2, ftR: PI / 2 }, o);
  const POSES = {
    stand: P({}),
    takbir: P({ armL: 0.35, foreL: 2.95, armR: 0.3, foreR: 2.9 }),
    qiyam: P({ armL: 0.12, foreL: 1.75, armR: 0.08, foreR: 1.7 }),
    ruku: P({ torso: PI / 2 - 0.05, thL: -0.08, shL: -0.08, thR: -0.1, shR: -0.1, armL: -0.72, foreL: -0.78, armR: -0.78, foreR: -0.84 }),
    kneel: P({ torso: 0.2, thL: 0.25, shL: -PI / 2 + 0.05, thR: 0.3, shR: -PI / 2 + 0.1, ftL: 0.2, ftR: 0.2, armL: 0.2, foreL: 0.3, armR: 0.15, foreR: 0.25 }),
    sujud: P({ torso: 2.02, thL: 0.32, shL: -PI / 2 + 0.02, thR: 0.38, shR: -PI / 2 + 0.06, ftL: 0.15, ftR: 0.15, armL: 1.15, foreL: 1.55, armR: 1.05, foreR: 1.5 }),
    sit: P({ torso: 0.1, thL: PI / 2 - 0.05, shL: -0.05, thR: PI / 2, shR: 0, armL: 0.5, foreL: 1.2, armR: 0.45, foreR: 1.15 }),
    dua: P({ torso: 0.05, armL: 0.5, foreL: 2.3, armR: 0.45, foreR: 2.25, head: -0.15 }),
    crouch: P({ torso: 0.55, thL: 1.05, shL: -0.45, thR: 0.9, shR: -0.55, armL: -0.9, foreL: -0.6, armR: -1, foreR: -0.7 }),
    jump: P({ torso: 0.35, thL: 1.55, shL: -0.15, thR: 1.3, shR: -0.35, armL: 2.3, foreL: 2.6, armR: 2.1, foreR: 2.4, ftL: 1.2, ftR: 1.1 }),
    fall: P({ torso: -0.6, thL: 0.6, shL: 0.2, thR: -0.3, shR: -0.6, armL: 2.6, foreL: 2.9, armR: 1.9, foreR: 2.2 }),
    lie: P({ torso: PI / 2, thL: PI / 2, shL: PI / 2, thR: PI / 2, shR: PI / 2, armL: PI / 2 + 0.2, foreL: PI / 2 + 0.2, armR: PI / 2, foreR: PI / 2, ftL: PI, ftR: PI }),
    reach: P({ torso: 0.15, armL: 2.2, foreL: 2.5, armR: 2.0, foreR: 2.3 }),
    sad: P({ torso: 0.35, head: 0.5, armL: 0.1, foreL: 0.15, armR: 0.05, foreR: 0.1 }),
  };
  const mix = (a, b, u) => { const o = {}; u = clamp01(u); for (const k in a) o[k] = lerp(a[k], b[k] ?? a[k], u); return o; };
  // مشي/جري/طلوع سلم: phase بيزيد مع الوقت (مثلًا t * 4)
  function gait(p, { stride = 0.42, lift = 0.75, lean = 0.09, arms = 0.38 } = {}) {
    const s = Math.sin(p), c = Math.cos(p);
    const bendL = 0.1 + lift * Math.pow(Math.max(0, c), 1.4), bendR = 0.1 + lift * Math.pow(Math.max(0, -c), 1.4);
    const thL = stride * s, thR = -stride * s;
    return P({ torso: lean, thL, shL: thL - bendL, thR, shR: thR - bendR, armL: -arms * s, foreL: -arms * s + 0.35, armR: arms * s, foreR: arms * s + 0.35, ftL: PI / 2 - 0.2 * Math.max(0, -s), ftR: PI / 2 - 0.2 * Math.max(0, s) });
  }
  const walk = p => gait(p);
  const run = p => gait(p, { stride: 0.75, lift: 1.5, lean: 0.3, arms: 0.9 });
  const climb = p => gait(p, { stride: 0.5, lift: 1.3, lean: 0.22 });
  const pose = (name, phase = 0) => name === 'walk' ? walk(phase) : name === 'run' ? run(phase) : name === 'climb' ? climb(phase) : (POSES[name] || POSES.stand);

  const dn = (a, l) => [Math.sin(a) * l, Math.cos(a) * l];
  // person: x = الحوض أفقيًا، groundY = الأرض، h = طول الشخص بالبكسل. البوز اسم أو كائن.
  function person(ctx, x, groundY, h, ps = 'stand', o = {}) {
    const p = typeof ps === 'string' ? pose(ps, o.phase || 0) : ps;
    const k = h / 380, L = { th: 95 * k, sh: 95 * k, torso: 125 * k, neck: 16 * k, head: 27 * k, arm: 72 * k, fore: 66 * k, foot: 30 * k };
    const f = o.facing === -1 ? -1 : 1, col = o.color || '#0b0a10', far = o.far || col;
    const j = { hip: [0, 0] }, tu = [Math.sin(p.torso), -Math.cos(p.torso)];
    j.sho = [tu[0] * L.torso, tu[1] * L.torso];
    const ha = p.torso + (p.head || 0), hu = [Math.sin(ha), -Math.cos(ha)];
    j.neck = [j.sho[0] + hu[0] * L.neck, j.sho[1] + hu[1] * L.neck];
    j.head = [j.neck[0] + hu[0] * L.head, j.neck[1] + hu[1] * L.head];
    for (const s of ['L', 'R']) {
      const kn = dn(p['th' + s], L.th), an = dn(p['sh' + s], L.sh), ft = dn(p['ft' + s], L.foot);
      j['knee' + s] = kn; j['ank' + s] = [kn[0] + an[0], kn[1] + an[1]]; j['toe' + s] = [j['ank' + s][0] + ft[0], j['ank' + s][1] + ft[1]];
      const e = dn(p['arm' + s], L.arm), hd = dn(p['fore' + s], L.fore);
      j['elb' + s] = [j.sho[0] + e[0], j.sho[1] + e[1]]; j['hand' + s] = [j['elb' + s][0] + hd[0], j['elb' + s][1] + hd[1]];
    }
    // نركّبه على الأرض: أوطى نقطة بتلمس groundY
    let low = -1e9;
    for (const n of ['toeL', 'toeR', 'ankL', 'ankR', 'kneeL', 'kneeR', 'handL', 'handR']) low = Math.max(low, j[n][1]);
    low = Math.max(low, j.head[1] + L.head);
    const oy = groundY - low - (o.lift || 0);
    const pt = n => [x + f * j[n][0], oy + j[n][1]];
    const seg = (names, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); names.forEach((n, i) => { const q = pt(n); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); };
    ctx.save();
    if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, groundY, 55 * k, 7 * k, 0, 0, 2 * PI); ctx.fill(); }
    seg(['sho', 'elbL', 'handL'], 20 * k, far);
    seg(['hip', 'kneeL', 'ankL', 'toeL'], 26 * k, far);
    // الجسم (ولو robe: توب/عباية لحد الركبة أو الرجل)
    const hp = pt('hip'), sp = pt('sho'), nx = -(sp[1] - hp[1]), ny = sp[0] - hp[0], nl = Math.hypot(nx, ny) || 1, w1 = 26 * k, w2 = 20 * k;
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(hp[0] + nx / nl * w1, hp[1] + ny / nl * w1); ctx.lineTo(sp[0] + nx / nl * w2, sp[1] + ny / nl * w2); ctx.lineTo(sp[0] - nx / nl * w2, sp[1] - ny / nl * w2); ctx.lineTo(hp[0] - nx / nl * w1, hp[1] - ny / nl * w1); ctx.fill();
    if (o.robe || o.hijab) {
      const kL = pt('kneeL'), kR = pt('kneeR'), aL = pt('ankL'), aR = pt('ankR'), long = !!o.hijab || o.robe === 'long';
      const bL = long ? aL : [lerp(kL[0], aL[0], 0.55), lerp(kL[1], aL[1], 0.55)], bR = long ? aR : [lerp(kR[0], aR[0], 0.55), lerp(kR[1], aR[1], 0.55)];
      ctx.beginPath(); ctx.moveTo(sp[0] - nx / nl * w2, sp[1] - ny / nl * w2); ctx.lineTo(sp[0] + nx / nl * w2, sp[1] + ny / nl * w2);
      const spread = 14 * k, mx = (bL[0] + bR[0]) / 2;
      ctx.lineTo(Math.max(bL[0], bR[0], mx + spread), Math.max(bL[1], bR[1]) + 4 * k); ctx.lineTo(Math.min(bL[0], bR[0], mx - spread), Math.max(bL[1], bR[1]) + 4 * k); ctx.closePath(); ctx.fill();
    }
    seg(['hip', 'sho'], 34 * k, col); seg(['sho', 'neck'], 18 * k, col);
    const hd = pt('head'); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hd[0], hd[1], L.head, 0, 2 * PI); ctx.fill();
    if (o.hijab) { ctx.beginPath(); ctx.arc(hd[0], hd[1], L.head * 1.18, 0, 2 * PI); ctx.fill(); const nk = pt('neck'); ctx.beginPath(); ctx.moveTo(hd[0] - L.head * 1.15, hd[1]); ctx.lineTo(nk[0] - 24 * k, nk[1] + 26 * k); ctx.lineTo(nk[0] + 24 * k, nk[1] + 26 * k); ctx.lineTo(hd[0] + L.head * 1.15, hd[1]); ctx.fill(); }
    if (o.cap) { ctx.beginPath(); ctx.arc(hd[0], hd[1] - L.head * 0.35, L.head * 0.82, PI, 2 * PI); ctx.fill(); }
    seg(['hip', 'kneeR', 'ankR', 'toeR'], 28 * k, col);
    seg(['sho', 'elbR', 'handR'], 21 * k, col);
    if (o.rim) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = o.rim; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.arc(hd[0], hd[1], L.head - 1, -PI * 0.9, -PI * 0.35); ctx.stroke(); }
    ctx.restore();
    return { head: hd, hands: [pt('handL'), pt('handR')], top: hd[1] - L.head };
  }

  // 🐈 قطة/كلب (جنب): x = نص الجسم، len = طول الجسم. phase للمشي، o.sit للقعدة
  function quad(ctx, x, groundY, len, phase, o, dog) {
    const k = len / 100, f = o.facing === -1 ? -1 : 1, col = o.color || '#151217';
    const legH = (dog ? 42 : 34) * k, bodyY = groundY - legH - 14 * k, walking = !o.sit;
    ctx.save(); ctx.translate(x, 0); ctx.scale(f, 1);
    if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, groundY, 55 * k, 6 * k, 0, 0, 2 * PI); ctx.fill(); }
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const bob = walking ? Math.sin(phase * 2) * 2 * k : 0;
    // رجلين: قدام وورا، كل واحدة مفصلين
    const leg = (hx, ph, w) => { const s = walking ? Math.sin(ph) : 0, c = walking ? Math.cos(ph) : 0;
      const kx = hx + s * 10 * k, ky = bodyY + bob + legH * 0.55, fx = hx + s * 18 * k + Math.max(0, c) * 4 * k, fy = groundY - Math.max(0, c) * 6 * k;
      ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(hx, bodyY + bob); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke(); };
    if (o.sit) {
      ctx.beginPath(); ctx.ellipse(-8 * k, groundY - 30 * k, 32 * k, 30 * k, -0.3, 0, 2 * PI); ctx.fill();
      ctx.lineWidth = 10 * k; ctx.beginPath(); ctx.moveTo(18 * k, groundY - 46 * k); ctx.lineTo(22 * k, groundY); ctx.stroke();
      ctx.beginPath(); ctx.arc(26 * k, groundY - 74 * k, 18 * k, 0, 2 * PI); ctx.fill();
      ctx.lineWidth = 7 * k; ctx.beginPath(); ctx.moveTo(-36 * k, groundY - 8 * k); ctx.quadraticCurveTo(-70 * k, groundY - 10 * k, -60 * k, groundY - 40 * k + Math.sin(phase) * 6 * k); ctx.stroke();
      if (!dog) { ctx.beginPath(); ctx.moveTo(14 * k, groundY - 86 * k); ctx.lineTo(18 * k, groundY - 104 * k); ctx.lineTo(26 * k, groundY - 90 * k); ctx.moveTo(30 * k, groundY - 90 * k); ctx.lineTo(38 * k, groundY - 103 * k); ctx.lineTo(40 * k, groundY - 84 * k); ctx.fill(); }
      ctx.restore(); return;
    }
    leg(-34 * k, phase + PI, 8 * k); leg(30 * k, phase, 8 * k); // البعيدين
    ctx.beginPath(); ctx.ellipse(0, bodyY + bob, 46 * k, (dog ? 17 : 15) * k, 0, 0, 2 * PI); ctx.fill();
    // ديل
    ctx.lineWidth = (dog ? 7 : 6) * k; ctx.beginPath(); ctx.moveTo(-44 * k, bodyY + bob - 4 * k);
    const tw = Math.sin(phase * (dog ? 3 : 1)) * 8 * k;
    if (dog) ctx.quadraticCurveTo(-60 * k, bodyY - 20 * k, -66 * k + tw, bodyY - 30 * k); else ctx.bezierCurveTo(-70 * k, bodyY + 10 * k, -78 * k, bodyY - 30 * k + tw, -62 * k, bodyY - 44 * k + tw);
    ctx.stroke();
    // راس
    const hx = 52 * k, hy = bodyY + bob - (dog ? 18 : 14) * k;
    ctx.lineWidth = 12 * k; ctx.beginPath(); ctx.moveTo(38 * k, bodyY + bob - 4 * k); ctx.lineTo(hx - 6 * k, hy + 6 * k); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx, hy, (dog ? 15 : 14) * k, 0, 2 * PI); ctx.fill();
    if (dog) { ctx.beginPath(); ctx.ellipse(hx + 16 * k, hy + 4 * k, 12 * k, 7 * k, 0.15, 0, 2 * PI); ctx.fill(); ctx.beginPath(); ctx.ellipse(hx - 6 * k, hy + 2 * k, 5 * k, 12 * k, 0.3, 0, 2 * PI); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(hx - 10 * k, hy - 8 * k); ctx.lineTo(hx - 7 * k, hy - 25 * k); ctx.lineTo(hx + 1 * k, hy - 12 * k); ctx.moveTo(hx + 3 * k, hy - 12 * k); ctx.lineTo(hx + 11 * k, hy - 24 * k); ctx.lineTo(hx + 13 * k, hy - 6 * k); ctx.fill(); }
    leg(-30 * k, phase, 9 * k); leg(34 * k, phase + PI, 9 * k); // القريبين
    ctx.restore();
  }
  const cat = (ctx, x, g, len, ph = 0, o = {}) => quad(ctx, x, g, len, ph, o, false);
  const dog = (ctx, x, g, len, ph = 0, o = {}) => quad(ctx, x, g, len, ph, o, true);
  // 🐦 عصفور طاير: span = عرض الجناحين
  function bird(ctx, x, y, span, phase = 0, o = {}) {
    const w = span / 2, flap = Math.sin(phase), col = o.color || '#151217';
    ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, span * 0.06);
    ctx.beginPath(); ctx.moveTo(x - w, y - flap * w * 0.5); ctx.quadraticCurveTo(x - w * 0.4, y - w * 0.15 - flap * w * 0.3, x, y); ctx.quadraticCurveTo(x + w * 0.4, y - w * 0.15 - flap * w * 0.3, x + w, y - flap * w * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y + span * 0.02, span * 0.09, span * 0.05, 0, 0, 2 * PI); ctx.fill();
    ctx.restore();
  }
  // 🦋 فراشة
  function butterfly(ctx, x, y, size, phase = 0, o = {}) {
    const k = Math.abs(Math.cos(phase)) * 0.8 + 0.2;
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = o.color || 'rgba(255,214,140,0.9)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * size * 0.32 * k, -size * 0.12, size * 0.34 * k, size * 0.26, s * 0.4, 0, 2 * PI); ctx.fill(); ctx.beginPath(); ctx.ellipse(s * size * 0.22 * k, size * 0.18, size * 0.22 * k, size * 0.18, -s * 0.3, 0, 2 * PI); ctx.fill(); }
    ctx.fillStyle = o.body || '#1a1410'; ctx.fillRect(-size * 0.03, -size * 0.3, size * 0.06, size * 0.6);
    ctx.restore();
  }
  return { person, pose, mix, walk, run, climb, cat, dog, bird, butterfly, POSES: Object.keys(POSES) };
}
