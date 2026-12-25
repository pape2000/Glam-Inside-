import sharp from "sharp";
/** Cadrage d'une photo produit. Le carré peut dépasser l'image : le fond est alors prolongé dans sa propre teinte. */
export type Frame = { x: number; y: number; s: number; bg: string; u: boolean; c: boolean };
const FILL = 0.8; // place occupée par le produit dans le cadre

export async function analyse(input: Buffer): Promise<Frame> {
  const { data, info } = await sharp(input).flatten({ background: "#ffffff" }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, step = Math.max(1, Math.round(Math.max(W, H) / 260)), at = (x: number, y: number) => (y * W + x) * 3;
  const edge: number[][] = [[], [], []], ring = (x: number, y: number) => { const i = at(x, y); for (let k = 0; k < 3; k++) edge[k].push(data[i + k]); };
  for (let x = 0; x < W; x += step) { ring(x, 1 % H); ring(x, H - 2 < 0 ? 0 : H - 2); } for (let y = 0; y < H; y += step) { ring(1 % W, y); ring(W - 2 < 0 ? 0 : W - 2, y); }
  const med = edge.map((c) => [...c].sort((a, b) => a - b)[c.length >> 1]), far = (i: number, t: number) => Math.max(Math.abs(data[i] - med[0]), Math.abs(data[i + 1] - med[1]), Math.abs(data[i + 2] - med[2])) > t;
  let near = 0; for (let n = 0; n < edge[0].length; n++) if (Math.max(...[0, 1, 2].map((k) => Math.abs(edge[k][n] - med[k]))) <= 12) near++;
  const u = near / edge[0].length >= 0.96, bg = `#${med.map((v) => v.toString(16).padStart(2, "0")).join("")}`, c = u && Math.min(...med) >= 232, max = Math.max(W, H), min = Math.min(W, H);
  if (u) {
    // Lignes et colonnes réellement occupées : quelques poussières isolées ne comptent pas.
    const cols = new Map<number, number>(), rows = new Map<number, number>();
    for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (far(at(x, y), 20)) { cols.set(x, (cols.get(x) ?? 0) + 1); rows.set(y, (rows.get(y) ?? 0) + 1); }
    const xs = [...cols].filter(([, n]) => n > 1).map(([x]) => x), ys = [...rows].filter(([, n]) => n > 1).map(([y]) => y);
    if (xs.length && ys.length) {
      const x0 = Math.min(...xs), x1 = Math.max(...xs) + step, y0 = Math.min(...ys), y1 = Math.max(...ys) + step;
      // Jamais de gros plan : le carré garde au moins 62 % du plus grand côté de la photo.
      const s = Math.round(Math.min(max * 1.3, Math.max(Math.max(x1 - x0, y1 - y0) / FILL, max * 0.62)));
      return { x: Math.round((x0 + x1) / 2 - s / 2), y: Math.round((y0 + y1) / 2 - s / 2), s, bg, u, c };
    }
  }
  // Photo d'ambiance : un carré pris dans l'image, là où se trouvent les détails. Il ne s'agrandit que si le sujet n'y tient pas.
  const tall = H >= W, rows = Array.from({ length: Math.ceil(max / step) }, () => 0), lum = (x: number, y: number) => { const i = at(x, y); return data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; };
  for (let y = step; y < H; y += step) for (let x = step; x < W; x += step) if (Math.abs(lum(x, y) - lum(x - step, y)) + Math.abs(lum(x, y) - lum(x, y - step)) > 40) rows[Math.floor((tall ? y : x) / step)]++;
  const sum = rows.reduce((a, b) => a + b, 0), edgeAt = (q: number) => { let a = 0; for (let k = 0; k < rows.length; k++) { a += rows[k]; if (a >= sum * q) return k * step; } return max; };
  const a = sum ? edgeAt(0.015) : 0, b = sum ? edgeAt(0.985) : min, s = max / min <= 1.14 ? min : Math.round(Math.min(max, Math.max(min, (b - a) * 1.05)));
  const long = max / min <= 1.14 ? Math.round((max - s) / 2) : Math.round(Math.max(0, Math.min(max - s, (a + b) / 2 - s / 2))), short = Math.round((min - s) / 2);
  return { x: tall ? short : long, y: tall ? long : short, s, bg, u, c };
}
export async function square(input: Buffer, f: Frame, size: number, quality: number): Promise<Buffer> {
  const { width: W = 0, height: H = 0 } = await sharp(input).metadata(), out = Math.min(size, Math.max(320, Math.round(f.s * 1.4))), k = out / f.s;
  const l = Math.max(0, f.x), t = Math.max(0, f.y), r = Math.min(W, f.x + f.s), b = Math.min(H, f.y + f.s), w = Math.max(1, Math.round((r - l) * k)), h = Math.max(1, Math.round((b - t) * k));
  // Fond presque blanc : ramené au blanc pur, il se confond ensuite avec le cadre de la boutique.
  const tone = [1, 3, 5].map((i) => parseInt(f.bg.slice(i, i + 2), 16)), white = (x: ReturnType<typeof sharp>) => (f.c ? x.linear(tone.map((v) => 256 / v), [0, 0, 0]) : x), back = f.c ? "#ffffff" : f.bg;
  const part = white(sharp(input).flatten({ background: f.bg }).toColourspace("srgb")).extract({ left: l, top: t, width: r - l, height: b - t }).resize(Math.min(w, out), Math.min(h, out), { fit: "fill", kernel: "lanczos3" });
  if (w >= out && h >= out) return part.webp({ quality, effort: 4 }).toBuffer();
  const base = f.u ? sharp({ create: { width: out, height: out, channels: 3, background: back } }) : sharp(await sharp(input).resize(out, out, { fit: "cover" }).blur(Math.max(8, out / 22)).modulate({ saturation: 0.7 }).toBuffer());
  const pw = Math.min(w, out), ph = Math.min(h, out), fx = !f.u && pw < out ? Math.round(pw * 0.09) : 0, fy = !f.u && ph < out ? Math.round(ph * 0.09) : 0; let top = await part.png({ compressionLevel: 1 }).toBuffer();
  // Fond prolongé : les bords se fondent, sans raccord visible.
  if (fx || fy) { const horizontal = fx > 0, e = ((horizontal ? fx / pw : fy / ph) * 100).toFixed(2), mask = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}"><defs><linearGradient id="g" x1="0" y1="0" x2="${horizontal ? 1 : 0}" y2="${horizontal ? 0 : 1}"><stop offset="0" stop-opacity="0"/><stop offset="${e}%" stop-opacity="1"/><stop offset="${100 - Number(e)}%" stop-opacity="1"/><stop offset="100%" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`; top = await sharp(top).ensureAlpha().composite([{ input: Buffer.from(mask), blend: "dest-in" }]).png({ compressionLevel: 1 }).toBuffer(); }
  return base.composite([{ input: top, left: Math.max(0, Math.min(out - Math.min(w, out), Math.round((l - f.x) * k))), top: Math.max(0, Math.min(out - Math.min(h, out), Math.round((t - f.y) * k))) }]).webp({ quality, effort: 4 }).toBuffer();
}
