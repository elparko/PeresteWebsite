/* Paints "rural-chronic-care": a two-lane road winding across fields at
   twilight toward one lit farmhouse porch. Run from the repo root:

     node scripts/paint/rural-chronic-care.mjs            (final, 2x supersampled)
     node scripts/paint/rural-chronic-care.mjs --scale=1  (fast preview)

   The scene is a procedural color and stroke-direction field. The painter
   lays it down the way a person would: a toned ground, then five passes of
   shrinking brushes that only repaint where the canvas still differs from
   the scene, then hand-placed accents (grass, road paint, the house, the
   lamp), then raking light over the paint relief. */
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Painter, makeNoise, mulberry32 } from "./brush-engine.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const S = Number(args.scale ?? 2);
const OUT_W = 1600;
const OUT_H = 1000;
const W = OUT_W * S;
const H = OUT_H * S;
const U = H;
const A = OUT_W / OUT_H;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outBase = args.out ?? path.join(root, "public/images/philosophy/rural-chronic-care");

const N = makeNoise(4207);
const rand = mulberry32(77);
const P = new Painter(W, H, { seed: 31, scale: S });

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sst = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const fract = (v) => v - Math.floor(v);
const dist = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / 3;
const ramp = (stops, t) => {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t <= stops[i + 1][0]) {
      return mix(stops[i][1], stops[i + 1][1], (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0]));
    }
  }
  return stops[stops.length - 1][1];
};

const C = {
  navy: hex("#232C54"),
  pale: hex("#8CCFDB"),
  cream: hex("#F4EFE6"),
  amber: hex("#D98A3C"),
  amberLight: hex("#E8B168"),
  lampCore: hex("#FFE2A4"),
  ground: hex("#4A4A5E"),
  apricot: hex("#F5D6A8"),
  coolHorizon: hex("#A9CFD6"),
  cloudDark: hex("#2B3767"),
  cloudMauve: hex("#4F5E8E"),
  cloudLow: hex("#46548A"),
  cloudLowWarm: hex("#76708F"),
  cloudRose: hex("#B9A3B0"),
  roseOchre: hex("#D9B48A"),
  cloudLit: hex("#F3E3C8"),
  cloudLitWarm: hex("#EFC592"),
  treeFar: hex("#2C4163"),
  leafLit: hex("#4E6A7C"),
  hazeRidge: hex("#5E84A4"),
  treeDark: hex("#151D3B"),
  treeMid: hex("#27405A"),
  treeRim: hex("#3C5B72"),
  mist: hex("#A6CCD0"),
  fieldHaze: hex("#7A9EAA"),
  hedge: hex("#222D4B"),
  shoulder: hex("#8E8A66"),
  roadFar: hex("#5B6E92"),
  roadNear: hex("#262D4D"),
  roadSheen: hex("#A8CAD0"),
  roadTrack: hex("#6C81A6"),
  roadPaint: hex("#E8DDB8"),
  roadEdge: hex("#B5C4CE"),
  wall: hex("#5A668C"),
  wallShade: hex("#3C466B"),
  roof: hex("#36426A"),
  roofEdge: hex("#A9B3C8"),
  roofDark: hex("#2F3B63"),
  porchRoof: hex("#4C5B84"),
  drive: hex("#9AA6B8"),
  driveWarm: hex("#C9A877"),
  spillCore: hex("#E0984A"),
  post: hex("#8F9AB5"),
  door: hex("#2A2A3C"),
  darkWindow: hex("#1F2747"),
  fieldCool: hex("#2F4A5A"),
  skyTip: hex("#7FA0A8"),
  lampGlow: hex("#E8A552"),
  spill: hex("#D9964A"),
};

const SKY = [
  [0.0, hex("#182046")],
  [0.18, hex("#212A52")],
  [0.36, hex("#2E3C72")],
  [0.5, hex("#3F518F")],
  [0.61, hex("#45729B")],
  [0.71, hex("#5A9BAE")],
  [0.8, hex("#8CC3C9")],
  [0.88, hex("#BFDAD2")],
  [0.94, hex("#E7E7D3")],
  [0.98, hex("#F4ECDA")],
  [1.0, hex("#F5DFC0")],
];

const FIELD = [
  { a: hex("#5F7868"), b: hex("#7A937C"), fur: 0.4 },
  { a: hex("#6F6848"), b: hex("#857A52"), fur: 0.3 },
  { a: hex("#4A5A6B"), b: hex("#5C6E78"), fur: 0.5 },
  { a: hex("#47696C"), b: hex("#5A8079"), fur: 0.2 },
  { a: hex("#646C58"), b: hex("#7A7860"), fur: 0.3 },
];
const BAND_T = [0, 0.035, 0.085, 0.17, 0.33, 0.6, 1.2];
const BAND_W = [2.4, 1.8, 1.5, 1.1, 0.9, 0.9];
const BAND_OFF = [0.3, 0.75, 0.1, 0.55, 0.35, 0.8];
const BAND_TYPES = [
  [3, 0, 4],
  [0, 1, 3],
  [1, 3, 0, 2],
  [3, 0, 1],
  [0, 2, 4],
  [4, 0],
];

const VH = 0.55;
const GLOW_X = 0.82;
const XVP = 0.95;
const HX = 1.15;
const HY = VH + 0.006;
const HS = 1.45;
const TS = HS / 1.3;

const ROAD = [
  [-0.05, 1.045],
  [0, 1.036],
  [0.02, 1.024],
  [0.05, 0.98],
  [0.1, 0.9],
  [0.17, 0.865],
  [0.27, 0.93],
  [0.4, 0.985],
  [0.55, 0.92],
  [0.75, 0.72],
  [1.0, 0.5],
  [1.2, 0.33],
];

function roadX(t) {
  let i = 1;
  while (i < ROAD.length - 3 && t > ROAD[i + 1][0]) i++;
  const [t0, x0] = ROAD[i - 1];
  const [t1, x1] = ROAD[i];
  const [t2, x2] = ROAD[i + 1];
  const [t3, x3] = ROAD[i + 2];
  const h = t2 - t1;
  const u = (t - t1) / h;
  const m1 = ((x2 - x0) / (t2 - t0)) * h;
  const m2 = ((x3 - x1) / (t3 - t1)) * h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * x1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * x2 + (u3 - u2) * m2;
}
const roadHW = (t) => 0.0035 + 0.19 * Math.pow(Math.max(0, t), 1.2);
const landY = (t) => VH + t * (1 - VH);

