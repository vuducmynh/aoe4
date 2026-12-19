import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// Pure Node PNG encoder to generate crisp, valid 192x192 & 512x512 AOE4 Royal Gold Shield PWA icons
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

function renderIconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.44;
  const rInner = size * 0.36;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter None
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // Deep AOE4 Royal Obsidian-Navy gradient background
      const grad = y / size;
      let r = Math.round(12 + grad * 10);
      let g = Math.round(18 + grad * 14);
      let b = Math.round(34 + grad * 20);
      let a = 255;

      // Rounded-square gold frame
      const ax = Math.abs(dx) / (size * 0.44);
      const ay = Math.abs(dy) / (size * 0.44);
      const superEllipse = Math.pow(ax, 5) + Math.pow(ay, 5);
      if (superEllipse < 1.0 && superEllipse > 0.78) {
        // Metallic gold ring
        const shine = 0.85 + 0.15 * Math.cos((dx + dy) / (size * 0.25));
        r = Math.min(255, Math.round(218 * shine));
        g = Math.min(255, Math.round(176 * shine));
        b = Math.min(255, Math.round(78 * shine));
      } else if (dist < rInner) {
        // Inner dark blue-slate medallion
        const rad = dist / rInner;
        r = Math.round(18 + (1 - rad) * 18);
        g = Math.round(28 + (1 - rad) * 24);
        b = Math.round(52 + (1 - rad) * 32);

        // Stylized Keycap + Roman IV emblem in bright gold
        const nx = dx / rInner; // -1..1
        const ny = dy / rInner; // -1..1

        // Keycap bevel border
        const kx = Math.abs(nx) / 0.68;
        const ky = Math.abs(ny) / 0.62;
        const kBox = Math.max(kx, ky);
        if (kBox > 0.82 && kBox < 0.98) {
          r = 232;
          g = 192;
          b = 98;
        } else if (kBox <= 0.82) {
          // Draw crisp "IV" glyph inside keycap
          const inI = nx > -0.36 && nx < -0.22 && Math.abs(ny) < 0.34;
          const inISerif = nx > -0.42 && nx < -0.16 && (Math.abs(ny + 0.31) < 0.05 || Math.abs(ny - 0.31) < 0.05);
          // V arms: left arm goes (-0.06, -0.34) -> (0.14, 0.34), right arm (0.34, -0.34) -> (0.14, 0.34)
          const tV = (ny + 0.34) / 0.68; // 0 at top, 1 at bottom
          const leftCenter = -0.06 + tV * 0.2;
          const rightCenter = 0.34 - tV * 0.2;
          const inV =
            ny > -0.34 &&
            ny < 0.34 &&
            (Math.abs(nx - leftCenter) < 0.075 || Math.abs(nx - rightCenter) < 0.075);

          if (inI || inISerif || inV) {
            r = 247;
            g = 216;
            b = 128;
          }
        }
      }

      // Corner subtle glow
      if (dist >= rOuter && dist < rOuter * 1.04) {
        r = Math.round(r * 0.9);
        g = Math.round(g * 0.9);
        b = Math.round(b * 0.9);
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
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

const outDir = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "icon-192.png"), renderIconPng(192));
fs.writeFileSync(path.join(outDir, "icon-512.png"), renderIconPng(512));
fs.writeFileSync(path.join(outDir, "apple-touch-icon.png"), renderIconPng(180));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0d1323"/>
      <stop offset="100%" stop-color="#192542"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7da86"/>
      <stop offset="50%" stop-color="#d4a644"/>
      <stop offset="100%" stop-color="#a87b22"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#bg)"/>
  <rect x="10" y="10" width="108" height="108" rx="22" fill="none" stroke="url(#gold)" stroke-width="5"/>
  <rect x="28" y="30" width="72" height="68" rx="14" fill="#141e36" stroke="url(#gold)" stroke-width="3.5"/>
  <text x="64" y="77" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="40" fill="url(#gold)" letter-spacing="2">IV</text>
</svg>`;
fs.writeFileSync(path.join(outDir, "icon.svg"), svg, "utf8");
console.log("[generate-pwa-icons] Generated icon-192.png, icon-512.png, apple-touch-icon.png, icon.svg");
