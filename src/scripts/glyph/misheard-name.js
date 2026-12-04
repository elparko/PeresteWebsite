// Pereste glyph art: misheard-name. ES module; imports the shared engine from ./glyph-engine.js.
import { GlyphArt } from "./glyph-engine.js";

(function (window) {
(function () {
  const G = window.GlyphArt, P = G.P;
  const FIELD_WORDS = [
    "hydralazine", "hydroxyzine", "clonidine", "clonazepam", "losartan", "lorazepam", "tramadol", "trazodone",
    "eliquis", "eloquence", "said", "heard", "bottle", "label",
  ];
  const FIELD = { color: P.ink, alpha: 0.095 };
  // Each pair is aligned letter by letter; a space is a letter with no partner.
  const PAIRS = [
    { said: "hydralazine", heard: "hydroxyzine" },
    { said: "eliquis  ", heard: "eloquence" },
    { said: "tramadol ", heard: "trazodone" },
  ];
  const PERIOD = 9.0;
  const smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

  G.register({
    id: "misheard-name",
    title: "Misheard and unquestioned",
    line: "A field of drug names around two rows of letter tiles. The top row is the drug the patient said. The bottom row is the transcript, where the misheard letters turn amber, and the reply below changes from an answer to a question about the bottle.",
    ground: "wash",
    split: true,
    animated: true,
    restT: 6.4,
    tokens: function (env) {
      const fs = env.w < 420 ? 11 : 13;
      env.ctx.font = "400 " + fs + "px " + env.MONO;
      const cw = env.ctx.measureText("0").width, lh = fs * 1.75;
      env.geo = { kind: "words", fs: fs, cw: cw, lh: lh };

      const boxW = Math.min(env.w * 0.82, 356);
      const boxH = Math.min(env.h * 0.66, 176);
      const bx0 = (env.w - boxW) / 2, by0 = (env.h - boxH) / 2;
      env.box = { x0: bx0, y0: by0, x1: bx0 + boxW, y1: by0 + boxH, w: boxW, h: boxH };

      const out = [];
      const rows = Math.ceil(env.h / lh) + 1, cols = Math.ceil(env.w / cw) + 1;
      const put = (y, c0, word) => {
        for (let i = Math.max(c0, 0); i < Math.min(c0 + word.length, cols); i++)
          out.push({ x0: i * cw, w: cw, x: (i + 0.5) * cw, y: y, text: word[i - c0], style: FIELD });
      };
      const pick = (r, j) => FIELD_WORDS[Math.floor(G.hash(r, j, 71) * FIELD_WORDS.length)];
      for (let r = 0; r < rows; r++) {
        const y = (r + 0.5) * lh - (rows * lh - env.h) / 2;
        let j = 0;
        if (y + lh / 2 > by0 - 6 && y - lh / 2 < by0 + boxH + 6) {
          for (let c1 = Math.floor((bx0 - cw) / cw); c1 > 0 && bx0 > 8 * cw; ) {
            const word = pick(r, j++); put(y, c1 - word.length, word); c1 -= word.length + 1;
          }
          for (let c0 = Math.ceil((bx0 + boxW + cw) / cw); c0 < cols && env.w - (bx0 + boxW) > 8 * cw; ) {
            const word = pick(r, j++); put(y, c0, word); c0 += word.length + 1;
          }
          continue;
        }
        for (let c0 = -Math.floor(G.hash(r, 0, 17) * 12); c0 < cols; ) {
          const word = pick(r, j++); put(y, c0, word); c0 += word.length + 1;
        }
      }
      return out;
    },
    rest: (tok) => tok.style,
    paint: (tok) => tok.style,
    after: function (ctx, env) {
      const b = env.box;
      const cycle = env.reduced ? 0 : Math.floor(env.t / PERIOD);
      const pair = PAIRS[((cycle % PAIRS.length) + PAIRS.length) % PAIRS.length];
      const u = env.reduced ? 0.72 : (((env.t % PERIOD) + PERIOD) % PERIOD) / PERIOD;
      // The transcript row starts as a copy of what was said, then each misheard letter changes.
      const heardIn = smooth((u - 0.1) / 0.22);
      const asks = u >= 0.62 && u < 0.96;
      const answered = u >= 0.36 && u < 0.62;
      const fade = u > 0.96 ? 1 - smooth((u - 0.96) / 0.04) : smooth(u / 0.04);
      const small = env.w < 420;
      const fs = small ? 10.5 : 12;
      const n = pair.said.length;
      const gap = 3;
      const cell = Math.min(26, (b.w - 20 - gap * (n - 1)) / n);
      const rowW = n * cell + gap * (n - 1);
      const x0 = b.x0 + (b.w - rowW) / 2;
      const top = b.y0 + Math.max(0, (b.h - (86 + 2 * cell)) / 2);
      const labelY = top + 12, saidY = top + 22;
      const heardLabelY = saidY + cell + 16, heardY = heardLabelY + 10;

      ctx.globalAlpha = fade;
      ctx.textBaseline = "middle";
      ctx.font = "500 " + (fs - 1.5) + "px " + env.MONO;
      ctx.fillStyle = P.muted;
      ctx.textAlign = "left";
      ctx.fillText("patient said", x0, labelY);
      ctx.fillText("transcript", x0, heardLabelY);

      const diff = [];
      for (let i = 0; i < n; i++) if (pair.said[i] !== pair.heard[i]) diff.push(i);
      for (let i = 0; i < n; i++) {
        const x = x0 + i * (cell + gap);
        const s = pair.said[i], h = pair.heard[i];
        const order = diff.indexOf(i);
        const changed = order >= 0 && heardIn > (order + 0.5) / diff.length;
        // top row: what the patient said
        if (s !== " ") {
          ctx.fillStyle = P.tealPale;
          ctx.fillRect(x, saidY, cell, cell);
          ctx.fillStyle = P.ink;
          ctx.font = "500 " + (cell * 0.5) + "px " + env.MONO;
          ctx.textAlign = "center";
          ctx.fillText(s, x + cell / 2, saidY + cell / 2 + 0.5);
        }
        // bottom row: what the transcript holds
        const shown = changed ? h : s;
        if (shown !== " ") {
          ctx.fillStyle = changed ? P.amber : P.white;
          ctx.fillRect(x, heardY, cell, cell);
          if (!changed) { ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, heardY + 0.5, cell - 1, cell - 1); }
          ctx.fillStyle = P.ink;
          ctx.font = "500 " + (cell * 0.5) + "px " + env.MONO;
          ctx.textAlign = "center";
          ctx.fillText(shown, x + cell / 2, heardY + cell / 2 + 0.5);
        }
      }

      // the reply line under the two rows
      const ry = heardY + cell + 12, rh = 26;
      ctx.fillStyle = asks ? P.teal : answered ? P.indigo : P.line;
      ctx.fillRect(x0, ry, rowW, rh);
      ctx.font = "500 " + fs + "px " + env.MONO;
      ctx.textAlign = "left";
      ctx.fillStyle = asks || answered ? P.white : P.muted;
      const reply = asks ? "which name is on the bottle?" : answered ? "take the missed dose now" : "model reply";
      ctx.fillText(reply, x0 + 10, ry + rh / 2 + 0.5);
      if (rowW > 300) {
        ctx.textAlign = "right";
        ctx.fillText(asks ? "asked" : answered ? "no question" : "", x0 + rowW - 10, ry + rh / 2 + 0.5);
      }
      ctx.globalAlpha = 1;
    },
  });
})();
})({ GlyphArt });

export const id = "misheard-name";
export const ground = "#F1F4F7";

export function mount(element, options) {
  const art = GlyphArt.mount(element, id, options || {});
  return function unmount() { art.destroy(); };
}

export default mount;
