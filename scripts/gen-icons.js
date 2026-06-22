// gen-icons.js — generates PWA PNG icons with zero dependencies.
// Draws a simple brand mark: teal background + white rounded card holding a
// green band (Arabic) over a red band (Chinese). Run with: npm run icons
//
// You only need to run this once (or after changing the design). The PNGs are
// written to public/icons/.

import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, "..", "public", "icons");

// ---- tiny PNG encoder ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}
function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // 10,11,12 = 0 (deflate, default filter, no interlace)
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- drawing ----
function hex(h) {
  return [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
}
const TEAL = hex("#0d9488");
const WHITE = [255, 255, 255];
const GREEN = hex("#166534");
const RED = hex("#dc2626");

function drawIcon(size, { maskable = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const set = (x, y, [r, g, b], a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  };

  // background
  const bgRadius = maskable ? 0 : size * 0.22; // rounded unless maskable
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (insideRoundRect(x, y, 0, 0, size, size, bgRadius)) set(x, y, TEAL);
    }
  }

  // white card (within safe zone for maskable)
  const pad = maskable ? size * 0.22 : size * 0.16;
  const cx0 = pad,
    cy0 = pad,
    cw = size - pad * 2,
    ch = size - pad * 2;
  const cardR = cw * 0.18;
  for (let y = cy0; y < cy0 + ch; y++) {
    for (let x = cx0; x < cx0 + cw; x++) {
      if (insideRoundRect(x, y, cx0, cy0, cw, ch, cardR)) set(x, y, WHITE);
    }
  }

  // two bands inside the card (green over red) with a white gap
  const gap = ch * 0.08;
  const bandH = (ch - gap * 3) / 2;
  const bandX = cx0 + cw * 0.16;
  const bandW = cw * 0.68;
  const bandR = bandH * 0.32;
  const greenY = cy0 + gap;
  const redY = greenY + bandH + gap;
  for (let y = cy0; y < cy0 + ch; y++) {
    for (let x = cx0; x < cx0 + cw; x++) {
      if (insideRoundRect(x, y, bandX, greenY, bandW, bandH, bandR))
        set(x, y, GREEN);
      if (insideRoundRect(x, y, bandX, redY, bandW, bandH, bandR))
        set(x, y, RED);
    }
  }

  return encodePng(size, size, buf);
}

function insideRoundRect(px, py, x, y, w, h, r) {
  if (px < x || py < y || px >= x + w || py >= y + h) return false;
  r = Math.min(r, w / 2, h / 2);
  const inX = px < x + r ? x + r : px > x + w - r ? x + w - r : px;
  const inY = py < y + r ? y + r : py > y + h - r ? y + h - r : py;
  const dx = px - inX;
  const dy = py - inY;
  return dx * dx + dy * dy <= r * r;
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, "icon-192.png"), drawIcon(192));
writeFileSync(join(OUT_DIR, "icon-512.png"), drawIcon(512));
writeFileSync(join(OUT_DIR, "icon-512-maskable.png"), drawIcon(512, { maskable: true }));
console.log("✓ Wrote icon-192.png, icon-512.png, icon-512-maskable.png to public/icons/");
