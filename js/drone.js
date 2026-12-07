/* The Sky Eye 3D drone, ported from lib/core/widgets/drone_3d.dart (same model, lights and
   painter's algorithm). Keep in step with the Dart version.
   SEDrone.draw(ctx, w, h, opts) paints one frame; SEDrone.hover(canvas, opts) runs a hover loop. */
(function () {
  const V = (x, y, z) => ({ x, y, z });
  const add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
  const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
  const mul = (a, s) => V(a.x * s, a.y * s, a.z * s);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const norm = (a) => {
    const l = Math.hypot(a.x, a.y, a.z);
    return l < 1e-8 ? V(0, 0, 0) : V(a.x / l, a.y / l, a.z / l);
  };
  const rotX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x, v.y * c - v.z * s, v.y * s + v.z * c); };
  const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); };
  const rotZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c - v.y * s, v.x * s + v.y * c, v.z); };

  const M = (r, g, b, o = {}) => ({ r, g, b, alpha: 1, specular: 0.26, shininess: 22, emissive: 0, doubleSided: false, ...o });
  const mMatteBlack = M(30, 32, 37, { specular: 0.30, shininess: 24 });
  const mSatinCharcoal = M(44, 47, 54, { specular: 0.36, shininess: 28 });
  const mDeepRecess = M(16, 17, 20, { specular: 0.14, shininess: 14 });
  const mBrushedSilver = M(198, 205, 215, { specular: 0.78, shininess: 54 });
  const mSilverTrim = M(228, 232, 238, { specular: 0.65, shininess: 42 });
  const mPropBlade = M(46, 50, 56, { specular: 0.34, shininess: 26, doubleSided: true });
  const mPropStripe = M(244, 246, 249, { specular: 0.30, shininess: 22, doubleSided: true });
  const mHeadlightLed = M(255, 255, 255, { specular: 0.9, shininess: 60, emissive: 0.95 });
  const mLensOptical = M(38, 46, 118, { specular: 0.95, shininess: 85 });
  const mRotorBlur = M(90, 96, 108, { alpha: 0.12, specular: 0.15, shininess: 12, doubleSided: true });
  const footY = -29.0;

  function pushFace(faces, verts, ref, mat) {
    if (verts.length < 3) return;
    let c = V(0, 0, 0);
    for (const v of verts) c = add(c, v);
    c = mul(c, 1 / verts.length);
    const n = cross(sub(verts[1], verts[0]), sub(verts[2], verts[0]));
    faces.push({ verts: dot(n, sub(c, ref)) < 0 ? verts.slice().reverse() : verts, mat });
  }

  function beveledRing(z, yCenter, halfW, halfH, topBevel, botBevel, topPinch = 0) {
    const topW = Math.max(1, halfW - topBevel - topPinch);
    const botW = Math.max(1, halfW - botBevel);
    const upperY = yCenter + halfH - topBevel * 0.75;
    const lowerY = yCenter - halfH + botBevel * 0.75;
    return [
      V(-topW, yCenter + halfH, z), V(topW, yCenter + halfH, z), V(halfW, upperY, z), V(halfW, lowerY, z),
      V(botW, yCenter - halfH, z), V(-botW, yCenter - halfH, z), V(-halfW, lowerY, z), V(-halfW, upperY, z),
    ];
  }

  function loftedHull(faces, rings, mainMat, topMat, capMat) {
    const n = rings[0].length;
    const ringCenter = (r) => mul(r.reduce(add, V(0, 0, 0)), 1 / r.length);
    for (let s = 0; s < rings.length - 1; s++) {
      const r0 = rings[s], r1 = rings[s + 1];
      const segCenter = mul(add(ringCenter(r0), ringCenter(r1)), 0.5);
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        pushFace(faces, [r0[i], r0[next], r1[next], r1[i]], segCenter, i === 0 && topMat ? topMat : mainMat);
      }
    }
    pushFace(faces, rings[0], add(ringCenter(rings[0]), V(0, 0, 4)), capMat || mainMat);
    const last = rings[rings.length - 1];
    pushFace(faces, last, sub(ringCenter(last), V(0, 0, 4)), capMat || mainMat);
  }

  function taperedBox(faces, o) {
    const { center, wFront, hFront, wBack, hBack, length, mat } = o;
    const yFrontOffset = o.yFrontOffset || 0, yaw = o.yaw || 0, pitch = o.pitch || 0, roll = o.roll || 0;
    const hl = length / 2;
    const raw = [
      V(-wBack / 2, -hBack / 2, -hl), V(wBack / 2, -hBack / 2, -hl), V(wBack / 2, hBack / 2, -hl), V(-wBack / 2, hBack / 2, -hl),
      V(-wFront / 2, -hFront / 2 + yFrontOffset, hl), V(wFront / 2, -hFront / 2 + yFrontOffset, hl),
      V(wFront / 2, hFront / 2 + yFrontOffset, hl), V(-wFront / 2, hFront / 2 + yFrontOffset, hl),
    ];
    const pts = raw.map((v) => {
      let p = v;
      if (roll) p = rotZ(p, roll);
      if (pitch) p = rotX(p, pitch);
      if (yaw) p = rotY(p, yaw);
      return add(p, center);
    });
    for (const q of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]) {
      pushFace(faces, q.map((i) => pts[i]), center, mat);
    }
  }

  function cylinder(faces, o) {
    const { center, rTop, rBot, height, segments, sideMat, capMat } = o;
    const pitch = o.pitch || 0, yaw = o.yaw || 0, roll = o.roll || 0;
    const hh = height / 2;
    const xf = (v) => {
      let p = v;
      if (roll) p = rotZ(p, roll);
      if (pitch) p = rotX(p, pitch);
      if (yaw) p = rotY(p, yaw);
      return add(p, center);
    };
    const top = [], bot = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
      top.push(xf(V(ca * rTop, hh, sa * rTop)));
      bot.push(xf(V(ca * rBot, -hh, sa * rBot)));
    }
    for (let i = 0; i < segments; i++) {
      const n = (i + 1) % segments;
      pushFace(faces, [bot[i], bot[n], top[n], top[i]], center, sideMat);
    }
    pushFace(faces, top, center, capMat);
    pushFace(faces, bot, center, capMat);
  }

  function leg(faces, o) {
    const square = (c, w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => add(rotY(V(x, 0, z), o.yaw), c));
    const t = square(o.top, o.topW, o.topD), b = square(o.bottom, o.botW, o.botD);
    const center = mul(add(o.top, o.bottom), 0.5);
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      pushFace(faces, [t[i], t[n], b[n], b[i]], center, o.mat);
    }
    pushFace(faces, t, center, o.mat);
    pushFace(faces, b, center, o.mat);
  }

  function disc(faces, center, radius, segments, mat) {
    const ring = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * 2 * Math.PI;
      ring.push(V(center.x + Math.cos(a) * radius, center.y, center.z + Math.sin(a) * radius));
    }
    faces.push({ verts: ring, mat });
  }

  // The static parts of the model never change, so they are built once.
  let staticCache = null;
  function buildStatic(droneCameraTilt) {
    const f = [], glows = [];
    const stations = [
      [-74, 2, 11.5, 6.5, 3, 2.5, 2.5, 1.5], [-56, 3, 19.5, 10.5, 4.5, 3.5, 5, 2.5], [-24, 3.5, 23.5, 12.5, 5.5, 4, 7, 3],
      [18, 3, 25, 13, 5.5, 4.5, 7, 3], [46, 1.5, 24, 11.5, 5, 4.5, 6, 3], [66, -2, 20.5, 8.5, 4, 3.5, 4, 1.5], [73, -3.5, 13.5, 5, 2.2, 2, 2, 0.5],
    ];
    loftedHull(f, stations.map(([z, y, w, h, tb, bb, below, above]) => beveledRing(z, y + (above - below) / 2, w, h + (above + below) / 2, tb, bb + below * 0.3)), mMatteBlack, mSatinCharcoal, mMatteBlack);
    loftedHull(f, [
      beveledRing(-62, 13.5, 9.5, 2.8, 1.5, 0.5), beveledRing(-32, 17.5, 13.5, 3.6, 2.2, 0.5), beveledRing(14, 18, 14.5, 3.8, 2.2, 0.5),
      beveledRing(44, 15.2, 13, 3.2, 2, 0.5), beveledRing(62, 8, 10.5, 2.2, 1.4, 0.5),
    ], mSatinCharcoal, mSatinCharcoal);
    for (const side of [-1, 1]) {
      for (let v = 0; v < 4; v++) {
        taperedBox(f, { center: V(side * 14.2, 15.6, -46 + v * 6.5), wFront: 2.4, hFront: 2.2, wBack: 2.4, hBack: 2.2, length: 3.4, mat: mDeepRecess, roll: side * -0.45 });
      }
    }
    for (const side of [-1, 1]) {
      const eye = V(side * 16.5, -1.8, 66.5);
      cylinder(f, { center: eye, rTop: 4.8, rBot: 5.4, height: 4.5, segments: 14, sideMat: mDeepRecess, capMat: mDeepRecess, pitch: Math.PI / 2 + 0.12, yaw: side * 0.28 });
      const led = add(eye, V(side * 0.7, -0.2, 2.1));
      cylinder(f, { center: led, rTop: 3.2, rBot: 3.4, height: 1.4, segments: 14, sideMat: mSilverTrim, capMat: mHeadlightLed, pitch: Math.PI / 2 + 0.12, yaw: side * 0.28 });
      glows.push({ pos: led, radius: 4.6 });
    }
    const camPivot = V(0, -17.5, 53);
    for (const side of [-1, 1]) {
      taperedBox(f, { center: V(side * 13.5, -14, 51.5), wFront: 3, hFront: 12, wBack: 3.4, hBack: 12, length: 8.5, mat: mMatteBlack });
    }
    const cam = [];
    taperedBox(cam, { center: V(0, -1.5, 1.5), wFront: 21, hFront: 15, wBack: 22, hBack: 15.5, length: 16, mat: mMatteBlack });
    taperedBox(cam, { center: V(0, -1.5, 9.7), wFront: 19.2, hFront: 13.4, wBack: 19.6, hBack: 13.6, length: 0.9, mat: mSilverTrim });
    taperedBox(cam, { center: V(0, -1.5, 10.2), wFront: 17.4, hFront: 11.6, wBack: 17.6, hBack: 11.8, length: 0.8, mat: mDeepRecess });
    const lens = V(-2.6, -1.5, 11.2);
    cylinder(cam, { center: lens, rTop: 5, rBot: 5.4, height: 2.6, segments: 18, sideMat: mSatinCharcoal, capMat: mSilverTrim, pitch: Math.PI / 2 });
    cylinder(cam, { center: add(lens, V(0, 0, 1.3)), rTop: 3.8, rBot: 4.1, height: 0.9, segments: 18, sideMat: mDeepRecess, capMat: mLensOptical, pitch: Math.PI / 2 });
    for (const c of cam) f.push({ verts: c.verts.map((v) => add(rotX(v, droneCameraTilt), camPivot)), mat: c.mat });

    const arms = [];
    for (const [sx, sz, isFront, spinDir] of [[-1, 1, true, 1], [1, 1, true, -1], [-1, -1, false, -1], [1, -1, false, 1]]) {
      const hinge = V(sx * 24, isFront ? 3.5 : -1.5, sz * 28);
      const pod = V(sx * (isFront ? 104 : 100), isFront ? 5 : 2, sz * (isFront ? 72 : 70));
      cylinder(f, { center: add(hinge, V(sx * 4, 0.5, 0)), rTop: 9.5, rBot: 9.5, height: 14, segments: 14, sideMat: mSatinCharcoal, capMat: mMatteBlack });
      const av = sub(pod, hinge);
      const armLen = Math.hypot(av.x, av.y, av.z);
      const armYaw = Math.atan2(av.x, av.z);
      const armPitch = -Math.atan2(av.y, Math.hypot(av.x, av.z));
      for (let seg = 0; seg < 2; seg++) {
        const t0 = seg * 0.5, t1 = (seg + 1) * 0.5;
        taperedBox(f, { center: add(hinge, mul(av, (t0 + t1) * 0.5)), wFront: 15 - t1 * 3, hFront: 12 - t1 * 2, wBack: 15 - t0 * 3, hBack: 12 - t0 * 2, length: armLen * 0.505, mat: mMatteBlack, yaw: armYaw, pitch: armPitch });
      }
      cylinder(f, { center: add(pod, V(0, 1, 0)), rTop: 11.8, rBot: 11.2, height: 11.5, segments: 16, sideMat: mMatteBlack, capMat: mSatinCharcoal });
      const outward = norm(V(sx, 0, sz * 0.6));
      const legTop = V(pod.x, pod.y - 4, pod.z);
      const legBottom = add(V(pod.x, footY + 2, pod.z), mul(outward, 4));
      leg(f, { top: legTop, bottom: legBottom, topW: 7, topD: 9, botW: 4.4, botD: 6, yaw: armYaw, mat: mMatteBlack });
      leg(f, { top: add(legBottom, V(0, 0.2, 0)), bottom: add(add(legBottom, V(0, -2.6, 0)), mul(outward, 0.6)), topW: 5, topD: 7, botW: 4.6, botD: 7.6, yaw: armYaw, mat: mDeepRecess });
      const motorBaseY = pod.y + 6.8;
      cylinder(f, { center: V(pod.x, motorBaseY + 3.4, pod.z), rTop: 10.2, rBot: 10.4, height: 6.8, segments: 20, sideMat: mBrushedSilver, capMat: mBrushedSilver });
      const hubY = motorBaseY + 8;
      cylinder(f, { center: V(pod.x, hubY, pod.z), rTop: 3.4, rBot: 5.2, height: 3.2, segments: 14, sideMat: mMatteBlack, capMat: mSatinCharcoal });
      arms.push({ sx, isFront, spinDir, propCenter: V(pod.x, hubY + 0.6, pod.z) });
    }
    return { faces: f, glows, arms };
  }

  function buildProps(faces, arms, rotorAngle, spinning) {
    for (const { sx, isFront, spinDir, propCenter } of arms) {
      const spin = rotorAngle * spinDir + (isFront ? 0.48 : 2.15) + (sx > 0 ? 0.35 : 0);
      if (spinning) disc(faces, propCenter, 66, 28, mRotorBlur);
      for (let b = 0; b < 2; b++) {
        const ba = spin + b * Math.PI;
        const dir = V(Math.sin(ba), 0, Math.cos(ba));
        const side = V(Math.cos(ba), 0, -Math.sin(ba));
        const tw = 0.18 * spinDir;
        taperedBox(faces, { center: add(propCenter, mul(dir, 10)), wFront: 5.2, hFront: 1.2, wBack: 3.6, hBack: 1.5, length: 14, mat: mMatteBlack, yaw: ba, roll: tw * 0.6 });
        taperedBox(faces, { center: add(add(propCenter, mul(dir, 32)), mul(side, 1.2 * spinDir)), wFront: 9.8, hFront: 0.9, wBack: 5.6, hBack: 1.2, length: 31, mat: mPropBlade, yaw: ba + 0.05 * spinDir, roll: tw });
        taperedBox(faces, { center: add(add(propCenter, mul(dir, 53.5)), mul(side, 2.6 * spinDir)), wFront: 6.4, hFront: 0.8, wBack: 9.6, hBack: 0.9, length: 13, mat: mPropBlade, yaw: ba + 0.08 * spinDir, roll: tw * 0.85 });
        taperedBox(faces, { center: add(add(propCenter, mul(dir, 61.5)), mul(side, 3.2 * spinDir)), wFront: 5.2, hFront: 0.85, wBack: 6.3, hBack: 0.85, length: 3.6, mat: mPropStripe, yaw: ba + 0.09 * spinDir, roll: tw * 0.8 });
        taperedBox(faces, { center: add(add(propCenter, mul(dir, 64.5)), mul(side, 3.4 * spinDir)), wFront: 3.6, hFront: 0.8, wBack: 5.1, hBack: 0.85, length: 2.8, mat: mPropBlade, yaw: ba + 0.09 * spinDir, roll: tw * 0.8 });
      }
    }
  }

  const keyLight = norm(V(-0.38, 0.82, 0.44));
  const fillLight = norm(V(0.55, 0.35, 0.65));
  const rimLight = norm(V(0.15, 0.65, -0.74));

  /** Paints one frame into ctx over a w x h area (CSS pixels), drone centred. */
  function draw(ctx, w, h, o) {
    const camYaw = o.camYaw || 0, camPitch = o.camPitch || 0, zoom = o.zoom || 1, time = o.time || 0;
    const rotorAngle = o.rotorAngle || 0, spinning = o.spinning !== false;
    const roll = o.roll || 0, pitch = o.pitch || 0, hoverBob = o.hoverBob || 0, camDist = o.camDist || 395;
    if (!staticCache) staticCache = buildStatic(-0.12);
    const local = staticCache.faces.slice();
    buildProps(local, staticCache.arms, rotorAngle, spinning);

    const microRoll = spinning ? Math.sin(time * 1.9) * 0.022 : 0;
    const microPitch = spinning ? Math.cos(time * 1.5) * 0.018 : 0;
    const att = (v) => add(rotX(rotZ(v, microRoll + roll), microPitch - pitch), V(0, hoverBob, 0));
    const toCam = (v) => rotX(rotY(v, camYaw), camPitch);

    const cx = w / 2, cy = h / 2 - 6;
    const fov = Math.min(w, h) * 0.95 * zoom;
    const queue = [];
    for (const face of local) {
      const cv = face.verts.map((v) => toCam(att(v)));
      let sx = 0, sy = 0, sz = 0;
      for (const v of cv) { sx += v.x; sy += v.y; sz += v.z; }
      const centroid = V(sx / cv.length, sy / cv.length, sz / cv.length);
      const depth = camDist - centroid.z;
      if (depth <= 25) continue;
      if (cv.some((v) => camDist - v.z < 6)) continue;
      const raw = norm(cross(sub(cv[1], cv[0]), sub(cv[2], cv[0])));
      const view = norm(sub(V(0, 0, camDist), centroid));
      const m = face.mat;
      if (!m.doubleSided && dot(raw, view) < -0.04) continue;
      const n = m.doubleSided && dot(raw, view) < 0 ? mul(raw, -1) : raw;
      const dKey = Math.max(0, dot(n, keyLight)) * 0.68;
      const dFill = Math.max(0, dot(n, fillLight)) * 0.24;
      const dRim = Math.max(0, dot(n, rimLight)) * 0.28;
      const spec = Math.pow(Math.max(0, dot(n, norm(add(keyLight, view)))), m.shininess) * m.specular;
      const L = Math.min(1.35, Math.max(0.22, 0.34 + dKey + dFill + dRim + m.emissive));
      const c = (base, s) => Math.max(0, Math.min(255, Math.round(base * L + spec * s)));
      const pts = cv.map((v) => { const s = fov / (camDist - v.z); return [cx + v.x * s, cy - v.y * s]; });
      queue.push({ pts, depth, color: `rgba(${c(m.r, 245)},${c(m.g, 248)},${c(m.b, 255)},${m.alpha})`, translucent: m.alpha < 0.99 });
    }
    queue.sort((a, b) => b.depth - a.depth);
    ctx.lineWidth = 0.55;
    ctx.lineJoin = 'round';
    for (const p of queue) {
      ctx.beginPath();
      ctx.moveTo(p.pts[0][0], p.pts[0][1]);
      for (let i = 1; i < p.pts.length; i++) ctx.lineTo(p.pts[i][0], p.pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
      if (!p.translucent) { ctx.strokeStyle = p.color; ctx.stroke(); }
    }
    // Headlight bloom when the nose faces the camera.
    const nose = sub(toCam(V(0, 0, 1)), toCam(V(0, 0, 0)));
    if (nose.z > -0.15) {
      ctx.save();
      ctx.filter = 'blur(7px)';
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      for (const g of staticCache.glows) {
        const v = toCam(att(g.pos));
        const d = camDist - v.z;
        if (d <= 25) continue;
        const s = fov / d;
        ctx.beginPath();
        ctx.arc(cx + v.x * s, cy - v.y * s, g.radius * zoom * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /** Sizes a canvas for the device pixel ratio and returns its 2D context in CSS pixels. */
  function fit(canvas) {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** HoveringDrone3D: a hover loop on [canvas] until the canvas leaves the page. */
  function hover(canvas, { yaw = 0.3 } = {}) {
    const start = performance.now();
    function frame(now) {
      if (!canvas.isConnected) return;
      const s = reduced ? 0 : (now - start) / 1000;
      const r = canvas.getBoundingClientRect();
      if (r.width > 0 && r.bottom > 0 && r.top < window.innerHeight) {
        const { ctx, w, h } = fit(canvas);
        draw(ctx, w, h, {
          camYaw: yaw + (reduced ? 0 : Math.sin(s * 2 * Math.PI * 0.1) * 0.12), camPitch: 0.22, zoom: 1.55, time: s,
          rotorAngle: s * 34, spinning: !reduced,
          roll: reduced ? 0 : Math.sin(s * 2 * Math.PI * 0.35) * 0.04, pitch: reduced ? 0 : Math.sin(s * 2 * Math.PI * 0.5) * 0.02,
        });
      }
      if (!reduced) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  window.SEDrone = { draw, fit, hover, reduced };
})();
