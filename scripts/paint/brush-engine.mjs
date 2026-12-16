export function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise(seed) {
  const rand = mulberry32(seed);
  const perm = new Uint8Array(512);
  const val = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    perm[i] = i;
    val[i] = rand();
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const at = (xi, yi) => val[perm[(perm[xi & 255] + yi) & 255]];

  function noise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let xf = x - xi;
    let yf = y - yi;
    xf = xf * xf * (3 - 2 * xf);
    yf = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  }

  function fbm(x, y, octaves = 5) {
    let amp = 0.5;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise(x * freq + i * 17.3, y * freq + i * 9.1);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  }

  return { noise, fbm };
}

/* A software oil brush. The canvas keeps a color layer and a paint-height
   layer. Each stroke is a bundle of bristles: every bristle lays its own
   slightly different color, runs dry at its own rate, picks up wet paint it
   crosses, and leaves a ridge in the height layer. finish() lights the
   height layer from the upper left so the ridges read as impasto. */
export class Painter {
  constructor(width, height, { seed = 1, scale = 1 } = {}) {
    this.w = width;
    this.h = height;
    this.scale = scale;
    this.rand = mulberry32(seed);
    this.noise = makeNoise(seed + 101);
    this.rgb = new Float32Array(width * height * 3);
    this.hgt = new Float32Array(width * height);
    this.scratch = new Float32Array(width * height);
    this.touched = new Int32Array(width * height);
    this.strokeCount = 0;
  }

  fill(color) {
    const { rgb } = this;
    for (let i = 0; i < rgb.length; i += 3) {
      rgb[i] = color[0];
      rgb[i + 1] = color[1];
      rgb[i + 2] = color[2];
    }
  }

  sample(x, y) {
    const xi = x < 0 ? 0 : x >= this.w ? this.w - 1 : x | 0;
    const yi = y < 0 ? 0 : y >= this.h ? this.h - 1 : y | 0;
    const i = (yi * this.w + xi) * 3;
    return [this.rgb[i], this.rgb[i + 1], this.rgb[i + 2]];
  }

  sampleAvg(x, y, r) {
    const out = [0, 0, 0];
    const taps = [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
      [r * 0.6, r * 0.6],
      [-r * 0.6, -r * 0.6],
    ];
    for (const [dx, dy] of taps) {
      const c = this.sample(x + dx, y + dy);
      out[0] += c[0];
      out[1] += c[1];
      out[2] += c[2];
    }
    out[0] /= taps.length;
    out[1] /= taps.length;
    out[2] /= taps.length;
    return out;
  }

  stroke(pts, width, color, o = {}) {
    const {
      opacity = 0.92,
      dry = 0.35,
      thick = 1,
      pickup = 0.05,
      jitter = 0.04,
      ragged = 0.12,
      spacing = 2.4 * this.scale,
      taper = 0.3,
      bristles,
      groove = 0.085,
      tip = 0,
    } = o;
    if (pts.length < 2) return;
    const { w, h, rgb, hgt, scratch, touched, rand, noise } = this;
    const sid = ++this.strokeCount;

    const n = bristles ?? Math.max(2, Math.round(width / Math.max(spacing, width * groove)));
    const br0 = (width / n) * 0.62;
    const ds = Math.max(0.6, br0 * 0.55);

    const X = [];
    const Y = [];
    let carry = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const ay = pts[i][1];
      const dx = pts[i + 1][0] - ax;
      const dy = pts[i + 1][1] - ay;
      const seg = Math.hypot(dx, dy);
      if (seg < 1e-6) continue;
      let d = carry;
      while (d < seg) {
        X.push(ax + (dx * d) / seg);
        Y.push(ay + (dy * d) / seg);
        d += ds;
      }
      carry = d - seg;
    }
    const m = X.length;
    if (m < 2) return;
    const NX = new Float32Array(m);
    const NY = new Float32Array(m);
    const look = Math.max(1, Math.round(3 / ds));
    for (let i = 0; i < m; i++) {
      const a = Math.max(0, i - look);
      const b = Math.min(m - 1, i + look);
      const tx = X[b] - X[a];
      const ty = Y[b] - Y[a];
      const tl = Math.hypot(tx, ty) || 1;
      NX[i] = -ty / tl;
      NY[i] = tx / tl;
    }
    const ahead = Math.ceil((br0 + 2) / ds);