const TREES = [];
function grove(cx, spread, n, hMin, hMax, kind, far) {
  for (let i = 0; i < n; i++) {
    const off = n === 1 ? 0 : (rand() + rand() + rand() - 1.5) * 1.3;
    const h = (hMin + (hMax - hMin) * rand()) * (1 - 0.25 * Math.abs(off));
    const ratio = kind === "spire" ? 0.11 + 0.08 * rand() : kind === "hedge" ? 1.6 + 1.2 * rand() : 0.55 + 0.25 * rand();
    TREES.push({ x: cx + off * spread, h, rx: h * ratio, lean: (rand() - 0.5) * 0.12, seed: rand() * 100, kind, far });
  }
}
grove(0.16, 0.1, 4, 0.016, 0.03, "hedge", 0.4);
grove(0.2, 0, 1, 0.118, 0.118, "spire", 0.3);
grove(0.238, 0, 1, 0.084, 0.084, "spire", 0.3);
grove(0.07, 0, 1, 0.07, 0.07, "spire", 0.38);
grove(0.52, 0.07, 3, 0.014, 0.024, "hedge", 0.45);
grove(0.455, 0, 1, 0.066, 0.066, "spire", 0.4);
grove(0.75, 0.08, 3, 0.012, 0.02, "hedge", 0.5);
grove(0.935, 0, 1, 0.108, 0.108, "spire", 0.15);
grove(0.966, 0, 1, 0.078, 0.078, "spire", 0.15);
grove(0.9, 0, 1, 0.05, 0.05, "spire", 0.2);
grove(1.5, 0.05, 3, 0.05, 0.1, "spire", 0.3);
grove(1.53, 0.06, 2, 0.018, 0.03, "hedge", 0.35);

function groveAt(x, y) {
  for (const tr of TREES) {
    if (Math.abs(x - tr.x) > tr.rx * 1.7 + 0.004) continue;
    const u = (VH - y) / tr.h;
    if (u < 0 || u > 1.1) continue;
    const cx = tr.x + tr.lean * tr.h * u;
    const q = (x - cx) / tr.rx;
    const rag = 0.6 + 0.8 * N.fbm(x * 60 + tr.seed, y * 60, 2);
    if (tr.kind === "hedge") {
      if (Math.abs(q) < 1 && u < Math.sqrt(1 - q * q) * rag) return tr;
      continue;
    }
    let half;
    if (tr.kind === "spire") {
      half = u < 0.05 ? 0.35 : Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, (u - 0.05) / 0.98), 0.55)), 0.75) * rag;
    } else {
      half = u < 0.25 ? 0.07 : Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.4) ** 2)) * rag;
    }
    if (Math.abs(q) < half) return tr;
  }
  return null;
}

const farTreeTop = (x) =>
  VH - 0.017 - 0.03 * sst(0.34, 0.72, N.fbm(x * 2.3 + 3, 1.7, 4)) - 0.012 * N.fbm(x * 19, 4.4, 3);

function highCloud(x, y) {
  const s = y / VH;
  const yy = y + 0.07 * (x - 0.8);
  const d = N.fbm(x * 0.7 + 3.1, yy * 5.5 + 9.4, 5) + 0.1 * (N.fbm(x * 2.6 + 8, yy * 18, 3) - 0.5);
  return sst(0.5, 0.65, d) * sst(0.1, 0.26, s) * (1 - sst(0.56, 0.68, s));
}

function lowCloud(x, y) {
  const s = y / VH;
  const yy = y + 0.02 * (x - 0.8);
  const d = N.fbm(x * 0.6 + 21.7, yy * 17 + 2.2, 4) + 0.08 * (N.fbm(x * 3 + 1, yy * 40, 2) - 0.5);
  return sst(0.54, 0.65, d) * sst(0.68, 0.76, s) * (1 - sst(0.86, 0.94, s));
}

const glowAt = (x) => Math.exp(-(((x - GLOW_X) / 0.42) ** 2));

function skyColor(x, y) {
  const s = clamp(y / VH);
  const gx = glowAt(x);
  let c = ramp(SKY, s);
  const low = sst(0.7, 1, s);
  c = mix(c, C.apricot, low * gx * 0.8);
  c = mix(c, C.cream, sst(0.82, 0.95, s) * Math.exp(-(((x - GLOW_X) / 0.3) ** 2)) * 0.75);
  c = mix(c, C.roseOchre, sst(0.94, 1, s) * gx * 0.55);
  c = mix(c, C.coolHorizon, low * (1 - gx) * 0.6);
  c = mul(c, 1 - 0.14 * sst(0.6, 1.0, s) * (1 - gx));
  const side = Math.abs(x - A / 2) / (A / 2);
  c = mul(c, 1 - 0.16 * side * side * (1 - s));

  const dh = highCloud(x, y);
  if (dh > 0.005) {
    const body = mix(C.cloudDark, C.cloudMauve, sst(0.15, 0.6, s));
    c = mix(c, body, dh * 0.75);
    const under = clamp((dh - highCloud(x, y + 0.02)) * 2.4);
    c = mix(c, mix(C.cloudRose, C.cloudLitWarm, gx * 0.85), under * (0.03 + 0.6 * gx) * sst(0.25, 0.5, s));
    const top = clamp((dh - highCloud(x, y - 0.02)) * 2);
    c = mix(c, C.navy, top * 0.2);
  }
  const dl = lowCloud(x, y);
  if (dl > 0.005) {
    c = mix(c, mix(C.cloudLow, C.cloudLowWarm, gx * 0.7), dl * 0.8);
    const under = clamp((dl - lowCloud(x, y + 0.009)) * 2.4);
    c = mix(c, mix(C.cloudLit, C.cloudLitWarm, gx * 0.9), under * (0.06 + 0.9 * gx * gx));
  }
  return c;
}

