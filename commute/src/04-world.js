// ================= the walkable world =================
// Floors (flat or stair ramps) and walls are axis-aligned boxes. The ground (street, platforms, bridges, stations)
// never moves and sits in a 4 m grid; the train is a moving carrier with its own floors and walls in train space.
const STATIC = { floors: [], walls: [], grid: new Map() };
const CELL = 4;
const gk = (ix, iz) => ix * 73856093 ^ iz * 19349663;
function gridAdd(o) { const ax = Math.floor(o.x0 / CELL), bx = Math.floor(o.x1 / CELL), az = Math.floor(o.z0 / CELL), bz = Math.floor(o.z1 / CELL); for (let i = ax; i <= bx; i++) for (let j = az; j <= bz; j++) { const k = gk(i, j); let l = STATIC.grid.get(k); if (!l) STATIC.grid.set(k, l = { f: [], w: [] }); (o.isW ? l.w : l.f).push(o); } }
function floor(x0, x1, z0, z1, y, o = {}) { const f = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y, ...o }; STATIC.floors.push(f); gridAdd(f); return f; }
// stairs: y goes from y0 at a0 to y1 at a1 along the axis
function stairs(ax, a0, a1, c0, c1, y0, y1, o = {}) { const f = ax === 'x' ? floor(a0, a1, c0, c1, Math.max(y0, y1), o) : floor(c0, c1, a0, a1, Math.max(y0, y1), o); f.ramp = { ax, a0, a1, y0, y1 }; return f; }
function wall(x0, x1, z0, z1, y0 = -1, y1 = 3, o = {}) { const w = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1, isW: true, ...o }; STATIC.walls.push(w); gridAdd(w); return w; }
function floorY(f, x, z) { if (!f.ramp) return f.y; const r = f.ramp, a = r.ax === 'x' ? x : z, t = clamp((a - r.a0) / (r.a1 - r.a0), 0, 1); return lerp(r.y0, r.y1, t); }
// carriers: things that move and carry people (the train). Local floors/walls are in carrier space (x - carrier.x)
const CARRIERS = [];
let GA_C = null, GA_F = null;
function groundAt(x, z, yRef) {
  let best = 0, bc = null, bf = null; // the street and the track bed are at y = 0 everywhere
  const l = STATIC.grid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (l) for (const f of l.f) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1 || f.off) continue; const y = floorY(f, x, z); if (y <= yRef + 0.5 && y > best) { best = y; bf = f; } }
  for (const C of CARRIERS) {
    if (!C.on) continue;
    const lx = x - C.x; if (lx < C.minX || lx > C.maxX || z < C.minZ || z > C.maxZ) continue;
    for (const f of C.floors) { if (lx < f.x0 || lx > f.x1 || z < f.z0 || z > f.z1 || f.off) continue; if (f.y <= yRef + 0.5 && f.y > best) { best = f.y; bc = C; bf = f; } }
  }
  GA_C = bc; GA_F = bf; return best;
}
// push a circle at (x,z) with feet at y out of walls; returns the push or null
const _wp = { x: 0, z: 0 };
let WP_ME = false; // the player may jump onto a train that is still moving; the crowd waits till it slows
function wallPush1(w, x, z, y, r, out) {
  if (w.camOnly || y > w.y1 - 0.05 || y + 1.5 < w.y0 || w.off) return false;
  const cx = clamp(x, w.x0, w.x1), cz = clamp(z, w.z0, w.z1);
  let dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
  if (d2 > r * r) return false;
  if (w.gate && w.gate(x, z, y)) return false;
  if (d2 < 1e-8) {
    // inside the box: leave by the nearest face
    const l = x - w.x0, rgt = w.x1 - x, b = z - w.z0, t = w.z1 - z, m = Math.min(l, rgt, b, t);
    if (m === l) out.x -= l + r; else if (m === rgt) out.x += rgt + r; else if (m === b) out.z -= b + r; else out.z += t + r;
    return true;
  }
  const d = Math.sqrt(d2), k = (r - d) / d; out.x += dx * k; out.z += dz * k; return true;
}
function wallPush(x, z, y, r) {
  _wp.x = 0; _wp.z = 0; let hit = false;
  const ax = Math.floor((x - r) / CELL), bx = Math.floor((x + r) / CELL), az = Math.floor((z - r) / CELL), bz = Math.floor((z + r) / CELL);
  for (let i = ax; i <= bx; i++) for (let j = az; j <= bz; j++) { const l = STATIC.grid.get(gk(i, j)); if (l) for (const w of l.w) if (wallPush1(w, x + _wp.x, z + _wp.z, y, r, _wp)) hit = true; }
  for (const C of CARRIERS) {
    if (!C.on) continue;
    const lx = x - C.x; if (lx < C.minX - 1 || lx > C.maxX + 1 || z < C.minZ - 1 || z > C.maxZ + 1) continue;
    for (const w of C.walls) if (wallPush1(w, lx + _wp.x, z + _wp.z, y, r, _wp)) hit = true;
  }
  return hit ? _wp : null;
}
// ---------------- crowd spatial hash ----------------
const HC = 1.25, HASH = new Map();
function hashBuild() { HASH.clear(); for (const c of CH) { if (c.dead || c.state === 'pack') continue; const k = gk(Math.floor(c.pos.x / HC), Math.floor(c.pos.z / HC)); let l = HASH.get(k); if (!l) HASH.set(k, l = []); l.push(c); } }
function forNear(x, z, r, fn) { const ax = Math.floor((x - r) / HC), bx = Math.floor((x + r) / HC), az = Math.floor((z - r) / HC), bz = Math.floor((z + r) / HC); for (let i = ax; i <= bx; i++) for (let j = az; j <= bz; j++) { const l = HASH.get(gk(i, j)); if (l) for (const c of l) fn(c); } }

