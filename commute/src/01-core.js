// ================= LATE AGAIN: one Mumbai morning, Thane to CSMT, as one unbroken run =================
// Everything in one file. Characters are cheap verlet stick-people drawn with instanced meshes, so a crowd of
// 150+ costs a handful of draw calls; anyone who gets hit hard turns into a floppy ragdoll and gets back up.
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const TAU = Math.PI * 2;
const angW = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const DBG = new URLSearchParams(location.search).get('dbg') || '';
const QS = new URLSearchParams(location.search);
// seeded random: every morning is a different day, but a day can be replayed
let SEED = (QS.get('seed') | 0) || ((Date.now() / 1000) | 0);
let rs = SEED;
function rnd() { rs = (rs + 0x6D2B79F5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const rr = (a, b) => a + (b - a) * rnd();
const pick = a => a[(rnd() * a.length) | 0];
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

// ---------------- renderer ----------------
const canvas = $('c');
const TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (TOUCH) document.body.classList.add('touch');
const LOW = TOUCH && Math.min(screen.width, screen.height) < 500;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = !LOW; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
function pixelRatio() { const maxPx = LOW ? 0.9e6 : 2.1e6; return Math.max(0.6, Math.min(2, window.devicePixelRatio || 1, Math.sqrt(maxPx / (innerWidth * innerHeight)))); }
const scene = new THREE.Scene();
const SKYC = new THREE.Color(0xf4d6a6);
scene.background = SKYC;
scene.fog = new THREE.Fog(0xf2d3a4, 40, 165);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
function resize() { renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 72 : 60; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
// morning light: low warm sun through the haze
// warm sun, cool sky fill: lit sides glow, shadow sides go a little blue, which is what makes flat toon shapes read
const hemi = new THREE.HemisphereLight(0xc9dcff, 0xa07a58, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd59a, 2.55);
sun.castShadow = true; sun.shadow.mapSize.set(LOW ? 512 : 1024, LOW ? 512 : 1024);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
const SUN_OFF = new THREE.Vector3(18, 34, 14);
// the sky: a gradient dome with the morning sun glowing low through the haze; it follows the camera
const SKY = (() => {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x8fb8e0) }, hor: { value: new THREE.Color(0xf4d6a6) }, low: { value: new THREE.Color(0xe9c08c) }, sunDir: { value: new THREE.Vector3(0.45, 0.32, 0.83).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor, low, sunDir; varying vec3 vD; void main(){ float h = vD.y; vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h * 1.6, 0.0, 1.0), 0.7)) : mix(hor, low, clamp(-h * 4.0, 0.0, 1.0)); float s = max(dot(normalize(vD), sunDir), 0.0); c += vec3(1.0, 0.85, 0.55) * (pow(s, 8.0) * 0.35 + pow(s, 200.0) * 0.9); gl_FragColor = vec4(c, 1.0); }'
  });
  const sk = new THREE.Mesh(new THREE.SphereGeometry(360, 24, 12), m); sk.renderOrder = -10; sk.frustumCulled = false; scene.add(sk); return sk;
})();

// toon materials, shared by colour
const grad = (() => { const d = new Uint8Array([110, 185, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const MATS = new Map();
function toon(c) { let m = MATS.get(c); if (!m) { m = new THREE.MeshToonMaterial({ color: c, gradientMap: grad }); MATS.set(c, m); } return m; }
const VCOL = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// ---------------- static batches: thousands of boxes merged into one mesh per group ----------------
// Each batch is a growing list of coloured triangles; flush() turns it into one Mesh with vertex colours.
class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; }
  box(x, y, z, sx, sy, sz, col, ry = 0) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2, cr = ((col >> 16) & 255) / 255, cg = ((col >> 8) & 255) / 255, cb = (col & 255) / 255;
    const c = Math.cos(ry), s = Math.sin(ry);
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [nx, ny, nz] of F) {
      // four corners of this face
      const ax = ny !== 0 ? [1, 0, 0] : nz !== 0 ? [1, 0, 0] : [0, 0, 1];
      const bx = [ny * ax[2] - nz * ax[1], nz * ax[0] - nx * ax[2], nx * ax[1] - ny * ax[0]];
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [nx * hx + (ax[0] * u + bx[0] * v) * hx, ny * hy + (ax[1] * u + bx[1] * v) * hy, nz * hz + (ax[2] * u + bx[2] * v) * hz]);
      // keep winding facing out
      const e1 = [cs[1][0] - cs[0][0], cs[1][1] - cs[0][1], cs[1][2] - cs[0][2]], e2 = [cs[2][0] - cs[0][0], cs[2][1] - cs[0][1], cs[2][2] - cs[0][2]];
      const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
      const order = cx * nx + cy * ny + cz * nz > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      // a touch of per-face shading so flat boxes read as solid even in flat light
      const sh = ny > 0 ? 1 : ny < 0 ? 0.7 : nx !== 0 ? 0.9 : 0.95;
      for (const i of order) {
        const [px, py, pz] = cs[i];
        this.p.push(x + px * c + pz * s, y + py, z - px * s + pz * c);
        this.n.push(nx * c + nz * s, ny, -nx * s + nz * c);
        this.c.push(cr * sh, cg * sh, cb * sh);
      }
    }
  }
  // a slanted slab, for stair flights and ramps: from (x0,y0) to (x1,y1) along x or z
  ramp(axis, a0, a1, y0, y1, c0, c1, th, col, steps = 0) {
    if (steps) { const n = steps; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, a = lerp(a0, a1, t0), b = lerp(a0, a1, t1), yy = lerp(y0, y1, (t0 + t1) / 2); const hh = Math.max(0.12, yy - Math.min(y0, y1) + th); if (axis === 'x') this.box((a + b) / 2, yy - hh / 2, (c0 + c1) / 2, Math.abs(b - a) + 0.01, hh, Math.abs(c1 - c0), i % 2 ? col : shade(col, 0.93)); else this.box((c0 + c1) / 2, yy - hh / 2, (a + b) / 2, Math.abs(c1 - c0), hh, Math.abs(b - a) + 0.01, i % 2 ? col : shade(col, 0.93)); } return; }
  }
  flush(parent, { cast = true, recv = true, mat = VCOL } = {}) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix();
    (parent || scene).add(m); this.p = []; this.n = []; this.c = []; return m;
  }
}
const shade = (c, k) => (clamp(((c >> 16) & 255) * k | 0, 0, 255) << 16) | (clamp(((c >> 8) & 255) * k | 0, 0, 255) << 8) | clamp((c & 255) * k | 0, 0, 255);
function mixc(a, b, t) { return (lerp((a >> 16) & 255, (b >> 16) & 255, t) << 16) | (lerp((a >> 8) & 255, (b >> 8) & 255, t) << 8) | lerp(a & 255, b & 255, t); }
// a flat sign with text, for station boards, shop names, adverts
function sign(parent, txt, x, y, z, w, h, ry, o = {}) {
  const W = 512, H = Math.max(64, Math.round(512 * h / w));
  const t = canvasTex(W, H, (g) => {
    g.fillStyle = o.bg || '#ffd23f'; g.fillRect(0, 0, W, H);
    if (o.border !== false) { g.strokeStyle = o.bd || '#1d1d1d'; g.lineWidth = Math.max(6, H * 0.06); g.strokeRect(0, 0, W, H); }
    g.fillStyle = o.fg || '#1d1d1d'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(txt).split('\n'); const fs = Math.min(H * (o.fs || 0.62) / lines.length, W * 1.6 / Math.max(...lines.map(l => l.length || 1)));
    g.font = `900 ${fs}px ${o.font || 'Trebuchet MS, sans-serif'}`;
    lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * fs * 1.08));
    if (o.draw) o.draw(g, W, H);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, fog: true }));
  m.position.set(x, y, z); m.rotation.y = ry || 0; (parent || scene).add(m); return m;
}