function landInfo(x, y) {
  const t = clamp((y - VH) / (1 - VH));
  const z = 1 / (t + 0.03);
  const rx = ((N.noise(x * 38, y * 38) - 0.5) * 0.04 + (N.noise(x * 9, y * 9) - 0.5) * 0.07) * (t + 0.05);
  const ry = ((N.noise(x * 38 + 50, y * 38) - 0.5) * 0.03 + (N.noise(x * 9 + 50, y * 9) - 0.5) * 0.04) * (t + 0.05);
  const gx = (x + rx - XVP) * z;
  const tw = t + ry + 0.05 * (N.fbm(x * 1.1 + 2, 5.5, 2) - 0.5) * (t + 0.12);
  let j = 0;
  while (j < BAND_W.length - 1 && tw > BAND_T[j + 1]) j++;
  const row = BAND_TYPES[j];
  const patch = sst(0.43, 0.57, N.fbm(gx / BAND_W[j] + BAND_OFF[j] * 9 + j * 7.3, j * 3.1 + t * 1.5, 3));
  const ta = FIELD[row[0]];
  const tb = FIELD[row[1]];
  const type = patch < 0.5 ? ta : tb;

  const tone = clamp(N.fbm(x * 5 + j * 3, y * 16, 3) * 1.5 - 0.25);
  let c = mix(mix(ta.a, ta.b, tone), mix(tb.a, tb.b, tone), patch);
  const furrow = 0.5 + 0.5 * Math.sin(gx * 58);
  c = mul(c, 1 - type.fur * 0.26 * (1 - furrow) * sst(0.06, 0.22, t));
  const edgeBand = Math.min(Math.abs(tw - BAND_T[j]), Math.abs(tw - BAND_T[j + 1]));
  if (j > 0 && edgeBand < 0.004 * (0.4 + t)) c = mix(c, C.hedge, 0.3);

  c = mix(c, C.fieldHaze, 0.62 * (1 - sst(0, 0.3, t)));
  c = mul(mix(mix(c, C.fieldCool, 0.16), C.navy, 0.14 * t), 0.8 - 0.42 * sst(0, 0.85, t));
  const yard = Math.exp(-(y - HY) / 0.012) * sst(OAK_X0 - 0.02, OAK_X0 + 0.04, x) * (1 - sst(OAK_X1 - 0.04, OAK_X1 + 0.02, x));
  if (y > HY) c = mix(c, C.treeDark, 0.55 * yard);
  const side = Math.abs(x - A / 2) / (A / 2);
  c = mul(c, 1 - 0.25 * side * side * t);

  let kind = "field";
  let ang = (N.noise(x * 3, y * 8) - 0.5) * (0.3 + 0.6 * t);

  const xc = roadX(t);
  const hw = roadHW(t);
  const q = (x - xc) / hw;
  const aq = Math.abs(q);
  if (aq < 1) {
    kind = "road";
    let rc = mix(C.roadFar, C.roadNear, sst(0, 0.75, t));
    rc = mix(rc, C.roadSheen, 0.62 * Math.exp(-t / 0.1));
    rc = mix(rc, C.apricot, 0.22 * Math.exp(-t / 0.05));
    rc = mix(rc, C.roadTrack, Math.exp(-(((aq - 0.5) / 0.16) ** 2)) * 0.24 * (1 - 0.4 * t));
    rc = mul(rc, (1 - 0.16 * q * q) * (0.92 + 0.16 * N.fbm(x * 9, y * 30, 3)));
    if (aq < 0.04) {
      const on = t < 0.1 ? 0.55 : fract(z * 2.2 + 0.3) < 0.4 ? 1 : 0;
      rc = mix(rc, C.roadPaint, on * (0.3 + 0.15 * t));
    }
    if (Math.abs(aq - 0.9) < 0.03) rc = mix(rc, C.roadEdge, 0.4);
    c = rc;
    const e = 0.004;
    const slope = (roadX(t + e) - roadX(t - e)) / (2 * e * (1 - VH));
    const fan = (q * (roadHW(t + e) - roadHW(t - e))) / (2 * e * (1 - VH));
    ang = Math.atan2(1, slope + fan);
  } else if (aq < 1.45) {
    c = mix(c, mul(C.shoulder, 0.95 - 0.3 * sst(0.3, 1, t)), (1 - (aq - 1) / 0.45) * 0.6);
  }
  return { c, kind, ang, t };
}

const blob = (x, y, cx, cy, rx, ry) =>
  Math.hypot((x - cx) / rx, (y - cy) / ry) + (N.fbm(x * 22 + cx * 9, y * 22, 3) - 0.5) * 0.7;

const OAK = [
  [0.168, 0.078, 0.082, 0.042],
  [0.112, 0.07, 0.05, 0.034],
  [0.228, 0.066, 0.055, 0.036],
  [0.17, 0.106, 0.05, 0.03],
  [0.165, 0.05, 0.066, 0.026],
].map((b) => [HX + (0.168 + (b[0] - 0.168) * 0.72) * TS, HY - b[1] * 0.72 * TS, b[2] * 0.72 * TS, b[3] * 0.72 * TS]);
const TRUNK_X = HX + 0.168 * TS;
const OAK_X0 = Math.min(...OAK.map((b) => b[0] - b[2]));
const OAK_X1 = Math.max(...OAK.map((b) => b[0] + b[2]));

function yardTrees(x, y) {
  if (y > HY + 0.004 || y < HY - 0.16 || x < OAK_X0 - 0.03 || x > OAK_X1 + 0.03) return false;
  if (Math.abs(x - TRUNK_X + (HY - y) * 0.12) < 0.0055 + 0.006 * Math.exp(-(HY - y) / 0.006) && y > HY - 0.05) return true;
  let v = 9;
  for (const [cx, cy, rx, ry] of OAK) v = Math.min(v, blob(x, y, cx, cy, rx, ry));
  if (v >= 1) return false;
  return !(v > 0.5 && N.noise(x * 85, y * 85) > 0.76);
}

const LAMP = [HX - 0.012 * HS, HY - 0.015 * HS];
const WINDOW = [HX - 0.042 * HS, HY - 0.0105 * HS];
const POSTS = [-0.062, -0.0405, -0.0205, -0.0005];

function houseColor(x, y) {
  const lx = (x - HX) / HS;
  const ly = (HY - y) / HS;
  if (ly < 0 || ly > 0.085 || lx < -0.07 || lx > 0.06) return null;
  const warm = (r) => 0.85 * Math.exp(-((r / 0.011) ** 2)) + 0.35 * Math.exp(-((r / 0.03) ** 2));
  const lampR = Math.hypot(lx + 0.012, ly - 0.015);
  const winR = Math.hypot(lx + 0.042, ly - 0.0105);

  const gd = Math.abs(lx - 0.025);
  const eave = 0.081 - gd * (0.034 / 0.029);
  if (gd < 0.031 && ly > 0.044 && ly > eave - 0.004 && ly < eave + 0.0008) return C.roofDark;
  if (lx >= 0 && lx <= 0.05) {
    if (ly <= 0.05) {
      if (lx > 0.018 && lx < 0.031 && ((ly > 0.009 && ly < 0.025) || (ly > 0.034 && ly < 0.047))) return C.darkWindow;
      return mix(mix(C.wall, C.wallShade, 0.45 * (1 - ly / 0.05) + 0.25 * (lx / 0.05)), C.lampGlow, 0.25 * Math.exp(-lx / 0.008) * Math.exp(-ly / 0.03));
    }
    if (ly < eave) return C.wall;
    return null;
  }
  if (lx < 0 && lx >= -0.066) {
    if (ly > 0.046 && ly < 0.064 && lx > -0.041 && lx < -0.032) return C.wallShade;
    if (ly >= 0.03 && ly <= 0.05) {
      if (lx > -0.064 + ((ly - 0.03) / 0.02) * 0.01) return mix(C.roof, C.roofEdge, sst(0.046, 0.05, ly) * 0.5);
      return null;
    }
    if (ly >= 0.025 && ly < 0.03) return lx > -0.06 ? mix(C.wall, C.wallShade, 0.4) : null;
    if (ly >= 0.019 && ly < 0.025) return C.porchRoof;
    if (ly >= 0.019 || lx < -0.0635) return null;
    if (lx > -0.05 && lx < -0.034 && ly > 0.005 && ly < 0.016) {
      const k = Math.hypot((lx + 0.042) / 0.008, (ly - 0.0105) / 0.0055);
      return mix(C.lampCore, C.amberLight, clamp(k * 0.7));
    }
    if (lampR < 0.0024) return C.lampCore;
    for (const p of POSTS) {
      if (Math.abs(lx - p) < 0.0013) return mix(C.post, C.lampGlow, 0.5 * clamp(warm(lampR) + warm(winR)));
    }
    if (lx > -0.027 && lx < -0.018 && ly < 0.017) return mix(C.amber, C.amberLight, 0.5);
    return mix(C.wallShade, C.amber, clamp(0.1 + warm(lampR) * 0.7 + warm(winR) * 0.55));
  }
  return null;
}

