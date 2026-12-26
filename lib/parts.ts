/** Pourcentages entiers dont la somme fait toujours exactement 100 (méthode du plus fort reste). */
export function parts(v: number[]): number[] {
  const t = v.reduce((s, x) => s + x, 0); if (t <= 0) return v.map(() => 0);
  const brut = v.map((x) => (x / t) * 100), r = brut.map(Math.floor), reste = 100 - r.reduce((s, x) => s + x, 0);
  brut.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, reste).forEach(([, i]) => r[i]++);
  return r;
}
