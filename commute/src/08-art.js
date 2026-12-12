// ================= art: painted walls, shop fronts, floors, wires, washing lines and the clutter that makes it Mumbai =================
// Textured geometry is merged per texture (world-space UVs, vertex colours tint and darken toward the ground),
// so a whole city of painted facades costs a handful of draw calls.
class UVBatch {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  // q: 4 corners bottom-left, bottom-right, top-right, top-left seen from the front
  quad(q, nrm, uv, cols) {
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(q[i][0], q[i][1], q[i][2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.u.push(uv[i][0], uv[i][1]); const c = cols[i] ?? cols[0]; this.c.push(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); }
  }
  // a flat floor patch with UVs in metres / tile
  floorQ(x0, x1, z0, z1, y, tile, uo = 0, col = 0xffffff) {
    const a = (x0 + uo) / tile, b = (x1 + uo) / tile;
    this.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], [[a, -z1 / tile], [b, -z1 / tile], [b, -z0 / tile], [a, -z0 / tile]], [col]);
  }
  // a building block: four painted sides, plain roof; floors line up across buildings because v = y / tile height
  facade(x, z, w, h, d, col, tw, th, uo, faces = 15) {
    const y0 = 0, lo = shade(col, 0.68), mid = shade(col, 0.9);
    const F = [
      [[x + w / 2, y0, z + d / 2], [0, 0, -1], d, [1, 0, 0]],
      [[x - w / 2, y0, z - d / 2], [0, 0, 1], d, [-1, 0, 0]],
      [[x - w / 2, y0, z + d / 2], [1, 0, 0], w, [0, 0, 1]],
      [[x + w / 2, y0, z - d / 2], [-1, 0, 0], w, [0, 0, -1]]
    ];
    F.forEach(([L, R, W, N], i) => {
      if (!(faces & (1 << i))) return;
      const u0 = uo / tw, u1 = (uo + W) / tw, v1 = h / th;
      const b0 = L, b1 = [L[0] + R[0] * W, y0, L[2] + R[2] * W], t1 = [b1[0], h, b1[2]], t0 = [L[0], h, L[2]];
      this.quad([b0, b1, t1, t0], N, [[u0, 0], [u1, 0], [u1, v1], [u0, v1]], [lo, lo, col, col]);
      uo += W;
    });
    const r = shade(col, 0.82);
    this.quad([[x - w / 2, h, z + d / 2], [x + w / 2, h, z + d / 2], [x + w / 2, h, z - d / 2], [x - w / 2, h, z - d / 2]], [0, 1, 0], [[0.5, 0.995], [0.51, 0.995], [0.51, 0.996], [0.5, 0.996]], [r]);
    void mid;
  }
  flush(mat, { cast = true, recv = true, parent = scene } = {}) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); parent.add(m);
    this.p = []; this.n = []; this.c = []; this.u = []; return m;
  }
}
const RND = Math.random; // textures don't need to follow the day's seed
const rf = (a, b) => a + (b - a) * RND();
const pf = a => a[(RND() * a.length) | 0];
function repTex(t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function texMat(t, o = {}) { return new THREE.MeshToonMaterial({ map: t, vertexColors: true, gradientMap: grad, ...o }); }
// grime: soft dark streaks running down from a point
function streak(g, x, y, w, h, a = 0.18) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgba(40,30,20,${a})`); gr.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
function speckle(g, W, H, n, cols, s0 = 1, s1 = 3) { for (let i = 0; i < n; i++) { g.fillStyle = pf(cols); const s = rf(s0, s1); g.fillRect(RND() * W, RND() * H, s, s); } }
function blotch(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, rr2 = r * rf(0.6, 1.2); g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2 * 0.8); } g.fill(); }
const CLOTH = ['#d23b2f', '#2a7bd6', '#f29b30', '#e2456a', '#3a8a6a', '#ffffff', '#f2d23c', '#7a3a9a', '#1aa39a', '#e8e0c8'];
// ---- facades: 4 window bays (2.4 m) x 4 floors (3 m) per tile ----
const FAC_W = 9.6, FAC_H = 12;
function drawFacade(kind) {
  return repTex(canvasTex(512, 640, (g, W, H) => {
    const base = kind === 3 ? '#e9dcc2' : '#f2ede4';
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    speckle(g, W, H, 900, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.25)', 'rgba(90,70,50,0.06)']);
    for (let i = 0; i < 6; i++) blotch(g, rf(0, W), rf(0, H), rf(14, 40), 'rgba(110,90,70,0.08)');
    const fh = H / 4, bw = W / 4;
    for (let f = 0; f < 4; f++) {
      const top = H - (f + 1) * fh; // canvas y of the floor's top
      // floor slab line and sunshade shadow
      g.fillStyle = 'rgba(60,45,30,0.18)'; g.fillRect(0, top + fh * 0.2, W, 6);
      g.fillStyle = kind === 2 ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.35)'; g.fillRect(0, top + fh * 0.17, W, 4);
      if (kind === 2) { g.fillStyle = 'rgba(120,130,140,0.25)'; g.fillRect(0, top, W, fh * 0.12); }
      for (let b = 0; b < 4; b++) {
        const cx = b * bw + bw / 2, wy = top + fh * 0.3, wh = fh * 0.45, ww = kind === 2 ? bw * 0.8 : bw * 0.52;
        const lit = RND() < 0.15;
        if (kind === 3) {
          // old stone: arched windows with deep shadow and a cornice
          g.fillStyle = 'rgba(70,50,30,0.25)'; g.fillRect(cx - ww / 2 - 6, wy - 6, ww + 12, wh + 14);
          g.fillStyle = '#2c2a28'; g.beginPath(); g.moveTo(cx - ww / 2, wy + wh); g.lineTo(cx - ww / 2, wy + ww / 2); g.arc(cx, wy + ww / 2, ww / 2, Math.PI, 0); g.lineTo(cx + ww / 2, wy + wh); g.fill();
          g.strokeStyle = '#6a7a5a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, wy); g.lineTo(cx, wy + wh); g.stroke();
          continue;
        }
        // window: dark inside, sometimes lit, with a coloured frame
        g.fillStyle = kind === 2 ? (lit ? '#ffe7a8' : '#5f7c96') : lit ? '#ffd98a' : '#2d3238'; g.fillRect(cx - ww / 2, wy, ww, wh);
        if (kind === 2) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(cx - ww / 2, wy + wh); g.lineTo(cx - ww / 2 + 20, wy); g.lineTo(cx - ww / 2 + 36, wy); g.lineTo(cx - ww / 2 + 16, wy + wh); g.fill(); }
        // curtain
        if (!lit && RND() < 0.5) { g.fillStyle = pf(['#c94a3a', '#e8c13a', '#4a7ac9', '#d07ab0', '#e8e0c8']); g.fillRect(cx - ww / 2 + 2, wy + 2, ww * rf(0.25, 0.5), wh - 4); }
        g.strokeStyle = kind === 0 ? pf(['#3a7a6a', '#4a6aa0', '#3a6a3a', '#8a5a3a']) : '#cfc8bc'; g.lineWidth = 5; g.strokeRect(cx - ww / 2, wy, ww, wh);
        if (kind === 0) {
          // chawl: bar grilles and laundry on the rail outside
          g.strokeStyle = 'rgba(40,40,40,0.75)'; g.lineWidth = 2;
          for (let i = 1; i < 6; i++) { const x = cx - ww / 2 + ww * i / 6; g.beginPath(); g.moveTo(x, wy); g.lineTo(x, wy + wh); g.stroke(); }
          g.beginPath(); g.moveTo(cx - ww / 2, wy + wh / 2); g.lineTo(cx + ww / 2, wy + wh / 2); g.stroke();
          if (RND() < 0.45) { g.strokeStyle = '#555'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - bw / 2 + 6, wy + wh + 8); g.lineTo(cx + bw / 2 - 6, wy + wh + 8); g.stroke(); for (let k = 0; k < 4; k++) { if (RND() < 0.3) continue; g.fillStyle = pf(CLOTH); const x = cx - bw / 2 + 12 + k * (bw - 24) / 4; g.fillRect(x, wy + wh + 8, rf(12, 22), rf(16, 34)); } }
        } else if (kind === 1) {
          // 70s block: a box grille sticking out, pots on the ledge
          g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(cx - ww / 2 - 8, wy + wh, ww + 16, 8);
          g.strokeStyle = 'rgba(70,70,70,0.8)'; g.lineWidth = 2; g.strokeRect(cx - ww / 2 - 6, wy - 6, ww + 12, wh + 12);
          for (let i = 1; i < 5; i++) { const x = cx - ww / 2 - 6 + (ww + 12) * i / 5; g.beginPath(); g.moveTo(x, wy - 6); g.lineTo(x, wy + wh + 6); g.stroke(); }
          for (let i = 1; i < 4; i++) { const y = wy - 6 + (wh + 12) * i / 4; g.beginPath(); g.moveTo(cx - ww / 2 - 6, y); g.lineTo(cx + ww / 2 + 6, y); g.stroke(); }
          if (RND() < 0.5) for (let k = 0; k < 3; k++) { const x = cx - ww / 2 + 6 + k * ww / 3; g.fillStyle = '#b5552f'; g.fillRect(x, wy + wh - 10, 12, 10); g.fillStyle = '#4f8a3a'; g.beginPath(); g.arc(x + 6, wy + wh - 14, 9, 0, TAU); g.fill(); }
        }
        // AC box under some windows
        if (RND() < (kind === 2 ? 0.45 : 0.2)) { const ax = cx + ww / 2 - 30, ay = wy + wh + 10; g.fillStyle = '#e9e7e0'; g.fillRect(ax, ay, 40, 26); g.strokeStyle = '#9a988f'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(ax + 4, ay + 4 + i * 4.5); g.lineTo(ax + 36, ay + 4 + i * 4.5); g.stroke(); } streak(g, ax + 16, ay + 26, 8, 60, 0.22); }
        // the monsoon's mark: streaks below every window
        streak(g, cx - ww / 2, wy + wh + 2, 6, rf(30, 90)); streak(g, cx + ww / 2 - 6, wy + wh + 2, 6, rf(30, 90));
      }
      // drain pipe
      if (kind !== 2) { g.fillStyle = 'rgba(70,70,70,0.6)'; g.fillRect(W - 10, top, 5, fh); }
    }
    // parapet strip at the very top of the texture (roof uv samples it)
    g.fillStyle = base; g.fillRect(0, 0, W, 4);
  }));
}
// ---- shop fronts: 2 x 6 atlas, each 3:1 ----
const SHOPS = [['GANESH MEDICAL', '#1f8a5a', 'shop'], ['JAI HIND XEROX', '#1d3f8a', 'shut'], ['NEW MOBILE POINT', '#e2456a', 'shop'], ['LAXMI SAREES', '#a0237a', 'shop'], ['FRIENDS TAILOR', '#f29b30', 'shut'], ['OM SWEETS', '#d23b2f', 'shop'], ['BOMBAY STORES', '#2a7bd6', 'shut'], ['KIRAN KIRANA', '#3a8a3a', 'shop'], ['RAJU HAIR CUT', '#7a3a9a', 'shop'], ['STAR PHOTO', '#1a1a1a', 'shut'], ['SAI GENERAL', '#f2b33d', 'shop'], ['HOTEL SAGAR', '#c0302a', 'shop']];
const SHOP_TEX = canvasTex(1024, 1020, (g) => {
  const cw = 512, ch = 170;
  SHOPS.forEach(([name, col, st], i) => {
    const x0 = (i % 2) * cw, y0 = Math.floor(i / 2) * ch;
    g.save(); g.beginPath(); g.rect(x0, y0, cw, ch); g.clip();
    g.fillStyle = '#d8cfc0'; g.fillRect(x0, y0, cw, ch);
    // signboard
    const sh = ch * 0.3; g.fillStyle = col; g.fillRect(x0, y0, cw, sh);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x0, y0, cw, sh * 0.35);
    g.fillStyle = col === '#f2b33d' || col === '#f29b30' ? '#1a1a1a' : '#fff'; g.font = `900 ${sh * 0.62}px Trebuchet MS, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, x0 + cw / 2, y0 + sh * 0.55, cw * 0.92);
    const oy = y0 + sh, oh = ch - sh;
    if (st === 'shut') {
      // shutter down (it's not even nine), with posters and scribbles
      g.fillStyle = '#9aa0a2'; g.fillRect(x0 + 8, oy, cw - 16, oh);
      g.strokeStyle = 'rgba(60,60,60,0.45)'; g.lineWidth = 2; for (let y = oy + 4; y < oy + oh; y += 7) { g.beginPath(); g.moveTo(x0 + 8, y); g.lineTo(x0 + cw - 8, y); g.stroke(); }
      for (let k = 0; k < 3; k++) { g.fillStyle = pf(['#f2d23c', '#ffffff', '#e2456a', '#7fc7e8']); const px = x0 + rf(20, cw - 90); g.fillRect(px, oy + rf(10, oh - 60), rf(40, 70), rf(40, 55)); }
      g.fillStyle = '#3a3a3a'; g.fillRect(x0 + cw / 2 - 14, oy + oh - 12, 28, 8);
    } else {
      // open: dark inside, shelves of colourful stuff, a counter
      g.fillStyle = '#3a2e26'; g.fillRect(x0 + 8, oy, cw - 16, oh);
      for (let r = 0; r < 3; r++) { const sy = oy + 10 + r * (oh - 30) / 3; g.fillStyle = '#7a5a3a'; g.fillRect(x0 + 14, sy + 22, cw - 28, 4); for (let k = 0; k < 26; k++) { g.fillStyle = pf(['#d23b2f', '#f2d23c', '#2a7bd6', '#3a8a6a', '#ffffff', '#f29b30', '#e2456a']); g.fillRect(x0 + 18 + k * (cw - 36) / 26, sy + rf(4, 10), rf(8, 14), rf(12, 18)); } }
      g.fillStyle = '#c9b48a'; g.fillRect(x0 + 8, oy + oh - 28, cw - 16, 28);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0 + 8, oy + oh - 28, cw - 16, 4);
      // strings of snack packets hanging at the front
      for (let k = 0; k < 6; k++) { const px = x0 + 22 + k * 16; for (let j = 0; j < 4; j++) { g.fillStyle = pf(['#f2d23c', '#e2456a', '#2a7bd6', '#f29b30']); g.fillRect(px, oy + 4 + j * 14, 11, 12); } }
      g.fillStyle = 'rgba(160,160,160,0.9)'; g.fillRect(x0 + 8, oy, cw - 16, 10);
    }
    streak(g, x0, y0 + sh, cw, 20, 0.25);
    g.restore();
  });
});
const SHOP_MAT = new THREE.MeshToonMaterial({ map: SHOP_TEX, gradientMap: grad });
function shopUV(i) { const c = i % 2, r = Math.floor(i / 2), u0 = c * 0.5, u1 = u0 + 0.5, vT = 1 - r * 170 / 1020, vB = vT - 170 / 1020; return [[u0 + 0.002, vB], [u1 - 0.002, vB], [u1 - 0.002, vT], [u0 + 0.002, vT]]; }
// ---- floors ----
const ROAD_TEX = repTex(canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#58565a'; g.fillRect(0, 0, W, H);
  speckle(g, W, H, 4000, ['#4a484c', '#66646a', '#3e3c40', '#6e6a66']);
  for (let i = 0; i < 5; i++) { g.fillStyle = pf(['rgba(30,30,30,0.25)', 'rgba(120,115,110,0.25)']); g.fillRect(rf(0, W), rf(40, H - 80), rf(40, 140), rf(30, 90)); }
  for (let i = 0; i < 4; i++) blotch(g, rf(0, W), rf(60, H - 60), rf(10, 26), 'rgba(20,20,25,0.3)');
  // edge gutters, centre dashes, tyre wear
  g.fillStyle = 'rgba(30,25,20,0.45)'; g.fillRect(0, 0, W, 14); g.fillRect(0, H - 14, W, 14);
  g.fillStyle = 'rgba(30,30,30,0.18)'; for (const y of [0.3, 0.38, 0.62, 0.7]) g.fillRect(0, H * y, W, 18);
  g.fillStyle = '#ecebe2'; g.fillRect(0, H / 2 - 4, W * 0.24, 8); g.fillRect(W * 0.5, H / 2 - 4, W * 0.24, 8);
  g.fillRect(0, 22, W, 5); g.fillRect(0, H - 27, W, 5);
}));
const LANE_TEX = repTex(canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#9a9086'; g.fillRect(0, 0, W, H);
  speckle(g, W, H, 3500, ['#8a8076', '#aaa096', '#857a70', '#b5aa9c']);
  // cement panels with joints, cracks, patches, paan stains, gutters at both sides
  g.strokeStyle = 'rgba(50,40,30,0.35)'; g.lineWidth = 2; for (const y of [0, H / 3, 2 * H / 3]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
  for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(40,30,20,0.4)'; g.lineWidth = 1.2; g.beginPath(); let x = rf(40, W - 40), y = rf(0, H); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rf(-18, 18); y += rf(6, 20); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(70,65,60,0.35)'; g.fillRect(rf(60, W - 160), rf(0, H - 80), rf(50, 110), rf(30, 70)); }
  for (let i = 0; i < 5; i++) blotch(g, rf(60, W - 60), rf(0, H), rf(4, 10), 'rgba(150,30,30,0.55)');
  for (const x of [0, W - 34]) { g.fillStyle = '#4a4038'; g.fillRect(x, 0, 34, H); g.strokeStyle = '#2a241f'; g.lineWidth = 3; for (let y = 0; y < H; y += 9) { g.beginPath(); g.moveTo(x + 3, y); g.lineTo(x + 31, y); g.stroke(); } }
  g.fillStyle = '#5a5450'; g.beginPath(); g.arc(W * 0.66, H * 0.8, 26, 0, TAU); g.fill(); g.strokeStyle = '#3a3430'; g.lineWidth = 3; g.stroke();
}));
const WALK_TEX = repTex(canvasTex(256, 256, (g, W, H) => {
  // zigzag pavers, half of them grey and half dull red
  const n = 8, s = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#b4776a' : '#a9a49c'; g.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); }
  speckle(g, W, H, 900, ['rgba(0,0,0,0.12)', 'rgba(255,255,255,0.12)']);
  for (let i = 0; i < 3; i++) blotch(g, rf(0, W), rf(0, H), rf(4, 9), 'rgba(140,30,30,0.5)');
}));
const TILE_TEX = repTex(canvasTex(512, 512, (g, W, H) => {
  const n = 8, s = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = rf(0.92, 1.04); g.fillStyle = `rgb(${214 * k | 0},${202 * k | 0},${178 * k | 0})`; g.fillRect(i * s, j * s, s, s); }
  g.strokeStyle = 'rgba(90,70,50,0.35)'; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, H); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(W, i * s); g.stroke(); }
  speckle(g, W, H, 1600, ['rgba(60,40,20,0.08)', 'rgba(255,255,255,0.18)']);
  for (let i = 0; i < 5; i++) blotch(g, rf(0, W), rf(0, H), rf(5, 14), pf(['rgba(150,30,30,0.45)', 'rgba(60,50,40,0.18)']));
}));
const FOB_TEX = repTex(canvasTex(256, 256, (g, W, H) => {
  g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, W, H); speckle(g, W, H, 1500, ['#a9a296', '#c9c2b6', '#9a9388']);
  g.strokeStyle = 'rgba(60,50,40,0.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  for (let i = 0; i < 3; i++) blotch(g, rf(0, W), rf(0, H), rf(4, 9), 'rgba(140,30,30,0.5)');
}));
const offMat = (t) => texMat(t, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
const ART = {
  fac: [0, 1, 2, 3].map(k => ({ b: new UVBatch(), m: texMat(drawFacade(k)) })),
  shop: new UVBatch(),
  road: { b: new UVBatch(), m: offMat(ROAD_TEX), tile: 10 },
  lane: { b: new UVBatch(), m: offMat(LANE_TEX), tile: 10 },
  walk: { b: new UVBatch(), m: offMat(WALK_TEX), tile: 2 },
  tile: { b: new UVBatch(), m: offMat(TILE_TEX), tile: 4 },
  fob: { b: new UVBatch(), m: offMat(FOB_TEX), tile: 3 },
  wires: [], clutter: new Batch(), boards: []
};
function groundTex(k, x0, x1, z0, z1, y, uo = 0) { const G = ART[k]; G.b.floorQ(x0, x1, z0, z1, y, G.tile, uo); }
// a shop front on a wall: x/z = centre of the opening at street level, n = which way it faces
function shopFront(cx, cz, nx, nz, w, h = 3, i = (RND() * SHOPS.length) | 0) {
  const rx = nz, rz = -nx; // the viewer's right, looking at the front
  const o = 0.03, bx = cx + nx * o, bz = cz + nz * o;
  ART.shop.quad([[bx - rx * w / 2, 0.05, bz - rz * w / 2], [bx + rx * w / 2, 0.05, bz + rz * w / 2], [bx + rx * w / 2, h, bz + rz * w / 2], [bx - rx * w / 2, h, bz - rz * w / 2]], [nx, 0, nz], shopUV(i), [0xffffff]);
}
// sagging wires and washing lines: one LineSegments for all of them
function wire(x0, y0, z0, x1, y1, z1, sag = 0.5, n = 10) {
  const W = ART.wires; let px = x0, py = y0, pz = z0;
  for (let i = 1; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = lerp(y0, y1, t) - Math.sin(t * Math.PI) * sag; W.push(px, py, pz, x, y, z); px = x; py = y; pz = z; }
}
// clothes pegged on a line from a to b
function washing(x0, z0, x1, z1, y, sag = 0.35) {
  wire(x0, y, z0, x1, y, z1, sag, 8);
  const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, CB = ART.clutter;
  for (let s = 0.4; s < L - 0.3; s += rf(0.45, 0.8)) {
    if (RND() < 0.2) continue;
    const t = s / L, x = lerp(x0, x1, t), z = lerp(z0, z1, t), yy = y - Math.sin(t * Math.PI) * sag;
    const k = RND(), col = parseInt(pf(CLOTH).slice(1), 16);
    if (k < 0.2) CB.box(x, yy - 0.8, z, 0.7, 1.6, 0.02, col, ry); // a saree or bedsheet
    else if (k < 0.55) { CB.box(x, yy - 0.3, z, 0.5, 0.55, 0.02, col, ry); CB.box(x, yy - 0.12, z, 0.7, 0.16, 0.02, col, ry); } // shirt
    else if (k < 0.8) CB.box(x, yy - 0.42, z, 0.36, 0.8, 0.02, parseInt(pf(['#2a2f3a', '#3c3226', '#2f3d55', '#4a4a52']).slice(1), 16), ry); // trousers
    else CB.box(x, yy - 0.16, z, 0.22, 0.3, 0.02, col, ry); // socks, hanky, underwear
  }
}
// a parked scooter (you can jump it, you can't run through it)
function scooter(x, z, ry, col) {
  const B = ART.clutter, c = Math.cos(ry), s = Math.sin(ry), P = (a, y, b, sx, sy, sz, cl) => B.box(x + a * c + b * s, y, z - a * s + b * c, sx, sy, sz, cl, ry);
  P(0, 0.3, 0.55, 0.12, 0.5, 0.5, 0x1a1a1a); P(0, 0.3, -0.55, 0.12, 0.5, 0.5, 0x1a1a1a); P(0, 0.55, -0.2, 0.5, 0.45, 1.0, col); P(0, 0.85, -0.3, 0.42, 0.12, 0.6, 0x222222);
  P(0, 0.75, 0.55, 0.45, 0.7, 0.18, col); P(0, 1.12, 0.6, 0.7, 0.06, 0.06, 0x333333); P(0, 1.1, 0.68, 0.18, 0.12, 0.05, 0xfff4c2);
  wall(x - 0.4, x + 0.4, z - 0.4, z + 0.4, -1, 1.0, { nocam: true });
}
function drum(x, z) { const B = ART.clutter; B.box(x, 0.42, z, 0.6, 0.84, 0.6, 0x2a6fc0); B.box(x, 0.86, z, 0.64, 0.06, 0.64, 0x1f5aa0); wall(x - 0.3, x + 0.3, z - 0.3, z + 0.3, -1, 0.9, { nocam: true }); }
function plant(x, z) { const B = ART.clutter; B.box(x, 0.2, z, 0.4, 0.4, 0.4, 0xb5552f); B.box(x, 0.65, z, 0.6, 0.6, 0.6, 0x4f8a3a); B.box(x + 0.1, 0.95, z, 0.35, 0.35, 0.35, 0x5f9a4a); }
function sleepyDog(x, z, ry) { const B = ART.clutter, c = Math.cos(ry), s = Math.sin(ry), P = (a, y, b, sx, sy, sz, cl) => B.box(x + a * c + b * s, y, z - a * s + b * c, sx, sy, sz, cl, ry); P(0, 0.16, 0, 0.42, 0.3, 0.9, 0xc9a06a); P(0, 0.17, 0.55, 0.3, 0.26, 0.3, 0xc9a06a); P(0.1, 0.3, 0.55, 0.08, 0.1, 0.08, 0x8a6a3a); P(-0.1, 0.3, 0.55, 0.08, 0.1, 0.08, 0x8a6a3a); P(0, 0.08, -0.6, 0.08, 0.06, 0.4, 0xc9a06a); }
function elecPole(x, z) { const B = ART.clutter; B.box(x, 4, z, 0.22, 8, 0.22, 0x6a6a68); B.box(x, 7.4, z, 1.6, 0.12, 0.12, 0x5a5a58); B.box(x, 4.6, z, 0.7, 0.9, 0.45, 0x7a8a7a); for (let i = 0; i < 3; i++) B.box(x, 2.2 + i * 0.5, z, 0.3, 0.35, 0.02 + 0.24, pf([0xf2d23c, 0xffffff, 0xe2456a]) | 0); wall(x - 0.15, x + 0.15, z - 0.15, z + 0.15, -1, 8); }
// ---- in-world indicator boards: orange LEDs on black, showing the real timetable ----
function liveBoard(x, y, z, ry, ds = true) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, fog: true });
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const geo = new THREE.PlaneGeometry(3.2, 1.0);
  const f = new THREE.Mesh(geo, mat); f.position.z = 0.09; g.add(f);
  if (ds) { const b = new THREE.Mesh(geo, mat); b.rotation.y = Math.PI; b.position.z = -0.09; g.add(b); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 0.16), toon(0x2a2a2a)); g.add(box);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.2, 0.04), toon(0x3c4a52)); r.position.set(s * 1.3, 1.15, 0); g.add(r); }
  scene.add(g); ART.boards.push({ cv, t, txt: '' }); return g;
}
function boardText() {
  const tt = TT[GAME.ti], t2 = TT[GAME.ti + 1], T = TRAIN, t = GAME.clock; if (!tt) return ['', '', ''];
  let cd = Math.max(0, Math.ceil((tt.arr - t) / 60)) + ' MIN';
  if (tt.came && T.mode === 'arrive') cd = 'ARRIVING'; else if (T.mode === 'dwell' && Math.abs(T.x) < 50) cd = 'ON PF'; else if (T.mode === 'depart' && Math.abs(T.x) < 200) cd = 'LEFT';
  return [`${tt.label} ${tt.fast ? 'F' : 'S'} CSMT  ${tt.pf}`, cd + (tt.dly ? '  LATE' : ''), t2 ? `${t2.label} ${t2.fast ? 'F' : 'S'} CSMT  ${t2.pf}` : ''];
}
let artT = 0;
function artTick(dt) {
  artT -= dt; if (artT > 0 || !ART.boards.length || typeof TT === 'undefined') return; artT = 0.5;
  const L = boardText(), key = L.join('|');
  for (const B of ART.boards) {
    if (B.txt === key) continue; B.txt = key;
    const g = B.cv.getContext('2d'), W = 512, H = 160; g.fillStyle = '#0d0d0d'; g.fillRect(0, 0, W, H);
    g.font = '900 44px Courier New, monospace'; g.textBaseline = 'middle';
    g.fillStyle = '#ff9d2e'; g.fillText(L[0], 18, 32);
    g.fillStyle = L[1].includes('ARRIV') || L[1].includes('ON PF') ? '#fff3a8' : '#ff9d2e'; g.fillText(L[1], 18, 82);
    g.font = '900 34px Courier New, monospace'; g.fillStyle = '#a8621c'; g.fillText(L[2], 18, 132);
    // LED dot mask
    g.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5);
    B.t.needsUpdate = true;
  }
}
// posters on platform pillars: one atlas
const POSTERS = [['PLEASE\nDO NOT\nPUSH', '#ffffff', '#d23b2f'], ['MIND\nTHE\nGAP', '#f2d23c', '#1a1a1a'], ['BEWARE OF\nPICK-\nPOCKETS', '#ffffff', '#1d3f8a'], ['TICKETLESS\nTRAVEL IS\nA CRIME', '#1d3f8a', '#ffffff'], ['KEEP\nSTATION\nCLEAN', '#3a8a3a', '#ffffff'], ['DO NOT\nSIT ON\nFOOTBOARD', '#ffffff', '#d23b2f'], ['GOLD\nLOAN\n10 MIN', '#f2b33d', '#1a1a1a'], ['DR. BENGALI\nCURES\nEVERYTHING', '#e2456a', '#ffffff']];
const POSTER_TEX = canvasTex(1024, 768, (g) => {
  POSTERS.forEach(([t, bg, fg], i) => {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 384; g.fillStyle = bg; g.fillRect(x, y, 256, 384); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(x + 10, y + 10, 236, 364);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const ls = t.split('\n'); g.font = '900 44px Trebuchet MS, sans-serif';
    ls.forEach((l, k) => g.fillText(l, x + 128, y + 192 + (k - (ls.length - 1) / 2) * 58, 220));
    streak(g, x, y + 300, 256, 84, 0.2);
  });
});
const POSTER_B = new UVBatch(), POSTER_M = new THREE.MeshToonMaterial({ map: POSTER_TEX, gradientMap: grad });
function poster(x, y, z, nx, nz, i = (RND() * POSTERS.length) | 0, w = 0.62, h = 0.93) {
  const rx = nz, rz = -nx, u0 = (i % 4) * 0.25, v1 = 1 - Math.floor(i / 4) * 0.5, v0 = v1 - 0.5;
  POSTER_B.quad([[x - rx * w / 2, y - h / 2, z - rz * w / 2], [x + rx * w / 2, y - h / 2, z + rz * w / 2], [x + rx * w / 2, y + h / 2, z + rz * w / 2], [x - rx * w / 2, y + h / 2, z - rz * w / 2]], [nx, 0, nz], [[u0, v0], [u0 + 0.25, v0], [u0 + 0.25, v1], [u0, v1]], [0xffffff]);
}
function artFlush() {
  for (const F of ART.fac) F.b.flush(F.m);
  ART.shop.flush(SHOP_MAT, { cast: false });
  for (const k of ['road', 'lane', 'walk', 'tile', 'fob']) ART[k].b.flush(ART[k].m, { cast: false });
  POSTER_B.flush(POSTER_M, { cast: false });
  ART.clutter.flush(scene);
  if (ART.wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ART.wires, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1e1a18 })); l.frustumCulled = false; scene.add(l); ART.wires = []; }
}

