// Demande du propriétaire : la section des montres de la page d'accueil devient la présentation de la boutique 3D. Appliqué une seule fois.
// La version d'avant reste dans « Versions publiées » et peut être reprise depuis le gestionnaire.
import postgres from "postgres";
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
if (!url) { console.log("[glam] Base absente : section Boutique 3D ignorée."); process.exit(0); }
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /@?(localhost|127\.0\.0\.1)/.test(url) ? false : "require" });
const NOM = "Montres Glam'Inside", neuf = { title: "Entrez dans la boutique", text: "Poussez la porte et promenez-vous entre nos rayons, en 3D.\n\nApprochez un parfum, une montre ou une paire de lunettes, puis commandez comme sur le site.", image: null, side: "gauche", theme: "noir" };
try {
  if (!(await sql`select 1 from settings where key = 'section_boutique_3d'`).length) {
    await sql.begin(async (tx) => {
      const deja = (await tx`select 1 from sections where type = 'boutique3d'`).length;
      const [s] = deja ? [] : await tx`update sections set type = 'boutique3d', name = 'Boutique 3D', content = ${tx.json(neuf)}, enabled = true, updated_at = now() where type = 'editorial' and name = ${NOM} returning id`;
      if (!deja && !s) throw new Error("section des montres introuvable");
      // La version publiée est reprise telle quelle, à cette section près : aucun autre brouillon n'est publié au passage.
      if (s) await tx`insert into section_publications (snapshot, author) select jsonb_agg(case when e->>'id' = ${s.id} then e || ${tx.json({ type: "boutique3d", name: "Boutique 3D", content: neuf, enabled: true })} else e end order by o), 'Boutique 3D'
        from (select snapshot from section_publications order by id desc limit 1) p, jsonb_array_elements(p.snapshot) with ordinality x(e, o) having bool_or(e->>'id' = ${s.id})`;
      await tx`insert into settings (key, value) values ('section_boutique_3d', ${tx.json({ remplace: NOM })})`;
    });
    console.log("[glam] section Boutique 3D installée");
  }
} catch (e) { console.log("[glam] section Boutique 3D non installée :", String(e.message ?? e).slice(0, 200)); }
await sql.end();
