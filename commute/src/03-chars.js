// ================= people =================
// A person is 15 joints. Standing up, the joints follow a procedural pose (walk, run, push, dive, hang, sit);
// knocked over, the same joints become a verlet ragdoll that flops, bounces off the floor and gets back up.
// J: 0 head 1 chest 2 pelvis 3 shL 4 shR 5 elL 6 elR 7 haL 8 haR 9 hiL 10 hiR 11 knL 12 knR 13 ftL 14 ftR
const NJ = 15;
const STICKS = [[0, 1], [1, 2], [3, 4], [3, 1], [4, 1], [9, 10], [9, 2], [10, 2], [3, 9], [4, 10], [3, 10], [4, 9], [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14], [0, 3], [0, 4]];
const SKINS = [0xc98b5e, 0xb07247, 0x8d5a36, 0xd9a273, 0xa86a45, 0x7a4a2a, 0xe0b08a];
const HAIRC = [0x1a1210, 0x221714, 0x2b1d16, 0x3a2a20, 0x141010, 0x7a7068, 0xb8b0a8];
const SHIRTS = [0xffffff, 0xd9e6f2, 0x9fc4e8, 0xf2d0a0, 0xe8e0c8, 0x6f8fb3, 0xc7d9b0, 0xf4f0e6, 0xb9a6d6, 0xe7b3a0, 0x8fb3a3, 0xd4c08a];
const PANTS = [0x2a2f3a, 0x3c3226, 0x4a4a52, 0x1e2430, 0x5a4a3a, 0x6a6a70, 0x2f3d55];
const SAREES = [0xe2456a, 0xf29b30, 0x3a8a6a, 0x7a3a9a, 0xd23b2f, 0x2a7bd6, 0xe8c12a, 0x1aa39a];
const SHOES = [0x2a1a10, 0x1a1a1a, 0x5a3a20, 0x8a6a4a];
let CH = [];
let ME = null;
const V3 = THREE.Vector3;
function newLook(kind) {
  const L = { skin: pick(SKINS), hair: pick(HAIRC), shoe: pick(SHOES), style: 'shirt', top: pick(SHIRTS), pants: pick(PANTS), hs: 'short', half: rnd() < 0.5, bag: 0, bagc: pick([0x2a2a2a, 0x5a3a20, 0x2f4a6a, 0x7a2a2a, 0x3a5a3a]), glasses: rnd() < 0.18, must: rnd() < 0.45, scale: rr(0.94, 1.06), wide: rr(0.95, 1.12) };
  if (kind === 'aunty' || kind === 'lady') { L.style = rnd() < 0.6 ? 'saree' : 'salwar'; L.top = pick(SAREES); L.pants = L.style === 'saree' ? L.top : pick(SAREES); L.hs = rnd() < 0.7 ? 'bun' : 'long'; L.must = false; L.half = true; L.bag = rnd() < 0.7 ? 2 : 0; L.wide = kind === 'aunty' ? rr(1.15, 1.3) : rr(0.92, 1.02); L.scale = rr(0.9, 1.0); }
  else if (kind === 'kid') { L.top = pick([0xffffff, 0x9fc4e8]); L.pants = 0x2f3d55; L.bag = 1; L.scale = rr(0.72, 0.8); L.must = false; L.half = true; }
  else if (kind === 'uncle') { L.style = rnd() < 0.4 ? 'kurta' : 'shirt'; L.top = L.style === 'kurta' ? pick([0xffffff, 0xf2e8d0, 0xd9e6f2]) : pick(SHIRTS); L.hair = rnd() < 0.5 ? pick([0x7a7068, 0xb8b0a8]) : L.hair; L.hs = rnd() < 0.35 ? 'bald' : 'short'; L.wide = rr(1.08, 1.25); L.bag = rnd() < 0.5 ? 3 : 0; }
  else if (kind === 'college') { L.top = pick([0x1d1d1d, 0xd23b2f, 0x2a7bd6, 0x3a8a6a, 0xf29b30, 0xffffff]); L.pants = pick([0x2f4a7a, 0x3a4a6a, 0x1e2430]); L.bag = 1; L.hs = pick(['short', 'spiky']); L.must = rnd() < 0.2; }
  else if (kind === 'office') { L.top = pick([0xffffff, 0xd9e6f2, 0x9fc4e8, 0xf4f0e6]); L.pants = pick([0x2a2f3a, 0x1e2430, 0x4a4a52]); L.bag = rnd() < 0.6 ? 1 : 3; L.half = false; }
  return L;
}
// k: walker kinds change body, speed and how hard they push back
const KIND = {
  office: { sp: 1.25, mass: 1, push: 1 },
  uncle: { sp: 1.0, mass: 1.35, push: 1.2 },
  aunty: { sp: 0.95, mass: 1.45, push: 1.6 },
  lady: { sp: 1.15, mass: 0.95, push: 1 },
  college: { sp: 1.45, mass: 0.9, push: 0.9 },
  kid: { sp: 1.5, mass: 0.6, push: 0.6 },
  coolie: { sp: 0.9, mass: 2.2, push: 2 },
  vendor: { sp: 0.7, mass: 1.3, push: 1.3 },
  tc: { sp: 1.6, mass: 1.3, push: 1.4 },
  me: { sp: 1, mass: 1.1, push: 1.15 }
};
function makeChar(x, z, o = {}) {
  const kind = o.kind || 'office';
  const L = o.look || newLook(kind);
  const k = KIND[kind] || KIND.office;
  const c = {
    id: CH.length + Math.random(), kind, look: L, pos: { x, y: o.y ?? groundAt(x, z, 50), z }, vel: { x: 0, y: 0, z: 0 }, yaw: o.yaw ?? 0, r: 0.27 * L.wide * (L.scale < 0.85 ? 0.85 : 1),
    mass: k.mass * (L.scale < 0.85 ? 0.6 : 1), pushW: k.push, spd: (o.spd || 1.45) * k.sp * rr(0.85, 1.15), state: 'walk', ph: rnd() * TAU, spdNow: 0,
    J: new Float32Array(NJ * 3), T: new Float32Array(NJ * 3), rag: null, ragT: 0, getT: 0, G: null, grounded: true, air: 0, carrier: o.carrier || null,
    ai: o.ai || null, isMe: !!o.isMe, pushT: 0, stag: 0, diveT: 0, sitT: 0, hold: null, hang: 0, look2: 0, phone: !o.isMe && rnd() < 0.3, prop: o.prop || 0, blink: rnd() * 4,
    bubble: 0, lean: { x: 0, z: 0 }, vis: true, dead: false, tag: o.tag || null, mood: 0
  };
  c.yawV = c.yaw;
  poseChar(c, 0, true);
  CH.push(c);
  return c;
}
function killChar(c) { if (c.dead) return; c.dead = true; if (c.state === "rag") { ragCount--; c.state = "walk"; } }
// --- procedural pose ---
const _f = { x: 0, z: 0 }, _s = { x: 0, z: 0 };
function setJ(T, i, x, y, z) { T[i * 3] = x; T[i * 3 + 1] = y; T[i * 3 + 2] = z; }
function poseChar(c, dt, snap) {
  const T = c.T, s = c.look.scale, P = c.pos;
  const fx = Math.sin(c.yawV), fz = Math.cos(c.yawV), rx = fz, rz = -fx; // forward and right
  // L(i, side, up, fwd): place joint i in the body frame
  const L = (i, sd, up, fw) => setJ(T, i, P.x + (rx * sd + fx * fw) * s, P.y + up * s, P.z + (rz * sd + fz * fw) * s);
  const sp = c.spdNow, run = clamp(sp / 4.5, 0, 1), walk = clamp(sp / 1.2, 0, 1);
  const ph = c.ph, sw = Math.sin(ph), cw = Math.cos(ph);
  const W = c.look.wide;
  let lean = run * 0.26, bob = Math.abs(cw) * (0.05 + run * 0.04) * walk + run * 0.02;
  let st = c.state === 'pack' ? (c.packPose || 'walk') : c.state; if (c.poseOv && c.state === 'walk') st = c.poseOv;
  if (st === 'dive') {
    // belly flop: body flat, arms forward, legs trailing
    const y0 = 0.32;
    L(2, 0, y0, -0.15); L(1, 0, y0 + 0.08, 0.3); L(0, 0, y0 + 0.2, 0.62);
    L(3, 0.2 * W, y0 + 0.1, 0.36); L(4, -0.2 * W, y0 + 0.1, 0.36); L(5, 0.26, y0 + 0.14, 0.62); L(6, -0.26, y0 + 0.14, 0.62); L(7, 0.22, y0 + 0.16, 0.88); L(8, -0.22, y0 + 0.16, 0.88);
    L(9, 0.1 * W, y0, -0.26); L(10, -0.1 * W, y0, -0.26); L(11, 0.12, y0 + 0.08 + Math.sin(c.diveT * 20) * 0.05, -0.62); L(12, -0.12, y0 + 0.08 - Math.sin(c.diveT * 20) * 0.05, -0.62); L(13, 0.12, y0 + 0.22, -0.9); L(14, -0.12, y0 + 0.22, -0.9);
  } else if (st === 'sit') {
    L(2, 0, 0.5, -0.05); L(1, 0, 0.9, 0.02); L(0, 0, 1.28, 0.05 + Math.sin(c.ph * 0.3) * 0.02);
    L(3, 0.2 * W, 0.98, 0.02); L(4, -0.2 * W, 0.98, 0.02); L(5, 0.25 * W, 0.7, 0.12); L(6, -0.25 * W, 0.7, 0.12); L(7, 0.12, 0.6, 0.3); L(8, -0.12, 0.6, 0.3);
    if (c.phone) { L(7, 0.06, 1.0, 0.28); L(8, -0.06, 1.0, 0.28); L(5, 0.22, 0.75, 0.16); L(6, -0.22, 0.75, 0.16); }
    L(9, 0.1 * W, 0.48, 0); L(10, -0.1 * W, 0.48, 0); L(11, 0.12, 0.48, 0.4); L(12, -0.12, 0.48, 0.4); L(13, 0.12, 0.05, 0.42); L(14, -0.12, 0.05, 0.42);
  } else if (st === 'hang') {
    // one hand on the door pole, body swinging outward, legs on the footboard edge
    const hs = c.hangSide || 1, sw2 = Math.sin(c.ph * 0.7) * 0.08 + c.hang * 0.25;
    const ox = (x, y, z) => [x, y, z];
    // in hang the "forward" is toward the coach interior; side tilt outward
    L(13, 0.12, 0.05, 0.05); L(14, -0.12, 0.05, 0.2);
    L(11, 0.13, 0.45, -0.05 - sw2 * 0.4); L(12, -0.12, 0.45, 0.08 - sw2 * 0.4);
    L(9, 0.1 * W, 0.85, -0.15 - sw2); L(10, -0.1 * W, 0.85, -0.15 - sw2); L(2, 0, 0.88, -0.15 - sw2);
    L(1, 0, 1.25, -0.32 - sw2 * 1.4); L(0, 0, 1.62, -0.42 - sw2 * 1.8);
    L(3, 0.2 * W, 1.32, -0.3 - sw2 * 1.4); L(4, -0.2 * W, 1.32, -0.3 - sw2 * 1.4);
    L(5, 0.22, 1.62, -0.05 - sw2 * 0.5); L(7, 0.18, 1.9, 0.12); // the gripping hand, up on the pole
    L(6, -0.38, 1.12, -0.4 - sw2); L(8, -0.55, 0.95 + Math.sin(c.ph * 3) * 0.1, -0.45 - sw2); // free arm flapping in the wind
  } else {
    // walk / run / idle / push / stagger / air
    const air = !c.grounded && c.air > 0.08;
    const stride = 0.18 + run * 0.34, lift = 0.08 + run * 0.22;
    let pushA = c.pushT > 0 ? Math.sin(Math.min(1, (0.3 - c.pushT) / 0.12) * Math.PI * 0.5) : 0;
    const stg = c.stag > 0 ? Math.sin(c.stag * 18) * 0.12 : 0;
    const sq = c.squeeze || 0; // squeezing through a packed crowd: shoulders turned, arms in
    lean += pushA * 0.25 + (c.lean.z || 0) - (air ? 0.05 : 0);
    const bx = (c.lean.x || 0) + stg; // sideways lean from turns, bumps and train lurch
    // landing squash: knees give, hips drop, then spring back
    const lk = c.landK || 0;
    // running: hips and shoulders counter-twist, the body bobs twice per stride
    const tw = sw * 0.07 * run;
    const hipY = 0.86 - bob * 0.4 - run * 0.05 - lk * 0.2, chY = 1.24 - bob * 0.3 - run * 0.06 - lk * 0.24;
    L(2, bx * 0.3, hipY, 0);
    L(1, bx, chY, lean * 0.42 + lk * 0.08);
    L(0, bx * 1.3 + (c.look2 || 0) * 0.1, chY + 0.38 - lk * 0.03, lean * 0.6 + 0.03 + lk * 0.1);
    const shw = 0.2 * W * (1 - sq * 0.3);
    L(3, shw + bx, chY + 0.07, lean * 0.42 - sq * 0.08 + tw); L(4, -shw + bx, chY + 0.07, lean * 0.42 + sq * 0.08 - tw);
    L(9, 0.1 * W + bx * 0.3, hipY - 0.02, -tw * 0.6); L(10, -0.1 * W + bx * 0.3, hipY - 0.02, tw * 0.6);
    if (air) {
      // tucked jump with arms up
      const fl = Math.sin(c.air * 14) * 0.08;
      L(11, 0.13, 0.52, 0.22); L(12, -0.13, 0.58, 0.1); L(13, 0.13, 0.22, 0.05); L(14, -0.13, 0.28, -0.12);
      L(5, 0.36 * W, chY + 0.22, 0.05); L(6, -0.36 * W, chY + 0.22, 0.05); L(7, 0.4 * W, chY + 0.5 + fl, 0.1); L(8, -0.4 * W, chY + 0.5 - fl, 0.1);
    } else {
      const fl = sw * stride, fr = -sw * stride;
      const ll = Math.max(0, cw) * lift * walk, lr = Math.max(0, -cw) * lift * walk;
      // running: the trailing heel kicks up behind, the leading knee drives forward
      const kl = run * Math.max(0, -sw) * Math.max(0, cw + 0.3) * 0.32, kr = run * Math.max(0, sw) * Math.max(0, -cw + 0.3) * 0.32;
      L(13, 0.11, 0.05 + ll + kl, fl - kl * 0.6); L(14, -0.11, 0.05 + lr + kr, fr - kr * 0.6);
      L(11, 0.12, 0.46 + ll * 0.6 - lk * 0.12 + kl * 0.3, fl * 0.5 + 0.06 + ll * (0.5 + run * 0.5) + lk * 0.14); L(12, -0.12, 0.46 + lr * 0.6 - lk * 0.12 + kr * 0.3, fr * 0.5 + 0.06 + lr * (0.5 + run * 0.5) + lk * 0.14);
      const as = -sw * (0.1 + run * 0.32) * walk;
      if (pushA > 0) {
        L(5, 0.24 * W, chY + 0.05, 0.3 + lean * 0.4); L(6, -0.24 * W, chY + 0.05, 0.3 + lean * 0.4);
        L(7, 0.2, chY + 0.06, 0.32 + 0.38 * pushA + lean * 0.4); L(8, -0.2, chY + 0.06, 0.32 + 0.38 * pushA + lean * 0.4);
      } else if (c.hold) {
        // holding a pole or strap overhead
        L(5, 0.22 * W, chY + 0.28, 0.06); L(7, 0.14, chY + 0.62, 0.12); L(6, -0.26 * W, chY - 0.22, 0); L(8, -0.27 * W, chY - 0.5, 0.06);
      } else if (c.phone && sp < 0.6) {
        L(5, 0.22 * W, chY - 0.2, 0.12); L(6, -0.22 * W, chY - 0.2, 0.12); L(7, 0.07, chY - 0.02, 0.3); L(8, -0.07, chY - 0.02, 0.3);
      } else if (c.prop === 1) {
        // carrying something on the head (coolie trunk, vendor basket)
        L(5, 0.3 * W, chY + 0.3, 0.02); L(6, -0.3 * W, chY + 0.3, 0.02); L(7, 0.22, chY + 0.6, 0.02); L(8, -0.22, chY + 0.6, 0.02);
      } else if (c.prop === 2) {
        // chai kettle in one hand, cups in the other
        L(5, 0.27 * W, chY - 0.25, 0.08); L(7, 0.28 * W, chY - 0.5, 0.18); L(6, -0.26 * W, chY - 0.2, 0.18); L(8, -0.2, chY - 0.2, 0.36);
      } else if (c.clap || c.clapT > T_now) {
        const cl = Math.abs(Math.sin(c.ph * 2.2)) * 0.12;
        L(5, 0.22 * W, chY - 0.12, 0.16); L(6, -0.22 * W, chY - 0.12, 0.16); L(7, 0.02 + cl, chY + 0.05, 0.34); L(8, -0.02 - cl, chY + 0.05, 0.34);
      } else if (run > 0.45) {
        // sprint: elbows bent, fists pumping from hip to chin
        const a = -sw * (0.55 + run * 0.25), ex = 0.25 * W;
        L(5, ex, chY - 0.24, a * 0.32 - 0.06); L(6, -ex, chY - 0.24, -a * 0.32 - 0.06);
        L(7, ex * 0.72, chY - 0.2 + Math.max(0, a) * 0.32, a * 0.55 + 0.16); L(8, -ex * 0.72, chY - 0.2 + Math.max(0, -a) * 0.32, -a * 0.55 + 0.16);
      } else {
        const sq2 = sq * 0.12;
        L(5, (0.27 - sq2) * W, chY - 0.26, as * 0.55 + 0.02); L(6, -(0.27 - sq2) * W, chY - 0.26, -as * 0.55 + 0.02);
        L(7, (0.27 - sq2) * W, chY - 0.52 + run * 0.2, as + 0.06 + run * 0.1); L(8, -(0.27 - sq2) * W, chY - 0.52 + run * 0.2, -as + 0.06 + run * 0.1);
      }
    }
  }
  // follow the target pose; a slightly soft follow gives the wobble
  const J = c.J;
  if (snap) { J.set(T); return; }
  // ride along: the soft follow happens in the train's frame, or limbs stretch metres behind a fast train
  if (c.carrier) { const cx = c.carrier.x; if (c.pcar === c.carrier) { const d = cx - c.pcx; if (d) { for (let i = 0; i < NJ * 3; i += 3) J[i] += d; if (c.G && c.getT > 0) for (let i = 0; i < NJ * 3; i += 3) c.G[i] += d; } } c.pcx = cx; c.pcar = c.carrier; } else c.pcar = null;
  if (c.getT > 0) {
    // getting up: blend from where the ragdoll lay to the standing pose
    const t = 1 - c.getT / 0.55, e = t * t * (3 - 2 * t);
    const G = c.G; for (let i = 0; i < NJ * 3; i++) J[i] = lerp(G[i], T[i], e);
    return;
  }
  const k = 1 - Math.exp(-(c.state === 'hang' ? 14 : 26) * dt);
  for (let i = 0; i < NJ * 3; i += 3) {
    // feet and pelvis stick to the target; the upper body and hands lag a touch
    const kk = (i === 0 || i >= 15 && i <= 26) ? k * 0.7 : k;
    J[i] += (T[i] - J[i]) * kk; J[i + 1] += (T[i + 1] - J[i + 1]) * kk; J[i + 2] += (T[i + 2] - J[i + 2]) * kk;
  }
  // stop big lags when the body teleports (boarding carriers etc.)
  if (Math.abs(J[6] - T[6]) > 1.5 || Math.abs(J[8] - T[8]) > 1.5) J.set(T);
}
// --- ragdoll ---
const RAG_MAX = 14;
let ragCount = 0;
function knock(c, vx, vy, vz, why) {
  if (c.state === 'rag' || c.dead) return false;
  if (!c.isMe && ragCount >= RAG_MAX) { c.vel.x += vx * 0.4; c.vel.z += vz * 0.4; c.stag = 0.5; return false; }
  ragCount++;
  const J = c.J, n = NJ * 3;
  const R = c.rag = { p: new Float32Array(J), o: new Float32Array(n), L: [], settle: 0 };
  const dt = 1 / 60;
  for (let i = 0; i < n; i += 3) {
    const h = (J[i + 1] - c.pos.y) / 1.6; // spin: head and shoulders get more of the hit, feet trip
    R.o[i] = J[i] - (vx * (0.7 + h * 0.5) + c.vel.x * 0.5) * dt;
    R.o[i + 1] = J[i + 1] - (vy + h * 0.6) * dt;
    R.o[i + 2] = J[i + 2] - (vz * (0.7 + h * 0.5) + c.vel.z * 0.5) * dt;
  }
  for (const [a, b] of STICKS) R.L.push(Math.hypot(J[a * 3] - J[b * 3], J[a * 3 + 1] - J[b * 3 + 1], J[a * 3 + 2] - J[b * 3 + 2]));
  c.state = 'rag'; c.ragT = 0; c.hold = null; c.pushT = 0; c.diveT = 0; c.sitT = 0;
  c.why = why;
  juiceKnock(c, vx, vz, why);
  if (c.isMe) onMeKnocked(why, Math.hypot(vx, vz));
  return true;
}
const RAG_G = 22;
function ragStep(c, dt) {
  const R = c.rag, p = R.p, o = R.o, n = NJ * 3;
  c.ragT += dt;
  // carrier (moving train) drags the ragdoll with it
  const cv = c.carrier ? c.carrier.vx || 0 : 0;
  let energy = 0;
  for (let i = 0; i < n; i += 3) {
    const vx = (p[i] - o[i]) * 0.985, vy = (p[i + 1] - o[i + 1]) * 0.99, vz = (p[i + 2] - o[i + 2]) * 0.985;
    o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2];
    p[i] += vx + cv * dt; p[i + 1] += vy - RAG_G * dt * dt; p[i + 2] += vz;
    o[i] += cv * dt;
    energy += vx * vx + vy * vy + vz * vz;
  }
  for (let it = 0; it < 4; it++) {
    for (let s = 0; s < STICKS.length; s++) {
      const a = STICKS[s][0] * 3, b = STICKS[s][1] * 3, L = R.L[s];
      const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-4, k = (d - L) / d * 0.5;
      p[a] += dx * k; p[a + 1] += dy * k; p[a + 2] += dz * k; p[b] -= dx * k; p[b + 1] -= dy * k; p[b + 2] -= dz * k;
    }
    // floor and walls
    for (let i = 0; i < n; i += 3) {
      const rad = i === 0 ? 0.2 : i <= 6 ? 0.15 : 0.07;
      const g = groundAt(p[i], p[i + 2], p[i + 1] + 0.3);
      if (p[i + 1] < g + rad) {
        p[i + 1] = g + rad;
        // friction on the floor
        o[i] = lerp(o[i], p[i] - cv * dt, 0.25); o[i + 2] = lerp(o[i + 2], p[i + 2], 0.25);
        if (o[i + 1] < p[i + 1]) o[i + 1] = p[i + 1] + (o[i + 1] - p[i + 1]) * -0.3;
      }
      if (it === 3 || i === 6) { const w = wallPush(p[i], p[i + 2], p[i + 1], rad); if (w) { p[i] += w.x; p[i + 2] += w.z; } }
    }
  }
  // the crowd: torso points shove people they land on
  const px = p[6], pz = p[8];
  forNear(px, pz, 1.1, o2 => {
    if (o2 === c || o2.state === 'rag' || o2.state === 'sit') return;
    const dx = o2.pos.x - px, dz = o2.pos.z - pz, d = Math.hypot(dx, dz);
    if (d < 0.6 && d > 1e-3 && p[7] < o2.pos.y + 1.4) {
      const v = Math.hypot(p[6] - o[6], p[8] - o[8]) / dt;
      const k = (0.6 - d) * 0.4;
      p[6] -= dx / d * k * 0.5; p[8] -= dz / d * k * 0.5;
      o2.vel.x += dx / d * k * 8; o2.vel.z += dz / d * k * 8;
      // DOMINO: a body flying fast enough knocks the next one over too
      if (v > 5 && c.chain < 3) { const ok = knock(o2, dx / d * v * 0.6, 2, dz / d * v * 0.6, 'domino'); if (ok) { o2.rag.chainBy = c; c.chain = (c.chain || 0) + 1; sfx('oof', 0.6, o2.pos.x, o2.pos.z); if (c.isMe || (c.rag.chainBy && c.rag.chainBy.isMe)) STATS.dominos++; } }
    }
  });
  // landed thud
  const vy = (p[7] - o[7]) / dt;
  if (R.lastVy < -5 && vy > -1) { sfx('thud', Math.min(1, -R.lastVy / 10), p[6], p[8]); if (c.isMe) shake(0.25); dust(p[6], groundAt(p[6], p[8], p[7] + 0.3) + 0.05, p[8], 6); }
  R.lastVy = vy;
  c.J.set(p);
  // settled long enough? stand up
  if (energy < 0.0006 * dt * 60) R.settle += dt; else R.settle = 0;
  const minT = c.isMe ? 0.75 : 0.9;
  if ((R.settle > (c.isMe ? 0.25 : 0.5) && c.ragT > minT) || c.ragT > 3.5) standUp(c);
}
function standUp(c) {
  const p = c.rag.p;
  // feet go where the hips are; face the way the head points
  c.pos.x = p[6]; c.pos.z = p[8];
  const wp = wallPush(c.pos.x, c.pos.z, p[7], c.r + 0.02); if (wp) { c.pos.x += wp.x; c.pos.z += wp.z; }
  c.pos.y = groundAt(c.pos.x, c.pos.z, p[7] + 0.5);
  const hx = p[0] - p[6], hz = p[2] - p[8];
  if (Math.hypot(hx, hz) > 0.2) c.yaw = c.yawV = Math.atan2(hx, hz);
  c.vel.x = c.vel.z = c.vel.y = 0;
  c.G = new Float32Array(p); c.getT = 0.55; c.state = 'walk'; c.rag = null; ragCount--; c.chain = 0; c.stag = 0;
  c.grounded = true; c.air = 0;
  if (c.isMe) onMeUp();
}
