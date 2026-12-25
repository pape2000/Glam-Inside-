// Convertit l'export Ecwid en data/catalogue.json : node --experimental-strip-types scripts/build-catalogue.mjs export.csv
import { readFileSync, writeFileSync } from "node:fs";
import { parseCatalogue } from "../lib/catalogue.ts";
const FEATURED = new Set("565222621 525126137 551747593 574741050 574732203 574741085 577316558 577446174 580932757 580910242 580936508 586274175 586274703 586277663 599181511 599144229 599144231".split(" "));
const r = parseCatalogue(readFileSync(process.argv[2], "utf8"), "csv");
for (const p of r.items) p.featured = FEATURED.has(p.externalId); // « Produits phares » de l'ancienne boutique
writeFileSync(new URL("../data/catalogue.json", import.meta.url), JSON.stringify(r).replace("Tub2reuse", "Tubéreuse")); // faute de frappe de l'export
console.log(r.rows, "lignes,", r.items.length, "produits,", r.items.filter((p) => p.featured).length, "phares");
for (const i of r.issues) console.log(i.level, i.row, i.name, "—", i.message);
