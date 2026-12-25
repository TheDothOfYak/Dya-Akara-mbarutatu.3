// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The rules of a fight, as plain numbers: how long each blow
   takes and when the next may follow, presses that wait their
   turn instead of being lost, how far a blow carries him to its
   mark, the guard and its perfect moment, whose turn it is to
   strike, and how a foe is thrown. Nothing in here draws
   anything, so all of it can be tested (tests/test_rpg_combat.js).
   ============================================================ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* the blows. from/to: the share of the swing in which it can land; next: when the following blow may cut in;
   free: when he can walk (or guard, or anything) out of the rest of it. Hold: the instant the world stops for a hit */
export const ATK = {
  1: { dur: 0.42, dmg: 16, kb: 4, range: 3.0, from: 0.28, to: 0.62, next: 0.6, free: 0.72, hold: 0.045 },
  2: { dur: 0.42, dmg: 18, kb: 4, range: 3.0, from: 0.28, to: 0.62, next: 0.62, free: 0.72, hold: 0.05 },
  3: { dur: 0.64, dmg: 34, kb: 11, range: 3.5, from: 0.3, to: 0.66, next: 0.84, free: 0.84, hold: 0.09 },
  4: { dur: 0.5, dmg: 26, kb: 9, range: 3.7, from: 0.26, to: 0.7, next: 0.68, free: 0.76, hold: 0.07 },   // the running blow, out of a sprint or a roll
};

/* ---- presses that wait ----
   A button pressed a moment too soon is kept and acted on the first instant it can be. */
export const KEEP = 0.36;
export function createBuffer(keep = KEEP) {
  let want = null;
  return {
    get act() { return want ? want.act : null; },
    get arg() { return want ? want.arg : null; },
    put(act, arg = null) { want = { act, arg, t: keep }; },
    clear() { want = null; },
    /* once a frame. can(act) says if it may happen now; do(act, arg) does it */
    tick(dt, can, run) {
      if (!want) return false;
      if (can(want.act)) { const w = want; want = null; run(w.act, w.arg); return true; }
      want.t -= dt; if (want.t <= 0) want = null;
      return false;
    },
  };
}

/* ---- closing in ----
   How a blow crosses the ground to its mark: he stops at `stand` from it, gets there by the time the blow lands,
   and never faster than `top`. Far marks hold the swing drawn back while he runs in (wait). */
export const REACH = 4.4;                      // how far beyond the weapon's own reach a foe still draws the blow
export const DASH = 15;                        // m/s
export const standOff = (rad, rng = 1) => rad + 0.75 + 0.55 * rng;
export function closeIn(d, stand, atk, dur) {
  const gap = d - stand;
  if (gap <= 0.05) return { wait: 0, speed: 0 };
  const strike = dur * atk.from, inTime = DASH * strike * 0.85;
  const wait = clamp((gap - inTime) / DASH, 0, 0.3);
  return { wait, speed: Math.min(DASH, gap / (wait + strike * 0.85)) };
}

/* ---- the guard ---- */
export const GUARD = { perfect: 0.24, tap: 0.38, again: 0.22, slow: 0.42 };
/* what a guard makes of a blow. g: { t: seconds since it went up }, o: { red: can't be blocked } */
export function guardResult(g, o = {}, paid = true) {
  if (!g) return 'none';
  if (o.red || o.force) return 'none';
  if (g.t <= GUARD.perfect) return 'perfect';
  return paid ? 'block' : 'broken';
}

/* ---- whose turn it is ----
   A pack doesn't pile in all at once: a few may be striking at a time, a beat apart; the others circle. */
export function createTurns() {
  let gap = 0; const on = new Set();
  return {
    tick(dt, busy) { gap = Math.max(0, gap - dt); for (const e of on) if (!busy(e)) on.delete(e); },
    may(e, max, beat) {
      if (on.has(e)) return true;
      if (on.size >= max || gap > 0) return false;
      on.add(e); gap = beat; return true;
    },
    drop(e) { on.delete(e); },
    get n() { return on.size; },
    clear() { on.clear(); gap = 0; },
  };
}

/* ---- being hit ---- */
/* which way a blow rocks a foe, in its own frame: x to its right, z forward */
export function rockDir(yaw, dx, dz) {
  const l = Math.hypot(dx, dz) || 1, s = Math.sin(yaw), c = Math.cos(yaw);
  return { x: (dx * c - dz * s) / l, z: (dx * s + dz * c) / l };
}
/* quick to go, slow to come back: 0 at the blow, 1 at a fifth of the way, 0 at the end */
export function rock(u) {
  if (u <= 0 || u >= 1) return 0;
  return u < 0.2 ? Math.sin(u / 0.2 * Math.PI / 2) : Math.pow(1 - (u - 0.2) / 0.8, 2) * (1 + 0.35 * Math.sin((u - 0.2) / 0.8 * Math.PI * 2));
}
/* thrown off its feet: up, over, down, a moment on the ground, and up again. Returns how far over it is (0..1) */
export const DOWN = 0.55, RISE = 0.42;
export function throwPose(k) {
  if (!k) return 0;
  if (k.phase === 'air') return Math.min(1, k.t / 0.34);
  if (k.phase === 'down') return 1;
  const u = clamp(k.t / RISE, 0, 1); return 1 - u * u * (3 - 2 * u);
}
export const canThrow = T => !(T.rooted || T.miniboss || T.elite || T.ai === 'static' || T.ai === 'swim' || T.ai === 'airswim' || T.ai === 'flyer') && (T.stagger ?? 1) > 0.5 && (T.rad || 0.5) < 1.3;

/* ---- the run of blows ---- */
export const CHAIN_T = 3.2;
export const chainHeat = n => 1 + Math.min(n, 20) * 0.04;