    for (let b = 0; b < n; b++) {
      const f = n === 1 ? 0 : (b / (n - 1)) * 2 - 1;
      const edge = Math.abs(f);
      const off = (f + ((rand() - 0.5) * 1.4) / n) * width * 0.5;
      const br = br0 * (0.75 + rand() * 0.5);
      const dl = (rand() + rand() + rand() - 1.5) * 1.15 * jitter;
      let cr = color[0] * (1 + dl) + (rand() - 0.5) * jitter * 0.35;
      let cg = color[1] * (1 + dl) + (rand() - 0.5) * jitter * 0.35;
      let cb = color[2] * (1 + dl) + (rand() - 0.5) * jitter * 0.35;
      const a0 = opacity * (0.72 + 0.28 * rand()) * (1 - 0.3 * edge * edge * edge);
      const i0 = Math.floor(rand() * ragged * (0.35 + edge) * m);
      const i1 = m - Math.floor(rand() * ragged * (0.6 + edge) * m);
      if (i1 - i0 < 2) continue;
      const th = thick * (0.55 + 0.9 * rand()) * (1 + 0.7 * edge * edge * edge * edge);
      const dryFreq = (0.012 + rand() * 0.03) * ds;
      const dryRow = b * 7.31 + sid * 0.137;
      const wobFreq = 0.006 * ds;
      let nt = 0;

      for (let i = i0; i < i1; i++) {
        const t = i / (m - 1);
        const tt = (i - i0) / (i1 - i0 - 1);
        let a = a0 * (1 - dry * 0.55 * t);
        const brk = (noise.noise(i * dryFreq, dryRow) - (dry * (0.25 + t) * 0.8 - 0.3)) * 4;
        if (brk <= 0) continue;
        if (brk < 1) a *= brk;
        const lift = (tt < 0.05 ? tt / 0.05 : 1) * (tt > 0.92 ? (1 - tt) / 0.08 : 1);
        a *= lift;
        if (a <= 0.004) continue;

        const press =
          (1 - taper + taper * (t < 0.15 ? t / 0.15 : 1)) * (1 - taper * 0.6 * (t > 0.8 ? (t - 0.8) / 0.2 : 0)) * (1 - tip * t);
        const wob = (noise.noise(i * wobFreq, dryRow + 50) - 0.5) * width * 0.07;
        const o2 = off * press + wob;
        const cx = X[i] + NX[i] * o2;
        const cy = Y[i] + NY[i] * o2;

        if (pickup > 0 && i % 3 === 0) {
          const j = Math.min(m - 1, i + ahead);
          const sx = (X[j] + NX[j] * o2) | 0;
          const sy = (Y[j] + NY[j] * o2) | 0;
          if (sx >= 0 && sy >= 0 && sx < w && sy < h) {
            const k = (sy * w + sx) * 3;
            cr += (rgb[k] - cr) * pickup;
            cg += (rgb[k + 1] - cg) * pickup;
            cb += (rgb[k + 2] - cb) * pickup;
          }
        }

        const x0 = Math.max(0, Math.floor(cx - br - 1));
        const x1 = Math.min(w - 1, Math.ceil(cx + br + 1));
        const y0 = Math.max(0, Math.floor(cy - br - 1));
        const y1 = Math.min(h - 1, Math.ceil(cy + br + 1));
        const thEnd = th * (1 + 0.5 * (tt > 0.85 ? (tt - 0.85) / 0.15 : 0));
        for (let yy = y0; yy <= y1; yy++) {
          const dy = yy + 0.5 - cy;
          for (let xx = x0; xx <= x1; xx++) {
            const dx = xx + 0.5 - cx;
            const d = Math.sqrt(dx * dx + dy * dy);
            let cov = br + 0.5 - d;
            if (cov <= 0) continue;
            if (cov > 1) cov = 1;
            cov *= a;
            const idx = yy * w + xx;
            const s = scratch[idx];
            if (cov <= s) continue;
            const da = (cov - s) / (1 - s);
            if (s === 0) touched[nt++] = idx;
            scratch[idx] = cov;
            const k = idx * 3;
            rgb[k] += (cr - rgb[k]) * da;
            rgb[k + 1] += (cg - rgb[k + 1]) * da;
            rgb[k + 2] += (cb - rgb[k + 2]) * da;
            const q = d / br;
            hgt[idx] += (thEnd * (1 - 0.5 * q * q) - hgt[idx] * 0.7) * da;
          }
        }
      }
      for (let i = 0; i < nt; i++) scratch[touched[i]] = 0;
    }
  }

  dab(x, y, radius, color, o = {}) {
    const ang = o.angle ?? this.rand() * Math.PI;
    const len = o.length ?? radius * 1.6;
    const dx = Math.cos(ang) * len * 0.5;
    const dy = Math.sin(ang) * len * 0.5;
    this.stroke(
      [
        [x - dx, y - dy],
        [x + dx, y + dy],
      ],
      radius * 2,
      color,
      { dry: 0.1, ragged: 0.05, taper: 0.1, ...o },
    );
  }

  /* A thin transparent film of color with no height: fn returns [r, g, b, a]
     for a pixel, or null to leave it alone. */
  glaze(x0, y0, x1, y1, fn) {
    const { w, h, rgb } = this;
    const ax = Math.max(0, Math.floor(x0));
    const bx = Math.min(w - 1, Math.ceil(x1));
    const ay = Math.max(0, Math.floor(y0));
    const by = Math.min(h - 1, Math.ceil(y1));
    for (let y = ay; y <= by; y++) {
      for (let x = ax; x <= bx; x++) {
        const g = fn(x, y);
        if (!g) continue;
        const k = (y * w + x) * 3;
        rgb[k] += (g[0] - rgb[k]) * g[3];
        rgb[k + 1] += (g[1] - rgb[k + 1]) * g[3];
        rgb[k + 2] += (g[2] - rgb[k + 2]) * g[3];
      }
    }
  }

  finish({ relief = 1.0, weave = 0.05, weavePitch = 3.2, specular = 0.05, vignette = 0.1 } = {}) {
    const { w, h, rgb, hgt, noise, scale } = this;
    const H = new Float32Array(w * h);
    const pitch = weavePitch * scale;
    const kx = (Math.PI * 2) / pitch;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const warp = Math.sin(x * kx) * (0.5 + 0.5 * Math.sin(y * kx * 0.5));
        const weft = Math.sin(y * kx) * (0.5 - 0.5 * Math.sin(x * kx * 0.5));
        const slub = 0.7 + 0.6 * noise.noise(x / (pitch * 5), y / (pitch * 5));
        H[i] = hgt[i] + (warp + weft) * weave * slub * Math.exp(-hgt[i] * 1.1);
      }
    }
    let lx = -0.5;
    let ly = -0.62;
    let lz = 0.6;
    const ll = Math.hypot(lx, ly, lz);
    lx /= ll;
    ly /= ll;
    lz /= ll;
    let hx = lx;
    let hy = ly;
    let hz = lz + 1;
    const hl = Math.hypot(hx, hy, hz);
    hx /= hl;
    hy /= hl;
    hz /= hl;
    const specFlat = Math.pow(hz, 36);
    const out = new Uint8Array(w * h * 3);
    const dither = mulberry32(9917);
    const g = relief / scale;
    const cx = w / 2;
    const cy = h / 2;
    const rmax = Math.hypot(cx, cy);
    for (let y = 0; y < h; y++) {
      const ym = y > 0 ? y - 1 : y;
      const yp = y < h - 1 ? y + 1 : y;
      for (let x = 0; x < w; x++) {
        const xm = x > 0 ? x - 1 : x;
        const xp = x < w - 1 ? x + 1 : x;
        const k = (y * w + x) * 3;
        const lum = 0.3 * rgb[k] + 0.5 * rgb[k + 1] + 0.2 * rgb[k + 2];
        const gl = g * (0.65 + 0.5 * (lum > 1 ? 1 : lum));
        const gx = (H[y * w + xp] - H[y * w + xm]) * gl;
        const gy = (H[yp * w + x] - H[ym * w + x]) * gl;
        const nl = 1 / Math.sqrt(gx * gx + gy * gy + 1);
        const nx = -gx * nl;
        const ny = -gy * nl;
        const nz = nl;
        const diff = (nx * lx + ny * ly + nz * lz) / lz;
        const sp = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), 36) - specFlat;
        const r = Math.hypot(x - cx, y - cy) / rmax;
        const vig = 1 - vignette * r * r * r;
        const shade = (0.5 + 0.5 * diff) * vig;
        const add = sp > 0 ? sp * specular : sp * specular * 0.5;
        for (let c = 0; c < 3; c++) {
          const v = (rgb[k + c] * shade + add) * 255 + dither() - 0.5;
          out[k + c] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
      }
    }
    return out;
  }
}