function scene(x, y) {
  let c;
  let kind;
  let ang;
  let t = 0;
  const s = y / VH;
  if (y < VH) {
    c = skyColor(x, y);
    kind = "sky";
    ang = -0.1 + 0.09 * x + (N.fbm(x * 0.7 + 7, y * 1.2 + 2, 2) - 0.5) * (0.3 + 1.1 * (1 - sst(0.3, 0.8, s)));
    if (highCloud(x, y) > 0.25) ang = -0.07 + (N.noise(x * 4, y * 9) - 0.5) * 0.3;
    const ridge = VH - 0.026 - 0.03 * N.fbm(x * 1.3 + 20, 2.2, 3);
    if (y > ridge) {
      c = mix(c, C.hazeRidge, 0.5);
      kind = "ridge";
      ang = 0;
    }
    const top = farTreeTop(x);
    if (y > top) {
      c = mix(C.treeFar, C.treeMid, 0.5 * N.fbm(x * 28, y * 28, 3));
      c = mix(c, C.treeRim, (1 - clamp((y - top) / 0.02)) * 0.3);
      kind = "ridge";
      ang = (N.noise(x * 9, y * 30) - 0.5) * 0.5;
    }
    const tr = groveAt(x, y);
    if (tr) {
      const tex = N.fbm(x * 34, y * 34, 3);
      c = mix(mix(C.treeDark, C.treeMid, sst(0.45, 0.75, tex) * 0.75), C.hazeRidge, tr.far);
      kind = "tree";
    }
  } else {
    const info = landInfo(x, y);
    ({ c, kind, ang, t } = info);
  }
  const mist = Math.exp(-(((y - (VH + 0.005)) / 0.013) ** 2)) * (0.3 + 0.7 * N.fbm(x * 2 + 5, y * 30, 3));
  c = mix(c, C.mist, clamp(mist * (kind === "road" ? 0.3 : 0.75)));

  if (yardTrees(x, y)) {
    const tex = N.fbm(x * 30 + 4, y * 30, 3);
    c = mix(mix(C.treeDark, C.treeMid, sst(0.48, 0.78, tex) * 0.6), C.hazeRidge, 0.12 + 0.16 * sst(HY - 0.05, HY - 0.11, y));
    kind = "tree";
  }
  const hc = houseColor(x, y);
  if (hc) {
    c = hc;
    kind = "house";
    ang = 0;
  }
  if (kind === "tree") ang = Math.PI / 2 + (N.noise(x * 40, y * 40) - 0.5) * 1.6;

  if (kind !== "house") {
    const r = Math.min(
      Math.hypot(x - WINDOW[0], (y - WINDOW[1]) * 1.2),
      Math.hypot(x - LAMP[0], (y - LAMP[1]) * 1.2) * 1.3,
    );
    let g = 0.6 * Math.exp(-((r / 0.028) ** 2)) + 0.24 * Math.exp(-((r / 0.075) ** 2)) + 0.04 * Math.exp(-((r / 0.2) ** 2));
    if (kind === "sky" || kind === "ridge" || kind === "tree") g *= 0.45;
    c = mix(c, C.amber, clamp(g));
    if (y > HY) {
      const dy = y - HY;
      const sp = Math.exp(-(((x - (HX - 0.05 - dy * 0.5)) / (0.045 + dy * 1.9)) ** 2)) * Math.exp(-dy / 0.028) * 0.7;
      c = mix(c, C.spillCore, sp);
    }
  }
  return { c, kind, ang, t };
}

const STYLE = {
  sky: { len: 10, wm: 1, jit: 0.04, dry: 0.45, tol: 0.2, fine: 0.15, pickup: 0.12, thick: 0.3 },
  ridge: { len: 4, wm: 0.8, jit: 0.03, dry: 0.4, tol: 0.07, fine: 0.6, pickup: 0.08, thick: 0.45 },
  tree: { len: 2, wm: 0.7, jit: 0.06, dry: 0.25, tol: 0.09, fine: 1, pickup: 0.04, thick: 0.9 },
  field: { len: 3.2, wm: 1, jit: 0.05, dry: 0.5, tol: 0.09, fine: 0.8, pickup: 0.07, thick: 0.75 },
  road: { len: 7, wm: 0.9, jit: 0.04, dry: 0.45, tol: 0.08, fine: 0.8, pickup: 0.06, thick: 0.6 },
  house: { len: 1.6, wm: 0.5, jit: 0.025, dry: 0.1, tol: 0.05, fine: 1, pickup: 0.02, thick: 0.8 },
};

const px = (x) => x * U;
const jitterColor = (c, k) => {
  const v = 1 + (rand() - 0.5) * 2 * k;
  return [c[0] * v + (rand() - 0.5) * k * 0.5, c[1] * v + (rand() - 0.5) * k * 0.5, c[2] * v + (rand() - 0.5) * k * 0.5];
};

function trace(x, y, info, w, lenMul) {
  const st = STYLE[info.kind];
  const step = w * 0.5;
  const half = Math.max(2, Math.round((st.len * lenMul * (0.6 + 0.8 * rand()) * w) / step / 2));
  const arm = (sign) => {
    const out = [];
    let cx = x;
    let cy = y;
    let dx = Math.cos(info.ang) * sign;
    let dy = Math.sin(info.ang) * sign;
    for (let i = 0; i < half; i++) {
      cx += dx * step;
      cy += dy * step;
      if (cx < -0.05 || cx > A + 0.05 || cy < -0.05 || cy > 1.05) break;
      const n = scene(cx, cy);
      if (i > 0 && dist(n.c, info.c) > st.tol) break;
      out.push([cx, cy]);
      const nx = Math.cos(n.ang);
      const ny = Math.sin(n.ang);
      const flip = nx * dx + ny * dy < 0 ? -1 : 1;
      dx = nx * flip;
      dy = ny * flip;
    }
    return out;
  };
  const sign = rand() < 0.5 ? 1 : -1;
  const back = arm(-sign).reverse();
  const fwd = arm(sign);
  return [...back, [x, y], ...fwd].map(([a, b]) => [px(a), px(b)]);
}

