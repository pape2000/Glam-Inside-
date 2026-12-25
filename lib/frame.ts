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
  // Photo d'ambiance : presque carrée, on la recentre ; sinon elle reste entière.
  const s = max / min <= 1.14 ? min : max;
  return { x: Math.round((W - s) / 2), y: Math.round((H - s) / 2), s, bg, u, c };
}
export async function square(input: Buffer, f: Frame, size: number, quality: number): Promise<Buffer> {
  const { width: W = 0, height: H = 0 } = await sharp(input).metadata(), out = Math.min(size, Math.max(320, Math.round(f.s * 1.4))), k = out / f.s;
  const l = Math.max(0, f.x), t = Math.max(0, f.y), r = Math.min(W, f.x + f.s), b = Math.min(H, f.y + f.s), w = Math.max(1, Math.round((r - l) * k)), h = Math.max(1, Math.round((b - t) * k));
  // Fond presque blanc : ramené au blanc pur, il se confond ensuite avec le cadre de la boutique.
  const tone = [1, 3, 5].map((i) => parseInt(f.bg.slice(i, i + 2), 16)), white = (x: ReturnType<typeof sharp>) => (f.c ? x.linear(tone.map((v) => 256 / v), [0, 0, 0]) : x), back = f.c ? "#ffffff" : f.bg;
  const part = white(sharp(input).flatten({ background: f.bg }).toColourspace("srgb")).extract({ left: l, top: t, width: r - l, height: b - t }).resize(Math.min(w, out), Math.min(h, out), { fit: "fill", kernel: "lanczos3" });
  if (w >= out && h >= out) return part.webp({ quality, effort: 4 }).toBuffer();
  const base = f.u ? sharp({ create: { width: out, height: out, channels: 3, background: back } }) : sharp(await sharp(input).resize(out, out, { fit: "cover" }).blur(Math.max(8, out / 22)).modulate({ saturation: 0.7 }).toBuffer());
  return base.composite([{ input: await part.png({ compressionLevel: 1 }).toBuffer(), left: Math.max(0, Math.min(out - Math.min(w, out), Math.round((l - f.x) * k))), top: Math.max(0, Math.min(out - Math.min(h, out), Math.round((t - f.y) * k))) }]).webp({ quality, effort: 4 }).toBuffer();
}
