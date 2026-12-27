// Draws the application's icons (a tick on the theme colour) and writes them as PNG and SVG: npm run icons.
// Uses only Node's zlib, so that no picture tool or package is needed.
// @relation(PWA-0001, scope=file)
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');

const OUT = path.join(__dirname, '..', 'assets', 'icons');
const BLUE = [0x2f, 0x5f, 0xd0];
// The tick in a square of side 1: two segments.
const TICK = [[0.25, 0.53, 0.43, 0.70], [0.43, 0.70, 0.76, 0.33]];

function distance(px, py, [ax, ay, bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

// `bleed`: the colour reaches the edges and the tick is smaller (maskable and Apple icons are cut by the system).
function pixels(size, bleed) {
  const rows = Buffer.alloc(size * (size * 4 + 1));
  const radius = 0.2, scale = bleed ? 0.8 : 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / size, py = (y + 0.5) / size;
      const corner = Math.hypot(Math.max(radius - px, 0, px - (1 - radius)), Math.max(radius - py, 0, py - (1 - radius)));
      const alpha = bleed ? 1 : Math.max(0, Math.min(1, (radius - corner) * size + 0.5));
      const qx = (px - 0.5) / scale + 0.5, qy = (py - 0.5) / scale + 0.5;
      const d = Math.min(...TICK.map((s) => distance(qx, qy, s))) * scale;
      const white = Math.max(0, Math.min(1, (0.06 * scale - d) * size + 0.5));
      const at = y * (size * 4 + 1) + 1 + x * 4;
      for (let c = 0; c < 3; c++) rows[at + c] = Math.round(BLUE[c] + (255 - BLUE[c]) * white);
      rows[at + 3] = Math.round(alpha * 255);
    }
  }
  return rows;
}

function chunk(type, data) {
  const head = Buffer.alloc(4), crc = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  head.writeUInt32BE(data.length);
  crc.writeUInt32BE(zlib.crc32(body) >>> 0);
  return Buffer.concat([head, body, crc]);
}

function png(size, bleed) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(pixels(size, bleed), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#2f5fd0"/>' +
  '<path d="M25 53 43 70 76 33" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>\n';

fs.mkdirSync(OUT, { recursive: true });
for (const [name, size, bleed] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true], ['favicon-32.png', 32]]) fs.writeFileSync(path.join(OUT, name), png(size, bleed));
fs.writeFileSync(path.join(OUT, 'favicon.svg'), SVG);