function paintLayer({ w, spacing, thresh, prob, lenMul = 1, opacity = 0.92, thick = 1, only }) {
  const pts = [];
  for (let gy = -spacing; gy < OUT_H + spacing; gy += spacing) {
    for (let gx = -spacing; gx < OUT_W + spacing; gx += spacing) {
      pts.push([gx + rand() * spacing, gy + rand() * spacing]);
    }
  }
  for (let i = pts.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pts[i], pts[j]] = [pts[j], pts[i]];
  }
  let painted = 0;
  for (const [gx, gy] of pts) {
    const x = gx / OUT_H;
    const y = gy / OUT_H;
    const info = scene(x, y);
    if (only && !only(info, x, y)) continue;
    const st = STYLE[info.kind];
    const ww = (w * st.wm) / OUT_H;
    if (thresh > 0) {
      const cur = P.sampleAvg(gx * S, gy * S, w * S * 0.3);
      if (!(dist(cur, info.c) > thresh * (2 - st.fine) || rand() < prob * st.fine)) continue;
    }
    const path = trace(x, y, info, ww, lenMul);
    if (path.length < 2) continue;
    let col = info.c;
    if (info.kind === "field" && rand() < 0.13) {
      const other = FIELD[Math.floor(rand() * FIELD.length)];
      col = mix(col, mul(other.b, (col[0] + col[1] + col[2]) / (other.b[0] + other.b[1] + other.b[2])), 0.45);
    }
    P.stroke(path, ww * U, jitterColor(col, st.jit), {
      opacity,
      dry: st.dry,
      thick: thick * st.thick * (info.kind === "field" ? 0.6 + 0.9 * info.t : 1),
      pickup: st.pickup,
      jitter: 0.035 + st.jit * 0.4,
    });
    painted++;
  }
  console.log(`  brush ${w}px: ${painted} strokes`);
}

function ground() {
  P.fill(C.ground);
  for (let i = 0; i < 700; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const a = rand() * Math.PI;
    const l = (120 + rand() * 260) * S;
    P.stroke(
      [
        [x - Math.cos(a) * l, y - Math.sin(a) * l],
        [x + Math.cos(a) * l, y + Math.sin(a) * l],
      ],
      (50 + rand() * 50) * S,
      jitterColor(C.ground, 0.1),
      { opacity: 0.7, dry: 0.5, thick: 0.6, pickup: 0.1 },
    );
  }
}

function cloudAccents() {
  let n = 0;
  for (let i = 0; i < 12000 && n < 170; i++) {
    const x = rand() * A;
    const y = (0.15 + rand() * 0.82) * VH;
    const isLow = y / VH > 0.66;
    const f = isLow ? lowCloud : highCloud;
    const dy = isLow ? 0.009 : 0.02;
    const d = f(x, y);
    const under = (d - f(x, y + dy)) * 2.4;
    if (d < 0.2 || under < 0.3 || y / VH < 0.34) continue;
    const gx = glowAt(x);
    if (rand() > gx * gx) continue;
    const len = (isLow ? 0.03 : 0.05) + rand() * 0.08;
    const slope = isLow ? 0.02 : 0.07;
    const base = isLow ? mix(C.cloudLit, C.cloudLitWarm, gx * 0.9) : mix(C.cloudRose, C.cloudLitWarm, gx * 0.85);
    const col = mix(base, C.cream, rand() * 0.3);
    const y2 = y + dy * 0.5;
    if ([-1, -0.5, 0, 0.5, 1].some((u) => scene(x + u * len, y2 - slope * u * len).kind !== "sky")) continue;
    P.stroke(
      [
        [px(x - len), px(y2 + slope * len + (rand() - 0.5) * 0.004)],
        [px(x), px(y2)],
        [px(x + len), px(y2 - slope * len + (rand() - 0.5) * 0.004)],
      ],
      (isLow ? 3 + rand() * 4 : 5 + rand() * 8) * S,
      jitterColor(col, 0.03),
      { opacity: 0.2 + 0.5 * gx, dry: 0.8, thick: 1.3, pickup: 0.12 },
    );
    n++;
  }
}

function stars() {
  for (let i = 0; i < 26; i++) {
    const x = rand() * A;
    const y = 0.02 + rand() * 0.2;
    if (highCloud(x, y) > 0.1) continue;
    const r = (0.9 + rand() * 0.9) * S;
    P.dab(px(x), px(y), r, mix(C.cream, C.pale, rand() * 0.5), { opacity: 0.35 + rand() * 0.5, thick: 1.6, length: r * 1.2, bristles: 1 });
  }
  P.dab(px(0.33), px(0.105), 2.1 * S, C.cream, { opacity: 0.95, thick: 2.2, length: 2.2 * S, bristles: 1 });
}

function treeAccents() {
  const leaf = (x, y, lit, size) => {
    const info = scene(x, y);
    let col = lit ? mix(info.c, C.leafLit, 0.45 + 0.25 * rand()) : mul(info.c, 0.84 + 0.12 * rand());
    if (x > OAK_X0 - 0.01 && x < TRUNK_X) col = mix(col, C.amber, 0.22 * rand() * Math.exp(-(x - OAK_X0) / 0.05) * sst(HY - 0.09, HY - 0.02, y));
    const len = (4 + rand() * 9) * size * S;
    const a = -0.4 + (rand() - 0.5) * 2.2;
    P.stroke(
      [
        [px(x), px(y)],
        [px(x) + Math.cos(a) * len, px(y) + Math.sin(a) * len],
      ],
      (2.5 + rand() * 5.5) * size * S,
      jitterColor(col, 0.06),
      { opacity: 0.8, dry: 0.5, thick: 1.4, ragged: 0.3, taper: 0.6, pickup: 0.1 },
    );
  };
  for (let i = 0; i < 12000; i++) {
    const x = rand() * A;
    const y = VH - rand() * 0.125;
    const tr = groveAt(x, y);
    if (!tr || houseColor(x, y) || yardTrees(x, y)) continue;
    const lit = !groveAt(x - 0.005, y - 0.003) || rand() < 0.1;
    leaf(x, y, lit, tr.kind === "spire" ? 0.6 : 0.75);
  }
  for (const [cx, cy, rx, ry] of OAK) {
    for (let i = 0; i < 46; i++) {
      const a0 = Math.PI * (1.0 + rand() * 0.75);
      const span = 0.25 + rand() * 0.5;
      const rr = 0.25 + rand() * 0.68;
      const lit = rr > 0.6 && a0 < Math.PI * 1.55;
      const pts = [];
      for (let k = 0; k <= 5; k++) {
        const a = a0 + (span * k) / 5;
        pts.push([px(cx + Math.cos(a) * rx * rr), px(cy + Math.sin(a) * ry * rr)]);
      }
      const base = scene(cx + Math.cos(a0) * rx * rr, cy + Math.sin(a0) * ry * rr);
      if (base.kind !== "tree") continue;
      const col = lit ? mix(base.c, C.leafLit, 0.5 + 0.25 * rand()) : mix(mul(base.c, 0.9), C.treeMid, rand() * 0.5);
      P.stroke(pts, (5 + rand() * 8) * TS * S, jitterColor(col, 0.05), { opacity: 0.8, dry: 0.55, thick: 1.5, ragged: 0.25, pickup: 0.1 });
    }
  }
  for (let i = 0; i < 2600; i++) {
    const x = OAK_X0 - 0.03 + rand() * (OAK_X1 - OAK_X0 + 0.06);
    const y = HY - 0.16 + rand() * 0.165;
    if (!yardTrees(x, y) || houseColor(x, y)) continue;
    const lit = !yardTrees(x - 0.01, y - 0.008) && rand() < 0.75;
    leaf(x, y, lit, 0.7);
  }
  for (const [dx, dy] of [[-0.03, -0.062], [0.026, -0.058], [-0.006, -0.07]]) {
    P.stroke(
      [
        [px(TRUNK_X - 0.005), px(HY - 0.03)],
        [px(TRUNK_X - 0.005 + dx * 0.5), px(HY - 0.03 + dy * 0.55)],
        [px(TRUNK_X - 0.005 + dx), px(HY - 0.03 + dy)],
      ],
      2.6 * S,
      mul(C.treeDark, 0.85),
      { opacity: 0.85, dry: 0.4, taper: 0.2, tip: 0.6, spacing: 1.3 * S, thick: 1.2 },
    );
  }
  P.stroke([[px(TRUNK_X), px(HY + 0.003)], [px(TRUNK_X - 0.006), px(HY - 0.045)]], 10 * S, mul(C.treeDark, 0.85), {
    opacity: 0.95,
    dry: 0.15,
    tip: 0.35,
    spacing: 1.6 * S,
    thick: 1.4,
  });
}

