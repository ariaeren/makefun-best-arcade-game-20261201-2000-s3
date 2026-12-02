// MAGNETRON's letterforms: a hand-placed stroke alphabet, not a system font. Every label, number and
// title in the game is drawn from these polylines, which is why the type stays crisp at any size,
// matches the field's line weight, and looks like nothing else in the arena.
//
// Each glyph is a list of polylines on a 5 wide by 8 tall grid; a polyline of two nearly identical
// points draws as a round dot.

const CELL = 8;
const DEFAULT_ADVANCE = 6.4;

const GLYPHS = {
  A: [[[0, 8], [2.5, 0], [5, 8]], [[0.95, 5.3], [4.05, 5.3]]],
  B: [[[0, 0], [0, 8]], [[0, 0], [3.9, 0], [5, 1.1], [5, 2.6], [3.9, 3.7], [0, 3.7]], [[0, 3.7], [4.2, 3.7], [5, 4.8], [5, 6.7], [4, 8], [0, 8]]],
  C: [[[5, 1.5], [3.9, 0.35], [2.4, 0], [1.1, 0.7], [0.25, 2.3], [0, 4], [0.25, 5.7], [1.1, 7.3], [2.4, 8], [3.9, 7.65], [5, 6.5]]],
  D: [[[0, 0], [0, 8]], [[0, 0], [3.1, 0], [5, 2], [5, 6], [3.1, 8], [0, 8]]],
  E: [[[0, 0], [0, 8]], [[0, 0], [5, 0]], [[0, 4], [4.1, 4]], [[0, 8], [5, 8]]],
  F: [[[0, 0], [0, 8]], [[0, 0], [5, 0]], [[0, 4], [4.1, 4]]],
  G: [[[5, 1.5], [3.9, 0.35], [2.4, 0], [1.1, 0.7], [0.25, 2.3], [0, 4], [0.25, 5.7], [1.1, 7.3], [2.5, 8], [4, 7.4], [5, 6], [5, 4.3], [3.3, 4.3]], [[5, 4.3], [5, 6.4]]],
  H: [[[0, 0], [0, 8]], [[5, 0], [5, 8]], [[0, 4], [5, 4]]],
  I: [[[2.5, 0], [2.5, 8]], [[1, 0], [4, 0]], [[1, 8], [4, 8]]],
  J: [[[4.3, 0], [4.3, 6.1], [3.3, 7.6], [1.7, 8], [0.5, 7.1], [0.1, 5.7]]],
  K: [[[0, 0], [0, 8]], [[4.9, 0], [0.4, 4.3]], [[2, 2.8], [5, 8]]],
  L: [[[0, 0], [0, 8], [5, 8]]],
  M: [[[0, 8], [0, 0], [2.5, 3.5], [5, 0], [5, 8]]],
  N: [[[0, 8], [0, 0], [5, 8], [5, 0]]],
  O: [[[2.5, 0], [4.2, 0.9], [5, 2.6], [5, 5.4], [4.2, 7.1], [2.5, 8], [0.8, 7.1], [0, 5.4], [0, 2.6], [0.8, 0.9], [2.5, 0]]],
  P: [[[0, 8], [0, 0]], [[0, 0], [3.9, 0], [5, 1.1], [5, 2.7], [3.9, 3.8], [0, 3.8]]],
  Q: [[[2.5, 0], [4.2, 0.9], [5, 2.6], [5, 5.4], [4.2, 7.1], [2.5, 8], [0.8, 7.1], [0, 5.4], [0, 2.6], [0.8, 0.9], [2.5, 0]], [[3.2, 6.1], [5.3, 8.4]]],
  R: [[[0, 8], [0, 0]], [[0, 0], [3.9, 0], [5, 1.1], [5, 2.7], [3.9, 3.8], [0, 3.8]], [[2.3, 3.8], [5, 8]]],
  S: [[[5, 1.3], [3.7, 0.15], [2, 0], [0.8, 0.9], [0.7, 2.1], [1.7, 3.1], [3.4, 3.8], [4.4, 4.8], [4.3, 6.4], [3, 7.6], [1.3, 7.6], [0.2, 6.5]]],
  T: [[[0, 0], [5, 0]], [[2.5, 0], [2.5, 8]]],
  U: [[[0, 0], [0, 5.8], [1.1, 7.4], [2.7, 8], [4, 7.2], [5, 5.6], [5, 0]]],
  V: [[[0, 0], [2.5, 8], [5, 0]]],
  W: [[[0, 0], [1.1, 8], [2.5, 3.3], [3.9, 8], [5, 0]]],
  X: [[[0, 0], [5, 8]], [[5, 0], [0, 8]]],
  Y: [[[0, 0], [2.5, 4.1], [5, 0]], [[2.5, 4.1], [2.5, 8]]],
  Z: [[[0, 0], [5, 0], [0, 8], [5, 8]]],
  0: [[[2.5, 0], [4.2, 0.9], [5, 2.6], [5, 5.4], [4.2, 7.1], [2.5, 8], [0.8, 7.1], [0, 5.4], [0, 2.6], [0.8, 0.9], [2.5, 0]], [[1.3, 6.5], [3.7, 1.5]]],
  1: [[[1.1, 1.7], [2.7, 0.2], [2.7, 8]], [[1.3, 8], [4.3, 8]]],
  2: [[[0.2, 1.6], [1.5, 0.25], [3.2, 0], [4.6, 1], [4.4, 2.6], [3, 4], [0, 7.4], [0, 8], [5, 8]]],
  3: [[[0.4, 1.1], [1.9, 0], [3.5, 0], [4.6, 1.1], [4.3, 2.5], [3.1, 3.4], [2.4, 3.6], [3.5, 3.9], [4.6, 4.9], [4.6, 6.5], [3.3, 7.7], [1.5, 7.8], [0.4, 6.7]]],
  4: [[[3.7, 8], [3.7, 0], [0.1, 5.5], [5, 5.5]]],
  5: [[[5, 0], [1.1, 0], [0.7, 3.4], [2.2, 2.9], [3.8, 3.4], [4.7, 4.7], [4.4, 6.4], [3, 7.7], [1.2, 7.6], [0.2, 6.5]]],
  6: [[[4.4, 0.6], [2.6, 0.35], [1.2, 1.4], [0.35, 3.4], [0.05, 5.2], [0.6, 6.9], [2, 7.95], [3.6, 7.6], [4.6, 6.4], [4.2, 5], [2.9, 4.25], [1.4, 4.5], [0.3, 5.4]], [[0.05, 5.2], [0.35, 3.4]]],
  7: [[[0, 0], [5, 0], [2.4, 8]]],
  8: [[[2.5, 0], [3.9, 0.9], [4.4, 2.1], [3.4, 3.5], [2.5, 3.8], [1.6, 3.5], [0.6, 2.1], [1.1, 0.9], [2.5, 0]], [[2.5, 3.8], [1.3, 4.6], [0.3, 6], [1.1, 7.4], [2.5, 8], [3.9, 7.4], [4.7, 6], [3.7, 4.6], [2.5, 3.8]]],
  9: [[[0.6, 7.4], [2.4, 7.65], [3.8, 6.6], [4.65, 4.6], [4.95, 2.8], [4.4, 1.1], [3, 0.05], [1.4, 0.4], [0.4, 1.6], [0.8, 3], [2.1, 3.75], [3.6, 3.4], [4.7, 2.5]], [[4.95, 2.8], [4.65, 4.6]]],
  ' ': [],
  '.': [[[2.4, 7.5], [2.6, 7.5]]],
  ',': [[[2.7, 7], [1.9, 8.7]]],
  ':': [[[2.4, 2.5], [2.6, 2.5]], [[2.4, 6.2], [2.6, 6.2]]],
  '-': [[[0.7, 4], [4.3, 4]]],
  '+': [[[2.5, 1.7], [2.5, 6.3]], [[0.7, 4], [4.3, 4]]],
  '/': [[[0.3, 8], [4.7, 0]]],
  '!': [[[2.5, 0], [2.5, 5.2]], [[2.4, 7.5], [2.6, 7.5]]],
  '?': [[[0.6, 1.7], [1.8, 0.35], [3.4, 0.25], [4.6, 1.3], [4.2, 2.7], [2.5, 4.1], [2.5, 5.2]], [[2.4, 7.5], [2.6, 7.5]]],
  '*': [[[2.5, 1.6], [2.5, 6.4]], [[0.9, 2.5], [4.1, 5.5]], [[4.1, 2.5], [0.9, 5.5]]],
  '%': [[[0.5, 7.5], [4.5, 0.5]], [[0.4, 1.2], [1.7, 1.2], [1.7, 2.6], [0.4, 2.6], [0.4, 1.2]], [[3.3, 5.4], [4.6, 5.4], [4.6, 6.8], [3.3, 6.8], [3.3, 5.4]]],
  '(': [[[3.6, 0], [1.5, 2.6], [1.5, 5.4], [3.6, 8]]],
  ')': [[[1.4, 0], [3.5, 2.6], [3.5, 5.4], [1.4, 8]]],
  '=': [[[0.7, 2.8], [4.3, 2.8]], [[0.7, 5.2], [4.3, 5.2]]],
  '<': [[[4.4, 0.7], [0.8, 4], [4.4, 7.3]]],
  '>': [[[0.6, 0.7], [4.2, 4], [0.6, 7.3]]],
  "'": [[[2.5, 0.2], [2.5, 2.4]]],
  '"': [[[1.7, 0.2], [1.7, 2.4]], [[3.3, 0.2], [3.3, 2.4]]],
  '→': [[[0.4, 4], [4.5, 4]], [[3.1, 2.6], [4.5, 4], [3.1, 5.4]]],
  '·': [[[2.4, 4], [2.6, 4]]],
};

