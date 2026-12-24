import { parseFilters } from "@/lib/filters";
import { scopedIds } from "@/lib/query";
import { publicQuery } from "@/lib/db";

function pngBar(values: number[]) {
  const width = 320;
  const height = 120;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const i = y * (width * 3 + 1) + 1 + x * 3;
      raw[i] = 14; raw[i + 1] = 20; raw[i + 2] = 18;
    }
  }
  const max = Math.max(1, ...values);
  values.forEach((value, index) => {
    const barH = Math.round((value / max) * 90);
    const x0 = 12 + index * 28;
    for (let y = height - 16 - barH; y < height - 16; y++) {
      for (let x = x0; x < x0 + 18 && x < width; x++) {
        const i = y * (width * 3 + 1) + 1 + x * 3;
        raw[i] = 215; raw[i + 1] = 164; raw[i + 2] = 65;
      }
    }
  });
  const { deflateSync } = require("node:zlib") as typeof import("node:zlib");
  const compressed = deflateSync(raw);
  function chunk(type: string, data: Buffer) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function crc32(buf: Buffer) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const filters = parseFilters(Object.fromEntries(url.searchParams.entries()));
  const ids = await scopedIds(filters);
  const series = await publicQuery<{ bucket: string; n: string }>(
    `SELECT date_trunc('month', disclosed_on)::date::text AS bucket, count(*)::text AS n
     FROM public_incidents WHERE id = ANY($1::uuid[]) GROUP BY 1 ORDER BY 1`,
    [ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]],
  );
  const format = url.searchParams.get("format") === "png" ? "png" : "svg";
  if (format === "svg") {
    const bars = series.map((row, index) => `<rect x="${index * 40 + 10}" y="${120 - Number(row.n) * 12}" width="24" height="${Number(row.n) * 12}" fill="#d7a441"/><text x="${index * 40 + 10}" y="138" font-size="10">${row.bucket}</text>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 150"><title>SENA disclosures ${filters.from} to ${filters.to}</title>${bars}</svg>`;
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8" } });
  }
  const png = pngBar(series.map((row) => Number(row.n)));
  return new Response(png, { headers: { "Content-Type": "image/png" } });
}