function hedgerows() {
  for (let j = 3; j < BAND_T.length - 1; j++) {
    let x = -0.02;
    while (x < A) {
      const wv = 0.05 * (N.fbm(x * 1.1 + 2, 5.5, 2) - 0.5);
      const t = (BAND_T[j] - wv * 0.12) / (1 + wv);
      const len = (0.05 + rand() * 0.12) * (0.4 + t * 2);
      const x2 = x + len;
      const wv2 = 0.05 * (N.fbm(x2 * 1.1 + 2, 5.5, 2) - 0.5);
      const t2 = (BAND_T[j] - wv2 * 0.12) / (1 + wv2);
      const onRoad = Math.abs((x + len / 2 - roadX(t)) / roadHW(t)) < 1.5;
      if (!onRoad && rand() < 0.5) {
        const base = scene(x + len / 2, landY(t)).c;
        const h = (0.003 + rand() * 0.006) * (0.3 + t * 2.2);
        P.stroke(
          [
            [px(x), px(landY(t) - h * 0.5)],
            [px(x + len / 2), px(landY((t + t2) / 2) - h * (0.5 + rand() * 0.4))],
            [px(x2), px(landY(t2) - h * 0.5)],
          ],
          Math.max(2, h * U * 1.6),
          jitterColor(mix(base, C.hedge, 0.4), 0.05),
          { opacity: 0.6, dry: 0.7, thick: 1.2, ragged: 0.3, pickup: 0.2 },
        );
      }
      x = x2 + rand() * 0.02 * (0.4 + t * 2);
    }
  }
}

function furrowAccents() {
  for (let i = 0; i < 1500; i++) {
    const x = rand() * A;
    const t = 0.08 + Math.pow(rand(), 0.8) * 0.92;
    const y = landY(t);
    const info = scene(x, y);
    if (info.kind !== "field") continue;
    const path = trace(x, y, info, (2.5 + 5 * t) / OUT_H, 1.6 + rand() * 1.4);
    if (path.length < 3) continue;
    const light = rand() < 0.5;
    const col = light ? mix(info.c, C.cream, 0.12 + 0.1 * rand()) : mul(info.c, 0.78);
    P.stroke(path, (1.6 + 3.5 * t) * S, jitterColor(col, 0.05), { opacity: 0.6, dry: 0.8, thick: 1.2, pickup: 0.1 });
  }
}

function roadAccents() {
  for (let i = 0; i < 760; i++) {
    const t = 0.02 + Math.pow(rand(), 1.3) * 0.98;
    const q = (rand() - 0.5) * 1.8;
    const x = roadX(t) + q * roadHW(t);
    const y = landY(t);
    const info = scene(x, y);
    if (info.kind !== "road") continue;
    const path = trace(x, y, info, (2 + 8 * t) / OUT_H, 2.4);
    if (path.length < 3) continue;
    const sheen = rand() < 0.45;
    const col = sheen ? mix(info.c, C.roadSheen, 0.34 * (1 - 0.5 * t)) : mul(info.c, 0.8);
    P.stroke(path, (2 + 12 * t * rand()) * S, jitterColor(col, 0.05), { opacity: 0.55, dry: 0.9, thick: 1.2, pickup: 0.12, ragged: 0.3 });
  }
  for (let k = 3; k < 40; k++) {
    const za = (k - 0.3) / 2.2;
    const zb = (k + 0.1) / 2.2;
    const ta = 1 / za - 0.03;
    const tb = 1 / zb - 0.03;
    if (ta > 1.05 || tb < 0.085 || rand() < 0.12) continue;
    const cut = (tb - ta) * rand() * 0.35;
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const t = ta + ((tb - cut - ta) * j) / 6;
      pts.push([px(roadX(t) + (rand() - 0.5) * roadHW(t) * 0.03), px(landY(t))]);
    }
    const tm = (ta + tb) / 2;
    const col = mix(mix(C.roadPaint, C.roadSheen, 0.35 * (1 - tm)), C.roadFar, 0.45);
    P.stroke(pts, Math.max(1.6, roadHW(tm) * 0.07 * U), jitterColor(col, 0.03), {
      opacity: 0.42 + 0.14 * tm,
      dry: 0.45,
      thick: 1.8,
      pickup: 0.1,
      ragged: 0.2,
    });
  }
}

function farRoad() {
  for (let pass = 0; pass < 3; pass++) {
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const t = 0.003 + (0.13 * k) / 16;
      pts.push([px(roadX(t) + (rand() - 0.5) * roadHW(t) * 0.5), px(landY(t))]);
    }
    for (let k = 0; k < pts.length - 4; k += 2) {
      const t = 0.003 + (0.13 * (k + 2)) / 16;
      const col = mix(mix(C.roadSheen, C.roadFar, 0.25 + sst(0.02, 0.13, t) * 0.6), C.spillCore, 0.35 * Math.exp(-t / 0.02));
      P.stroke(pts.slice(k, k + 5), Math.max(2, roadHW(t) * 1.25 * U), jitterColor(col, 0.02), {
        opacity: 0.38,
        dry: 0.2,
        thick: 0.9,
        pickup: 0.25,
        ragged: 0.02,
        taper: 0,
      });
    }
  }
  const from = [roadX(0.03), landY(0.03)];
  const to = [HX - 0.024 * HS, HY + 0.003];
  for (let pass = 0; pass < 3; pass++) {
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const u = k / 6;
      pts.push([px(from[0] + (to[0] - from[0]) * u), px(from[1] + (to[1] - from[1]) * Math.pow(u, 0.6) + (rand() - 0.5) * 0.002)]);
    }
    P.stroke(pts, (3.2 + pass) * S, jitterColor(mix(C.drive, C.driveWarm, 0.3 + 0.25 * pass), 0.03), {
      opacity: 0.55,
      dry: 0.4,
      thick: 1.1,
      pickup: 0.2,
      taper: 0.4,
    });
  }
}

