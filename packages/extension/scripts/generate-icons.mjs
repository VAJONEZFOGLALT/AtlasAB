import { writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const ICONS_DIR = resolve(ROOT, "public", "icons");
const SIZES = [16, 32, 48, 128];

function makePNG(size, r, g, b) {
  const raw = Buffer.alloc(size * (size * 4 + 1));

  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const cx = size / 2;
      const cy = size / 2;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const radius = size * 0.38;
      const inner = dist <= radius * 0.7;
      const outer = dist <= radius;

      const idx = y * (size * 4 + 1) + 1 + x * 4;
      if (inner) {
        raw[idx] = r; raw[idx + 1] = g; raw[idx + 2] = b; raw[idx + 3] = 255;
      } else if (outer) {
        raw[idx] = r; raw[idx + 1] = g; raw[idx + 2] = b; raw[idx + 3] = 150;
      } else {
        raw[idx] = 0; raw[idx + 1] = 0; raw[idx + 2] = 0; raw[idx + 3] = 0;
      }
    }
  }

  const rawLen = raw.length;
  const deflated = Buffer.alloc(rawLen + 20);
  deflated[0] = 0x78; deflated[1] = 0x01;

  let adler1 = 1, adler2 = 0;
  for (let i = 0; i < rawLen; i++) {
    adler1 = (adler1 + raw[i]) % 65521;
    adler2 = (adler2 + adler1) % 65521;
  }
  const adler = ((adler2 << 16) | adler1) >>> 0;

  deflated[2] = 0x01;
  deflated[3] = rawLen & 0xFF;
  deflated[4] = (rawLen >> 8) & 0xFF;
  deflated[5] = (~rawLen) & 0xFF;
  deflated[6] = ((~rawLen) >> 8) & 0xFF;
  raw.copy(deflated, 7, 0, rawLen);

  deflated[7 + rawLen] = (adler >> 24) & 0xFF;
  deflated[8 + rawLen] = (adler >> 16) & 0xFF;
  deflated[9 + rawLen] = (adler >> 8) & 0xFF;
  deflated[10 + rawLen] = adler & 0xFF;

  const deflatedLen = 11 + rawLen;
  const zlibData = deflated.slice(0, deflatedLen);

  function crc32(data) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < data.length; i++) {
      c ^= data[i];
      for (let j = 0; j < 8; j++) {
        c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0);
      }
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function chunk(type, data) {
    const len = data.length;
    const header = Buffer.alloc(4);
    header.writeUInt32BE(len);
    const typeBytes = Buffer.from(type, "ascii");
    const crcData = Buffer.concat([typeBytes, data]);
    const crcVal = crc32(crcData);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crcVal);
    return Buffer.concat([header, typeBytes, data, crcBuf]);
  }

  function iend() {
    const type = Buffer.from("IEND", "ascii");
    const crc = crc32(type);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc);
    return Buffer.concat([Buffer.alloc(4), type, crcBuf]);
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlibData),
    iend(),
  ]);
}

async function main() {
  await mkdir(ICONS_DIR, { recursive: true });
  for (const size of SIZES) {
    const png = makePNG(size, 99, 102, 241);
    const filePath = resolve(ICONS_DIR, `icon-${size}.png`);
    await writeFile(filePath, png);
    console.log(`  ✓ Generated icon-${size}.png (${png.length} bytes)`);
  }
}

main().catch((err) => {
  console.error("Failed to generate icons:", err);
  process.exit(1);
});