// ---------------- moving the people ----------------
const GRAV = 22;
function moveChar(c, dt) {
  if (c.state === 'rag') { ragStep(c, dt); return; }
  if (c.getT > 0) c.getT -= dt;
  if (c.state === 'pack' || c.state === 'sit') {
    // packed riders and seated people ride along; they only sway
    if (c.carrier) c.pos.x += c.carrier.vx * dt;
    c.ph += dt; c.lean.x = damp(c.lean.x, (c.carrier ? c.carrier.lurch : 0) * 0.4, 4, dt);
    return;
  }
  // desired velocity (relative to whatever we stand on) comes from the brain or the player
  const want = c.want || { x: 0, z: 0 };
  const onG = c.grounded;
  const acc = c.isMe ? (onG ? 16 : 5) : (onG ? 7 : 2);
  if (c.state === 'dive') {
    c.diveT += dt;
    const f = onG ? 3.2 : 0.4; c.vel.x = damp(c.vel.x, 0, f, dt); c.vel.z = damp(c.vel.z, 0, f, dt);
    if (c.diveT > 0.75 && onG) { c.state = 'walk'; c.getT = 0.3; c.G = new Float32Array(c.J); }
  } else {
    const ovx = c.vel.x, ovz = c.vel.z;
    c.vel.x = damp(c.vel.x, want.x, acc * 0.5, dt); c.vel.z = damp(c.vel.z, want.z, acc * 0.5, dt);
    if (c.isMe) {
      // lean into speeding up, rock back when braking; a hard reverse at speed skids with a puff of dust
      const fx = Math.sin(c.yawV), fz = Math.cos(c.yawV), aF = ((c.vel.x - ovx) * fx + (c.vel.z - ovz) * fz) / dt;
      c.lean.z = damp(c.lean.z || 0, clamp(aF * 0.012, -0.16, 0.14), 10, dt);
      const ws = Math.hypot(want.x, want.z), sp0 = Math.hypot(ovx, ovz);
      if (onG && sp0 > 3.6 && ws > 1 && (want.x * ovx + want.z * ovz) / (ws * sp0) < -0.3 && T_now - (c.skidT || 0) > 0.4) { c.skidT = T_now; dust(c.pos.x, c.pos.y + 0.05, c.pos.z, 4, 1); sfx('slip', 0.35); }
    }
  }
  if (c.landK) c.landK = Math.max(0, c.landK - dt * 4.5);
  if (c.stag > 0) c.stag -= dt;
  if (c.pushT > 0) c.pushT -= dt;
  // ride the carrier
  const C = c.carrier;
  if (C) c.pos.x += C.vx * dt;
  c.pos.x += c.vel.x * dt; c.pos.z += c.vel.z * dt;
  // walls
  WP_ME = c.isMe; const w = wallPush(c.pos.x, c.pos.z, c.pos.y, c.r); WP_ME = false;
  if (w) { c.pos.x += w.x; c.pos.z += w.z; const l = Math.hypot(w.x, w.z); if (l > 1e-4) { const nx = w.x / l, nz = w.z / l, vn = c.vel.x * nx + c.vel.z * nz; if (vn < 0) { c.vel.x -= vn * nx; c.vel.z -= vn * nz; if (c.isMe && vn < -5 && c.state === 'dive') { knock(c, nx * 3, 2, nz * 3, 'wall'); return; } } } c.wallHit = true; } else c.wallHit = false;
  // floor
  const g = groundAt(c.pos.x, c.pos.z, c.pos.y + (onG ? 0.5 : 0.15));
  const nc = GA_C, nf = GA_F;
  if (c.pos.y > g + 0.06 || c.vel.y > 0) {
    c.vel.y -= GRAV * dt; c.pos.y += c.vel.y * dt; c.air += dt; c.grounded = false;
    if (c.pos.y <= g) { c.pos.y = g; landed(c, -c.vel.y); c.vel.y = 0; c.grounded = true; }
  } else {
    if (!onG) landed(c, -c.vel.y);
    c.pos.y = g - c.pos.y > 0.3 ? damp(c.pos.y, g, 30, dt) : g; c.vel.y = 0; c.grounded = true; c.air = 0;
  }
  // stepping on or off something that moves keeps your momentum: off a moving train, that means a tumble
  if (c.grounded && nc !== c.carrier) {
    const vOld = c.carrier ? c.carrier.vx : 0, vNew = nc ? nc.vx : 0, dv = vOld - vNew;
    c.vel.x += dv; c.carrier = nc;
    if (Math.abs(dv) > (c.isMe ? 3.4 : 2.6)) { knock(c, c.vel.x * 0.8, 2.5, c.vel.z, 'train'); return; }
  } else if (c.grounded) c.carrier = nc;
  c.floor = nf;
  // turn to face where we're going
  const sp = Math.hypot(c.vel.x, c.vel.z);
  c.spdNow = sp;
  if (sp > 0.25 && c.state !== 'dive') { const ty = Math.atan2(c.vel.x, c.vel.z); c.yaw = ty; }
  else if (c.faceYaw != null) c.yaw = c.faceYaw;
  const turn = angW(c.yaw - c.yawV);
  c.yawV += turn * (1 - Math.exp(-(c.isMe ? 16 : 9) * dt));
  // lean into turns and bumps a little
  c.lean.x = damp(c.lean.x, clamp(-turn * 0.25, -0.18, 0.18) + (c.carrier ? c.carrier.lurch * 0.6 : 0), 6, dt);
  // gait
  const prev = c.ph; c.ph += dt * (sp < 0.2 ? 1.2 : 2.4 + sp * 2.1);
  if (c.isMe && c.grounded && sp > 1 && Math.floor(prev / Math.PI) !== Math.floor(c.ph / Math.PI)) sfx('step', 0.5 + sp * 0.1);
}
function landed(c, v) {
  if (c.isMe && v > 2.5) c.landK = Math.min(1, v / 11);
  if (v > 4) { if (c.isMe) sfx('land', Math.min(1, v / 10)); dust(c.pos.x, c.pos.y + 0.05, c.pos.z, v > 7 ? 5 : 2); }
  if (v > 11) knock(c, c.vel.x, 1, c.vel.z, 'fall');
}
// crowd pressure: overlapping people push apart, weighted by how hard each one pushes; returns nothing,
// but leaves c.press (how squeezed you are) for the pose and for slowing the player down
function separate(dt) {
  for (const c of CH) c.press = 0;
  for (const c of CH) {
    if (c.dead || c.state === 'rag' || c.state === 'pack') continue;
    forNear(c.pos.x, c.pos.z, 0.9, o => {
      if (o === c || o.id < c.id || o.state === 'rag' || o.dead) return;
      if (Math.abs(o.pos.y - c.pos.y) > 1.2) return;
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, rr2 = c.r + o.r, d2 = dx * dx + dz * dz;
      if (d2 >= rr2 * rr2) return;
      const d = Math.sqrt(d2) || 1e-3, ov = rr2 - d, nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0;
      // who gives way: heavier, pushier and seated people move less
      let wc = c.state === 'sit' ? 0.02 : 1 / (c.mass * c.pushW), wo = o.state === 'sit' ? 0.02 : 1 / (o.mass * o.pushW);
      if (c.isMe) wc *= c.state === 'dive' ? 0.2 : c.hold ? 0.03 : 0.75; if (o.isMe) wo *= o.state === 'dive' ? 0.2 : o.hold ? 0.03 : 0.75; // holding a pole, the tide flows round you
      const s = wc + wo, kc = wc / s, ko = wo / s, push = Math.min(ov, 0.12) * 0.9;
      if (c.state !== 'sit') { c.pos.x -= nx * push * kc; c.pos.z -= nz * push * kc; }
      if (o.state !== 'sit') { o.pos.x += nx * push * ko; o.pos.z += nz * push * ko; }
      c.press += ov; o.press += ov;
      // velocity: bodies don't pass through; a fast hit transfers
      const rv = (o.vel.x - c.vel.x) * nx + (o.vel.z - c.vel.z) * nz;
      if (rv < 0) {
        const j = -rv * 0.6;
        c.vel.x -= nx * j * kc; c.vel.z -= nz * j * kc; o.vel.x += nx * j * ko; o.vel.z += nz * j * ko;
        if (-rv > 2.5) { sfx('bump', Math.min(1, -rv / 6), c.pos.x, c.pos.z); bumpHit(c, o, -rv, nx, nz); }
      }
    });
  }
}
// a diving or sprinting body bowls people over
function bumpHit(a, b, v, nx, nz) {
  // run into the chai-wala and the whole tray goes up
  for (const [p, q, sg] of [[a, b, 1], [b, a, -1]]) if (q.prop === 2 && v > 2.6 && p.isMe && T_now - (q.spillT || -9) > 5) {
    q.spillT = T_now; knock(q, sg * nx * v * 0.9, 3.5, sg * nz * v * 0.9, 'chai'); if (rnd() < 0.6) knock(p, p.vel.x * 0.7, 3, p.vel.z * 0.7, 'slip');
    sfx('splash', 1); sfx('yell', 0.9, q.pos.x, q.pos.z); dust(q.pos.x, q.pos.y + 1.1, q.pos.z, 12, 2.4); say('Chai everywhere!', 1.4); STATS.chai = 1; return;
  }
  const hit = (x, y, s) => { if (y.state === 'sit' || y.kind === 'coolie' && !x.isMe) return; if (x.state === 'dive' && v > 3.2 || v > 6.5) { if (knock(y, s * nx * v * 1.1, 2.5, s * nz * v * 1.1, 'bowled')) { sfx('oof', 0.8, y.pos.x, y.pos.z); if (x.isMe) { STATS.bowled++; hitStop(0.06); CAM.kick = Math.max(CAM.kick || 0, 0.7); } } } else if (v > 3.5) y.stag = 0.4; };
  hit(a, b, 1); hit(b, a, -1);
}