function grass() {
  const tones = [hex("#8C8058"), hex("#A89B70"), hex("#5B7462"), hex("#27324E"), hex("#3D5C60"), hex("#6E6646"), hex("#1F2845")];
  const shade = (t) => 0.84 - 0.42 * sst(0, 0.85, t);
  const offRoad = (x, t) => Math.abs((x - roadX(t)) / roadHW(t)) > 1.03;
  for (let i = 0; i < 2400; i++) {
    const t = 0.45 + Math.pow(rand(), 0.7) * 0.58;
    const x = rand() * A;
    if (!offRoad(x, t)) continue;
    const y = landY(t);
    if (rand() > sst(0.4, 0.6, N.fbm(x * 2.6 + 11, y * 7, 3) + 0.25 * (t - 0.6))) continue;
    const base = scene(x, Math.min(0.999, y)).c;
    const col = mul(mix(base, C.navy, 0.25 + 0.25 * rand()), 0.8 + 0.3 * rand());
    const hp = px((0.02 + rand() * 0.035) * t);
    const lean = (rand() - 0.5) * 0.9 + 0.2;
    P.stroke(
      [
        [px(x), px(y)],
        [px(x) + lean * hp * 0.4, px(y) - hp * 0.6],
        [px(x) + lean * hp, px(y) - hp],
      ],
      (16 + rand() * 22) * t * S,
      jitterColor(col, 0.06),
      { opacity: 0.6, dry: 0.6, thick: 1.6, pickup: 0.15, ragged: 0.3 },
    );
  }
  for (let i = 0; i < 3400; i++) {
    const t = 0.36 + Math.pow(rand(), 0.6) * 0.67;
    const verge = rand() < 0.4;
    const xc = roadX(t);
    const hw = roadHW(t);
    const x = verge ? xc + (rand() < 0.5 ? -1 : 1) * hw * (1.04 + rand() * rand() * 0.5) : rand() * A;
    if (!offRoad(x, t) || x < -0.03 || x > A + 0.03) continue;
    const y = landY(t);
    const drift = N.fbm(x * 3.2 + 40, y * 9, 3) + 0.3 * (t - 0.6);
    if (!verge && rand() > sst(0.4, 0.62, drift)) continue;
    const base = scene(x, Math.min(0.999, y)).c;
    const lampSide = Math.exp(-(((x - HX) / 0.5) ** 2));
    const blades = 5 + Math.floor(rand() * 8);
    const scale = 0.15 + t * t * 1.25;
    for (let k = 0; k < blades; k++) {
      const r = rand();
      const pick = tones[Math.floor(rand() * tones.length)];
      let col = r < 0.45 ? mul(mix(base, pick, 0.3), 0.7) : mix(base, mul(pick, shade(t) * 1.25), 0.5);
      if (r > 0.9) col = mix(col, mul(C.amberLight, 0.55), 0.35 * lampSide);
      else if (r > 0.78) col = mix(col, mul(C.skyTip, 0.75), 0.4);
      const hp = px((0.022 + rand() * rand() * 0.07) * scale);
      const lean = (rand() - 0.5) * 1.3 + 0.15;
      const x0 = px(x + (rand() - 0.5) * 0.02 * scale);
      const y0 = px(y + (rand() - 0.5) * 0.006 * scale);
      P.stroke(
        [
          [x0, y0],
          [x0 + lean * hp * 0.25, y0 - hp * 0.55],
          [x0 + lean * hp * 0.9, y0 - hp],
        ],
        (5 + rand() * 7) * (0.25 + t * t) * S,
        jitterColor(col, 0.06),
        { opacity: 0.85, dry: 0.45, thick: 2.1, pickup: 0.08, taper: 0.2, tip: 0.7, ragged: 0.2 },
      );
    }
  }
}

