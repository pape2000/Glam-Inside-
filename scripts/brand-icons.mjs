// Extrait de la bibliothèque Simple Icons (CC0) les seuls logos de réseaux utilisés. À relancer pour en ajouter : node scripts/brand-icons.mjs
import { writeFileSync } from "node:fs";
import * as si from "simple-icons";
const L = { whatsapp: "siWhatsapp", instagram: "siInstagram", facebook: "siFacebook", tiktok: "siTiktok", youtube: "siYoutube", pinterest: "siPinterest", snapchat: "siSnapchat", x: "siX" };
const out = Object.fromEntries(Object.entries(L).map(([k, n]) => [k, { title: si[n].title, color: `#${si[n].hex.toLowerCase()}`, path: si[n].path }]));
writeFileSync(new URL("../lib/brand-icons.ts", import.meta.url), `// Fichier produit par scripts/brand-icons.mjs. Tracés et couleurs : Simple Icons, licence CC0. Les logos restent la propriété de leurs marques.\nexport const BRAND_ICONS: Record<string, { title: string; color: string; path: string }> = ${JSON.stringify(out, null, 2)};\n`);
