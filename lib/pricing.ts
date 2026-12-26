// Moteur de prix : pur, sans effet de bord. Toujours exécuté côté serveur avec les prix de la base.
export type Promotion = {
  id: number; name: string; code: string | null; kind: "percent" | "fixed"; value: number;
  startsAt: string | null; endsAt: string | null; maxUses: number | null; perCustomer: number | null; uses: number;
  minAmount: number; appliesTo: "all" | "selection"; active: boolean;
  productIds: number[]; excludedIds: number[]; categoryIds: number[];
};
export type PricedLine = { productId: number; categoryIds: number[]; unitPrice: number; quantity: number };
export type Zone = { id: number; name: string; areas: string[]; fee: number; freeFrom: number | null; delay: string; onCall?: boolean };

export const isEligible = (p: Promotion, productId: number, categoryIds: number[]) =>
  !p.excludedIds.includes(productId) &&
  (p.appliesTo === "all" || p.productIds.includes(productId) || p.categoryIds.some((c) => categoryIds.includes(c)));

export function promotionBlocker(p: Promotion, now = Date.now()): string | null {
  if (!p.active) return "Ce code n'est plus actif.";
  if (p.startsAt && Date.parse(p.startsAt) > now) return "Ce code n'est pas encore valable.";
  if (p.endsAt && Date.parse(p.endsAt) <= now) return "Ce code a expiré.";
  if (p.maxUses !== null && p.uses >= p.maxUses) return "Ce code a atteint sa limite d'utilisation.";
  return null;
}
export const unitDiscount = (p: Promotion, unit: number) => (p.kind === "percent" ? Math.round((unit * p.value) / 100) : 0);

export function promotionAmount(p: Promotion, lines: PricedLine[], now = Date.now()): { amount: number; reason: string | null } {
  const blocked = promotionBlocker(p, now);
  if (blocked) return { amount: 0, reason: blocked };
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  if (subtotal < p.minAmount) return { amount: 0, reason: `Ce code s'applique à partir de ${formatPrice(p.minAmount)}.` };
  const eligible = lines.filter((l) => isEligible(p, l.productId, l.categoryIds));
  if (!eligible.length) return { amount: 0, reason: "Aucun article de votre panier n'est concerné par ce code." };
  const amount = p.kind === "percent"
    ? eligible.reduce((s, l) => s + unitDiscount(p, l.unitPrice) * l.quantity, 0)
    : Math.min(p.value, eligible.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  return { amount, reason: null };
}

/** Les promotions ne se cumulent pas : la plus avantageuse pour le client est retenue. */
export function computeTotals(lines: PricedLine[], promos: { code: Promotion | null; automatic: Promotion[] }, zone: Zone | null, now = Date.now()) {
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  let best: Promotion | null = null, discount = 0, codeError: string | null = null;
  if (promos.code) {
    const r = promotionAmount(promos.code, lines, now);
    codeError = r.reason;
    if (r.amount > 0) { best = promos.code; discount = r.amount; }
  }
  for (const p of promos.automatic) {
    const r = promotionAmount(p, lines, now);
    if (r.amount > discount) { best = p; discount = r.amount; }
  }
  const net = subtotal - discount;
  const shipping = zone ? (zone.onCall ? 0 : zone.freeFrom !== null && net >= zone.freeFrom ? 0 : zone.fee) : null;
  return { subtotal, discount, promotion: best && { id: best.id, name: best.name, code: best.code }, codeError, shipping, shippingPending: !!zone?.onCall, total: net + (shipping ?? 0) };
}

export const formatPrice = (n: number) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")}\u00a0FCFA`;
/** Clé de comparaison d'un numéro sénégalais, quel que soit le format saisi. */
export const phoneKey = (s: string) => s.replace(/\D/g, "").replace(/^(00221|221)(?=\d{9}$)/, "");

export const plain = (s: string) => ` ${s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `.replace(/ dkr /g, " dakar ");
/** Zones qui correspondent à l'adresse saisie : un quartier listé, ou à défaut le nom de la zone. Vide si rien ne correspond. */
export function matchZones<Z extends Pick<Zone, "name" | "areas">>(address: string, zones: Z[]): Z[] {
  const a = plain(address), has = (x: string) => { const p = plain(x); return p.trim().length >= 3 && a.includes(p); };
  const byArea = zones.filter((z) => z.areas.some(has));
  return byArea.length ? byArea : zones.filter((z) => has(z.name));
}
/** Adresse sur une ligne. Les commandes récentes tiennent dans un seul champ ; les anciennes ont aussi un quartier et une ville. */
export const fullAddress = (o: { address: string; district?: string; city?: string }) => [o.address, o.district, o.city].filter(Boolean).join(", ");
