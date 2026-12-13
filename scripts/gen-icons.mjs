import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "icons");
mkdirSync(OUT, { recursive: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, painter) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = painter(x, y);
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function makePainter(size, { padding = 0, rounded = true } = {}) {
  const scale = (1 - padding * 2) / 1;
  const offset = padding;
  const toUnit = (v) => (v / size - offset) / scale;

  return (px, py) => {
    // fond dégradé violet
    const u = toUnit(px + 0.5);
    const v = toUnit(py + 0.5);
    const t = clamp01((u + v) / 2);
    let color = mix([124, 58, 237], [192, 38, 211], t);
    let alpha = 255;

    if (rounded) {
      const cx = 0.5;
      const cy = 0.5;
      const r = 0.5 - 0.005;
      const dist = Math.hypot(u - cx, v - cy);
      const edge = clamp01((r - dist) * size * 0.12);
      alpha = Math.round(255 * edge);
    }

    // feuille
    const lx = (u - 0.615) / 0.155;
    const ly = (v - 0.3) / 0.075;
    const leaf = lx * lx + ly * ly - 2 * 0.55 * (lx * ly);
    if (leaf <= 1) color = mix(color, [167, 243, 208], 0.95);

    // tige
    if (u > 0.482 && u < 0.522 && v > 0.3 && v < 0.42) color = mix(color, [4, 120, 87], 0.95);

    // fruit
    const fx = (u - 0.5) / 0.255;
    const fy = (v - 0.6) / 0.255;
    const fd = Math.sqrt(fx * fx + fy * fy);
    if (fd <= 1) {
      const shade = 0.75 + 0.25 * (1 - clamp01((u - 0.35) / 0.5));
      color = mix(color, [52, 211, 153], 0.98).map((c, i) =>
        i === 0 ? Math.round(c * shade) : c,
      );
      // reflet
      const hx = (u - 0.43) / 0.075;
      const hy = (v - 0.53) / 0.055;
      if (hx * hx + hy * hy <= 1) color = mix(color, [236, 253, 245], 0.9);
    }

    return [color[0], color[1], color[2], alpha];
  };
}

const targets = [
  ["icon-192.png", 192, 0],
  ["icon-512.png", 512, 0],
  ["icon-maskable-512.png", 512, 0.1],
  ["apple-touch-icon.png", 180, 0],
  ["favicon-32.png", 32, 0],
];

for (const [name, size, padding] of targets) {
  const png = encodePng(size, makePainter(size, { padding }));
  writeFileSync(join(OUT, name), png);
  console.log(`✓ ${name} (${size}px)`);
}