const ADVANCES = { ' ': 3.2, '.': 3.1, ',': 3.1, ':': 3.1, '!': 3.2, "'": 2.6, '"': 3.4, '-': 4.4, '(': 3.6, ')': 3.6, '/': 4.6, '·': 3.2 };

/** Width of `text` in pixels at cap height `size`, with `tracking` in cap heights between glyphs. */
export function measureLine(text, size, tracking = 0.24) {
  const s = size / CELL;
  let total = 0;
  for (const ch of String(text).toUpperCase()) {
    total += ((ADVANCES[ch] ?? DEFAULT_ADVANCE) + tracking * CELL) * s;
  }
  return total;
}

/**
 * Draws `text` with the stroke alphabet. `x, y` is the cap's top-left, shifted by `align`.
 * Returns the drawn width. Fades nothing and touches no state but the context's own settings, which
 * it restores.
 */
export function drawLine(ctx, text, x, y, size, opts = {}) {
  const { align = 'left', color = '#ffffff', weight = 0.15, tracking = 0.24, glow = 0, alpha = 1, tilt = 0 } = opts;
  const line = String(text).toUpperCase();
  const width = measureLine(line, size, tracking);
  const s = size / CELL;
  let pen = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(0.7, size * weight);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (glow > 0) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  if (tilt !== 0) {
    ctx.translate(pen, y);
    ctx.rotate(tilt);
    ctx.translate(-pen, -y);
  }
  for (const ch of line) {
    for (const stroke of GLYPHS[ch] ?? []) {
      if (stroke.length === 2 && Math.hypot(stroke[1][0] - stroke[0][0], stroke[1][1] - stroke[0][1]) < 0.35) {
        ctx.beginPath();
        ctx.arc(pen + stroke[0][0] * s, y + stroke[0][1] * s, ctx.lineWidth * 0.62, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      stroke.forEach(([gx, gy], index) => {
        const px = pen + gx * s;
        const py = y + gy * s;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    pen += ((ADVANCES[ch] ?? DEFAULT_ADVANCE) + tracking * CELL) * s;
  }
  ctx.restore();
  return width;
}

/** The size at which `text` first fits inside `max` pixels, never below `floor`. */
export function fitSize(text, max, size, tracking = 0.24, floor = 7) {
  let s = size;
  while (s > floor && measureLine(text, s, tracking) > max) s -= 0.5;
  return s;
}

/** Draws `text` at (x, y) shrunk until it fits within `max` pixels from x. Returns the width drawn. */
export function fitLine(ctx, text, x, y, max, size, opts = {}) {
  const tracking = opts.tracking ?? 0.24;
  const s = fitSize(text, max, size, tracking);
  return drawLine(ctx, text, x, y, s, { ...opts, tracking });
}

/** True when every character of `text` has a letterform, so a caller can fall back for the rest. */
export function supportsLine(text) {
  return [...String(text).toUpperCase()].every((ch) => ch in GLYPHS);
}