// ---- the train's hard life: soot, rust and rain streaks over every coach side, and its number ----
function trainGrime(T) {
  const tex = repTex(canvasTex(256, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const winT = H * (1 - 0.78), winB = H * (1 - 0.47); // the window band stays clear
    // soot along the roof line and the underframe
    let gr = g.createLinearGradient(0, 0, 0, winT); gr.addColorStop(0, 'rgba(50,40,35,0.32)'); gr.addColorStop(1, 'rgba(50,40,35,0.0)'); g.fillStyle = gr; g.fillRect(0, 0, W, winT);
    gr = g.createLinearGradient(0, winB, 0, H); gr.addColorStop(0, 'rgba(70,50,35,0.05)'); gr.addColorStop(1, 'rgba(70,45,30,0.6)'); g.fillStyle = gr; g.fillRect(0, winB, W, H - winB);
    for (let i = 0; i < 14; i++) { const x = rf(0, W); streak(g, x, winB, rf(3, 8), rf(40, 200), rf(0.15, 0.35)); }
    for (let i = 0; i < 10; i++) { const x = rf(0, W); streak(g, x, 0, rf(3, 10), rf(20, winT), rf(0.1, 0.3)); }
    for (let i = 0; i < 12; i++) blotch(g, rf(0, W), rf(winB + 10, H - 6), rf(3, 9), pf(['rgba(150,70,30,0.55)', 'rgba(120,55,25,0.45)', 'rgba(60,40,30,0.4)']));
    for (let i = 0; i < 5; i++) blotch(g, rf(0, W), rf(winB + 20, H - 30), rf(5, 10), 'rgba(160,30,30,0.5)'); // paan, of course
  }));
  const mat = new THREE.MeshToonMaterial({ map: tex, transparent: true, depthWrite: false, gradientMap: grad, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const U = new UVBatch(), y0 = CFY - 1.02, y1 = CFY + 3.0;
  for (let k = 0; k < NCO; k++) {
    const cx = coX(k), x0 = cx - CO_L / 2, x1 = cx + CO_L / 2, uo = rf(0, 3);
    for (const s of [-1, 1]) {
      const z = s * (HW + 0.13), n = [0, 0, s];
      // viewer's right on this side: +x when looking from +z, -x from -z
      const a = s > 0 ? x0 : x1, b = s > 0 ? x1 : x0, L = CO_L / 2.7;
      U.quad([[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]], n, [[uo, 0], [uo + L, 0], [uo + L, 1], [uo, 1]], [0xffffff]);
      sign(T.group, `${5021 + k * 3}${k % 2 ? 'B' : 'A'}`, cx - 4.4, CFY - 0.45, s * (HW + 0.14), 1.0, 0.28, s > 0 ? 0 : Math.PI, { bg: '#f1ede2', fg: '#2a1a10', border: false });
    }
  }
  U.flush(mat, { cast: false, recv: true, parent: T.group });
}