function houseAccents() {
  const hx = (lx) => px(HX + lx * HS);
  const hy = (ly) => px(HY - ly * HS);
  const line = (a, b, w, col, o = {}) =>
    P.stroke([[hx(a[0]), hy(a[1])], [hx(b[0]), hy(b[1])]], w * S, jitterColor(col, 0.02), {
      opacity: 0.95,
      dry: 0.08,
      ragged: 0.04,
      taper: 0.1,
      pickup: 0.02,
      thick: 1.2,
      spacing: 1.4 * S,
      ...o,
    });

  for (let i = 0; i < 6; i++) {
    const lx = 0.0045 + i * 0.0082;
    const top = 0.081 - Math.abs(lx - 0.025) * (0.034 / 0.029) - 0.007;
    const tone = 0.1 + 0.3 * (lx / 0.05) + 0.12 * rand();
    line([lx, 0.0015], [lx, 0.028], 11, mix(C.wall, C.wallShade, tone + 0.3), { spacing: 3.2 * S, thick: 0.6, ragged: 0.1, pickup: 0.08 });
    line([lx, 0.024], [lx, Math.max(0.03, top)], 11, mix(C.wall, C.wallShade, tone), { spacing: 3.2 * S, thick: 0.6, ragged: 0.1, pickup: 0.08 });
  }
  for (const lx of [0.011, 0.0345, 0.043]) {
    line([lx, 0.002], [lx + 0.0004, 0.046], 1.2, mix(C.wall, C.wallShade, 0.75), { opacity: 0.5, dry: 0.5 });
  }
  for (const ly of [0.017, 0.0405]) {
    line([0.0245, ly - 0.0075], [0.0245, ly + 0.0075], 8.5, C.darkWindow, { ragged: 0.02, taper: 0, dry: 0 });
    line([0.0188, ly - 0.0078], [0.0188, ly + 0.0078], 1.2, mix(C.cream, C.wall, 0.35), { opacity: 0.85 });
    line([0.0182, ly - 0.0082], [0.031, ly - 0.0082], 1.2, mix(C.cream, C.wall, 0.45), { opacity: 0.8 });
    line([0.0215, ly + 0.003], [0.0275, ly + 0.0055], 1.2, mix(C.darkWindow, C.pale, 0.35), { opacity: 0.6 });
  }
  line([0.0, 0.0006], [0.051, 0.0006], 2.6, mul(C.treeDark, 0.9), { opacity: 0.85 });
  line([-0.005, 0.0455], [0.025, 0.0805], 3, C.roofDark);
  line([0.055, 0.0455], [0.025, 0.0805], 3, C.roofDark);
  line([-0.004, 0.048], [0.025, 0.082], 1.3, mix(C.roofEdge, C.pale, 0.3), { opacity: 0.75 });

  for (let i = 0; i < 4; i++) {
    const ly = 0.0325 + i * 0.0048;
    const left = -0.064 + ((ly - 0.03) / 0.02) * 0.01;
    line([left, ly], [-0.001, ly + 0.0004], 7.5, mix(C.roof, C.roofEdge, 0.02 + 0.09 * i), { spacing: 2.6 * S, thick: 0.7, ragged: 0.08 });
  }
  line([-0.054, 0.0502], [-0.001, 0.0502], 1.4, mix(C.roofEdge, C.pale, 0.3), { thick: 1.6, opacity: 0.8 });
  line([-0.0365, 0.047], [-0.0365, 0.0635], 6, C.wallShade);
  line([-0.059, 0.0272], [-0.001, 0.0272], 3.4, mix(C.wall, C.wallShade, 0.4));
  line([-0.067, 0.0215], [0.001, 0.0215], 4, C.porchRoof);
  line([-0.067, 0.0243], [0.001, 0.0243], 1.3, mix(C.roofEdge, C.amberLight, 0.3), { thick: 1.5, opacity: 0.7 });
  line([-0.064, 0.0004], [0.001, 0.0004], 2.4, mix(C.wallShade, C.spill, 0.5));
  line([-0.0225, 0.001], [-0.0225, 0.0165], 8, mix(C.amber, C.amberLight, 0.55), { thick: 1.8 });
  line([-0.0275, 0.001], [-0.0275, 0.0172], 1.6, mix(C.door, C.amber, 0.3));
  for (const lx of POSTS) {
    const warm = Math.exp(-(((lx + 0.027) / 0.03) ** 2));
    line([lx, 0.0005], [lx, 0.0195], 2.3, mix(C.post, C.lampGlow, 0.45 * warm), { thick: 1.6 });
  }

  const wx = px(WINDOW[0]);
  const wy = px(WINDOW[1]);
  P.dab(wx, wy, 0.0075 * HS * U, C.amber, { angle: 0, length: 0.017 * HS * U, opacity: 0.95, thick: 1.6, jitter: 0.03 });
  P.dab(wx, wy, 0.006 * HS * U, C.amberLight, { angle: 0, length: 0.014 * HS * U, opacity: 0.95, thick: 2.2, jitter: 0.03 });
  P.dab(wx, wy - 0.0005 * U, 0.0046 * HS * U, C.lampCore, { angle: 0, length: 0.011 * HS * U, opacity: 0.95, thick: 3, jitter: 0.02 });
  line([-0.042, 0.005], [-0.042, 0.016], 1.4, mix(C.amber, C.door, 0.55), { opacity: 0.8 });
  line([-0.05, 0.0105], [-0.034, 0.0105], 1.4, mix(C.amber, C.door, 0.55), { opacity: 0.8 });
  P.dab(px(LAMP[0]), px(LAMP[1]), 3.2 * S, C.amberLight, { opacity: 0.95, thick: 2.4, length: 3 * S });
  P.dab(px(LAMP[0]), px(LAMP[1]), 1.9 * S, C.lampCore, { opacity: 1, thick: 3.2, length: 2 * S });

  const sx = HX - 0.05 * HS + 0.02;
  for (let i = 0; i < 70; i++) {
    const dy = 0.002 + rand() * rand() * 0.06;
    const x = sx - dy * 0.5 + (rand() + rand() + rand() - 1.5) * (0.05 + dy * 2);
    const y = HY + dy;
    const info = scene(x, y);
    if (info.kind === "house") continue;
    const local = i % 4 === 0;
    const len = (8 + rand() * 22) * S;
    P.stroke(
      [
        [px(x) - len, px(y)],
        [px(x) + len, px(y) + (rand() - 0.5) * 4 * S],
      ],
      (2 + rand() * 3.5) * S,
      jitterColor(local ? mul(info.c, 0.8) : mix(info.c, C.spillCore, 0.45 * Math.exp(-dy / 0.03)), 0.04),
      { opacity: 0.4, dry: 0.8, thick: 1.2, pickup: 0.15, ragged: 0.3 },
    );
  }
}

function halo() {
  const r = 0.26 * U;
  const cx = px((WINDOW[0] + LAMP[0]) / 2);
  const cy = px(WINDOW[1]);
  P.glaze(cx - r, cy - r, cx + r, cy + r, (x, y) => {
    const d = Math.hypot(x - cx, (y - cy) * 1.15) / U;
    const a = 0.24 * Math.exp(-((d / 0.035) ** 2)) + 0.11 * Math.exp(-((d / 0.1) ** 2));
    return a > 0.003 ? [C.amberLight[0], C.amberLight[1], C.amberLight[2], a] : null;
  });
}

console.log(`painting ${W}x${H} (scale ${S})`);
const t0 = performance.now();
ground();
paintLayer({ w: 130, spacing: 62, thresh: 0, prob: 1, opacity: 0.95, thick: 0.8, lenMul: 0.6, only: (info) => info.kind === "sky" });
paintLayer({ w: 84, spacing: 46, thresh: 0, prob: 1, opacity: 0.92, thick: 0.85, lenMul: 0.8 });
paintLayer({ w: 36, spacing: 23, thresh: 0.03, prob: 0.9, opacity: 0.9, thick: 0.9 });
paintLayer({ w: 19, spacing: 12, thresh: 0.04, prob: 0.5, opacity: 0.9 });
paintLayer({ w: 9.5, spacing: 6.5, thresh: 0.045, prob: 0.16, opacity: 0.9, thick: 1.1 });
paintLayer({ w: 5, spacing: 3.6, thresh: 0.055, prob: 0.03, opacity: 0.92, thick: 1.2 });
paintLayer({
  w: 2.6,
  spacing: 2.2,
  thresh: 0.07,
  prob: 0,
  opacity: 0.95,
  thick: 1.2,
  only: (info, x, y) => info.kind === "house" || info.kind === "road" || Math.hypot(x - HX, y - HY) < 0.2,
});
cloudAccents();
stars();
treeAccents();
hedgerows();
furrowAccents();
roadAccents();
farRoad();
grass();
houseAccents();
halo();

const raw = P.finish();
await mkdir(path.dirname(outBase), { recursive: true });
const image = sharp(raw, { raw: { width: W, height: H, channels: 3 } });
const sized = S === 1 ? image : image.resize(OUT_W, OUT_H, { kernel: "lanczos3" });
await sized.clone().png({ compressionLevel: 9 }).toFile(`${outBase}.png`);
await sized.clone().webp({ quality: 90 }).toFile(`${outBase}.webp`);
console.log(`wrote ${outBase}.png and .webp in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