// ---------------- input ----------------
const KEY = {};
const IN = { mx: 0, mz: 0, jump: false, act: false, jumpP: false, actP: false, camYaw: 0, any: false };
addEventListener('keydown', e => { if (e.repeat) { if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault(); return; } KEY[e.code] = true; if (e.code === 'Space') { IN.jumpP = true; e.preventDefault(); } if (e.code === 'KeyE' || e.code === 'KeyJ' || e.code === 'Enter' || e.code === 'ShiftLeft' && false) IN.actP = true; if (e.code.startsWith('Arrow')) e.preventDefault(); IN.any = true; });
addEventListener('keyup', e => { KEY[e.code] = false; });
addEventListener('blur', () => { for (const k in KEY) KEY[k] = false; });
canvas.addEventListener('mousedown', e => { if (TOUCH) return; if (e.button === 0) { IN.actP = true; IN.mouseAct = true; } if (e.button === 2) IN.jumpP = true; });
addEventListener('mouseup', e => { if (e.button === 0) IN.mouseAct = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
// touch: left half is a floating stick, right side has two buttons
const TS = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
{
  const st = $('stick'), kn = $('knob');
  st.addEventListener('pointerdown', e => { TS.id = e.pointerId; TS.x0 = TS.x = e.clientX; TS.y0 = TS.y = e.clientY; kn.style.display = 'block'; kn.style.left = TS.x0 + 'px'; kn.style.top = TS.y0 + 'px'; st.setPointerCapture(e.pointerId); IN.any = true; });
  st.addEventListener('pointermove', e => { if (e.pointerId !== TS.id) return; TS.x = e.clientX; TS.y = e.clientY; const dx = TS.x - TS.x0, dy = TS.y - TS.y0, d = Math.hypot(dx, dy), m = Math.min(d, 50) / (d || 1); kn.firstChild.style.transform = `translate(${dx * m}px,${dy * m}px)`; });
  const end = e => { if (e.pointerId !== TS.id) return; TS.id = null; kn.style.display = 'none'; kn.firstChild.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  const btn = (el, k) => { el.addEventListener('pointerdown', e => { e.preventDefault(); IN[k + 'P'] = true; IN[k + 'T'] = true; el.classList.add('dn'); IN.any = true; }); const up = () => { IN[k + 'T'] = false; el.classList.remove('dn'); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up); };
  btn($('bAct'), 'act'); btn($('bJump'), 'jump');
}
function readInput() {
  let x = 0, z = 0;
  if (KEY.KeyA || KEY.ArrowLeft) x -= 1; if (KEY.KeyD || KEY.ArrowRight) x += 1;
  if (KEY.KeyW || KEY.ArrowUp) z += 1; if (KEY.KeyS || KEY.ArrowDown) z -= 1;
  if (TS.id != null) { const dx = TS.x - TS.x0, dy = TS.y - TS.y0, d = Math.hypot(dx, dy); if (d > 8) { const m = Math.min(1, d / 50); x = dx / d * m; z = -dy / d * m; } }
  const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
  IN.mx = x; IN.mz = z;
  IN.jump = !!(KEY.Space || IN.jumpT); IN.act = !!(KEY.KeyE || KEY.KeyJ || IN.mouseAct || IN.actT);
}
