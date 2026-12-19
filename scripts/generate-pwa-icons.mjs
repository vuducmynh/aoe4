import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// Pure Node PNG + SVG generator to keep icon.svg, icon-192.png, icon-512.png,
// apple-touch-icon.png, and <BrandEmblem /> 100% visually unified (viewBox 0 0 128 128).
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRgb(dst, src, alpha) {
  const a = clamp(alpha, 0, 1);
  return [
    lerp(dst[0], src[0], a),
    lerp(dst[1], src[1], a),
    lerp(dst[2], src[2], a),
  ];
}

// Signed distance to axis-aligned rounded rectangle centered at (cx, cy) with half-sizes (hx, hy) & corner radius r
function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - (hx - r);
  const qy = Math.abs(py - cy) - (hy - r);
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return out + inside - r;
}

// Point-in-polygon for pure-vector Roman numeral polygons in 0..128 coordinate space
function pointInPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const POLY_I = [
  [35.5, 43],
  [51.5, 43],
  [51.5, 48],
  [47, 48],
  [47, 80],
  [51.5, 80],
  [51.5, 85],
  [35.5, 85],
  [35.5, 80],
  [40, 80],
  [40, 48],
  [35.5, 48],
];

const POLY_V = [
  [57, 43],
  [70.5, 43],
  [70.5, 48],
  [67.5, 48],
  [74.5, 71.5],
  [81.5, 48],
  [78.5, 48],
  [78.5, 43],
  [92, 43],
  [92, 48],
  [89, 48],
  [77.5, 85],
  [71.5, 85],
  [60, 48],
  [57, 48],
];

function evalBgColor(u, v) {
  const t = clamp((u + v) * 0.5, 0, 1);
  let col;
  if (t <= 0.55) {
    const k = t / 0.55;
    col = [lerp(11, 19, k), lerp(17, 29, k), lerp(32, 54, k)];
  } else {
    const k = (t - 0.55) / 0.45;
    col = [lerp(19, 29, k), lerp(29, 43, k), lerp(54, 77, k)];
  }
  // Subtle top radial glow centered at (50%, 38%), r=48%
  const gr = Math.hypot(u - 0.5, v - 0.38) / 0.48;
  if (gr < 1) {
    col = mixRgb(col, [50, 76, 133], (1 - gr) * 0.48);
  }
  return col;
}

function evalGoldFrame(u, v) {
  const t = clamp((u + v) * 0.5, 0, 1);
  if (t <= 0.5) {
    const k = t / 0.5;
    return [lerp(251, 219, k), lerp(228, 169, k), lerp(156, 64, k)];
  }
  const k = (t - 0.5) / 0.5;
  return [lerp(219, 159, k), lerp(169, 114, k), lerp(64, 25, k)];
}

function evalGlyphGold(py) {
  const t = clamp((py - 43) / 42, 0, 1);
  if (t <= 0.55) {
    const k = t / 0.55;
    return [lerp(255, 232, k), lerp(242, 186, k), lerp(194, 78, k)];
  }
  const k = (t - 0.55) / 0.45;
  return [lerp(232, 197, k), lerp(186, 146, k), lerp(78, 38, k)];
}

function samplePixel(px, py) {
  const u = px / 128;
  const v = py / 128;
  let col = evalBgColor(u, v);

  // Outer gold crest border: rect(9,9,110,110,rx=22,stroke=5.5) -> center (64,64), half (55,55)
  const dOuter = Math.abs(sdRoundedBox(px, py, 64, 64, 55, 55, 22)) - 2.75;
  if (dOuter < 0.7) {
    col = mixRgb(col, evalGoldFrame(u, v), clamp(0.5 - dOuter, 0, 1));
  }

  // Inner tactical keycap bezel: rect(25,27,78,74,rx=14,fill=#10192e,stroke=4) -> center (64,64), half (39,37)
  const dKey = sdRoundedBox(px, py, 64, 64, 39, 37, 14);
  if (dKey < 0.7) {
    col = mixRgb(col, [16, 25, 46], clamp(0.5 - dKey, 0, 1));
  }
  const dKeyStroke = Math.abs(dKey) - 2.0;
  if (dKeyStroke < 0.7) {
    col = mixRgb(col, evalGoldFrame(u, v), clamp(0.5 - dKeyStroke, 0, 1));
  }

  // Roman numeral "IV" pure-vector polygons
  if (pointInPoly(px, py, POLY_I) || pointInPoly(px, py, POLY_V)) {
    col = evalGlyphGold(py);
  }

  return col;
}

// 2x2 supersampled rasterizer for razor-sharp, anti-aliased PWA icons (opaque full-bleed for maskable + apple-touch-icon)
function renderIconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const offsets = [0.25, 0.75];

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // PNG filter None
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < 2; sy++) {
        for (let sx = 0; sx < 2; sx++) {
          const px = ((x + offsets[sx]) / size) * 128;
          const py = ((y + offsets[sy]) / size) * 128;
          const c = samplePixel(px, py);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const idx = rowStart + 1 + x * 4;
      raw[idx] = Math.round(r * 0.25);
      raw[idx + 1] = Math.round(g * 0.25);
      raw[idx + 2] = Math.round(b * 0.25);
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1120"/>
      <stop offset="55%" stop-color="#131d36"/>
      <stop offset="100%" stop-color="#1d2b4d"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="38%" r="48%">
      <stop offset="0%" stop-color="#324c85" stop-opacity="0.48"/>
      <stop offset="100%" stop-color="#0b1120" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fbe49c"/>
      <stop offset="50%" stop-color="#dba940"/>
      <stop offset="100%" stop-color="#9f7219"/>
    </linearGradient>
    <linearGradient id="glyph" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff2c2"/>
      <stop offset="55%" stop-color="#e8ba4e"/>
      <stop offset="100%" stop-color="#c59226"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#bg)"/>
  <rect width="128" height="128" rx="28" fill="url(#glow)"/>
  <rect x="9" y="9" width="110" height="110" rx="22" fill="none" stroke="url(#gold)" stroke-width="5.5"/>
  <rect x="25" y="27" width="78" height="74" rx="14" fill="#10192e" stroke="url(#gold)" stroke-width="4"/>
  <path d="M35.5 43H51.5V48H47V80H51.5V85H35.5V80H40V48H35.5Z" fill="url(#glyph)"/>
  <path d="M57 43H70.5V48H67.5L74.5 71.5L81.5 48H78.5V43H92V48H89L77.5 85H71.5L60 48H57Z" fill="url(#glyph)"/>
</svg>
`;

const outDir = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "icon-192.png"), renderIconPng(192));
fs.writeFileSync(path.join(outDir, "icon-512.png"), renderIconPng(512));
fs.writeFileSync(path.join(outDir, "apple-touch-icon.png"), renderIconPng(180));
fs.writeFileSync(path.join(outDir, "icon.svg"), svg, "utf8");
console.log("[generate-pwa-icons] Generated unified icon-192.png, icon-512.png, apple-touch-icon.png, icon.svg");
