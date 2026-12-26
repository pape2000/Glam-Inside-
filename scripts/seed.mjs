const typo = (v) => JSON.parse(JSON.stringify(v).replace(/(\p{L})'(?=\p{L})/gu, "$1’"));
// Contenu éditorial initial. N'écrase jamais ce que le propriétaire a modifié.
export async function seedContent(sql) {
  const put = (key, value) => sql`insert into settings (key, value) values (${key}, ${sql.json(typo(value))}) on conflict (key) do nothing`;
  await put("brand", { name: "Glam'Inside", slogan: "Parfumerie & accessoires", logo: null, mark: null, favicon: null, announcement: "",
    about: "Une collection raffinée de parfums, de lunettes et d'accessoires, choisie pour celles et ceux qui recherchent l'exclusivité." });
  await put("contact", { phone: "+221 78 486 63 27", whatsapp: "221784866327", email: "glaminsidesn@gmail.com", address: "" });
  await put("visitors", { mode: "real", publicDisplay: false, min: 3, max: 12, interval: 20 });
  await put("pages", {
    livraison: { title: "Livraison", body: "Les frais et les délais dépendent de votre destination. Si un tarif est fixé pour votre zone, il s'affiche avant la validation de votre commande. Sinon, nous convenons des frais avec vous par téléphone, avant toute expédition.\n\nNous vous appelons au numéro indiqué pour confirmer la commande et convenir du passage du livreur. Pensez à vérifier votre numéro et à préciser votre quartier.\n\nUne question ? Écrivez-nous sur WhatsApp ou appelez-nous, 7 jours sur 7." },
    retours: { title: "Retours et échanges", body: "Un article ne vous convient pas ou présente un défaut ? Contactez-nous dès la réception, avec votre numéro de commande et une photographie de l'article.\n\nNous étudions chaque demande avec vous et vous confirmons la solution retenue avant tout retour." },
    conditions: { title: "Conditions générales de vente", body: "Commande\nToute commande passée sur ce site est enregistrée, puis confirmée par notre équipe par téléphone ou message.\n\nPrix\nLes prix sont indiqués en francs CFA. Les frais de livraison s'ajoutent selon la zone choisie. Ils sont affichés avant la validation ou, sans tarif fixe, convenus avec vous par téléphone avant la confirmation de la commande.\n\nPaiement\nLes moyens de paiement disponibles sont proposés au moment de la commande. Une commande n'est considérée comme payée qu'après réception effective du règlement.\n\nDisponibilité\nLes articles sont proposés dans la limite des stocks. En cas d'indisponibilité, nous vous contactons pour convenir d'une solution." },
    confidentialite: { title: "Politique de confidentialité", body: "Données recueillies\nPour traiter votre commande : nom, téléphone, adresse, ville, quartier et instructions de livraison. Pour la newsletter : votre adresse e-mail.\n\nMesure d'audience\nNous comptons les visites à l'aide d'un identifiant aléatoire enregistré dans votre navigateur. Votre adresse IP n'est pas conservée avec ces statistiques.\n\nPixels publicitaires\nIls ne sont chargés qu'avec votre accord.\n\nPanier non finalisé\nNous ne vous recontactons au sujet d'un panier que si vous avez coché la case prévue à cet effet.\n\nVos droits\nPour consulter, corriger ou supprimer vos données, contactez-nous aux coordonnées indiquées en bas de page." },
  });
  const [{ socials }] = await sql`select count(*)::int as socials from social_links`;
  const [{ seeded }] = await sql`select exists(select 1 from settings where key = 'seeded') as seeded`;
  if (seeded) return;
  if (!socials) await sql`insert into social_links ${sql([
    { name: "Instagram", icon: "instagram", url: "https://instagram.com/___glaminside", position: 0 },
    { name: "Facebook", icon: "facebook", url: "https://facebook.com/profile.php?id=100088774065531", position: 1 },
  ])}`;
  await sql`insert into tags ${sql([["Nouveau", "champagne"], ["Bestseller", "noir"], ["Exclusivité", "noir"], ["Édition limitée", "ivoire"], ["Coup de cœur", "ivoire"]].map(([name, tone], position) => ({ name, tone, position, slug: name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace("œ", "oe").toLowerCase().replace(/\W+/g, "-") })))} on conflict do nothing`;
  const byName = async (name) => (await sql`select id from products where name = ${name} order by id limit 1`)[0]?.id;
  const names = async (...n) => (await Promise.all(n.map(byName))).filter(Boolean);
  const cat = async (slug) => (await sql`select id from categories where slug = ${slug}`)[0]?.id ?? null;
  const S = [
    ["hero", "Grande bannière", { eyebrow: "", title: "L'élégance vient de l'intérieur", text: "Parfums, lunettes, montres et bijoux, choisis pour celles et ceux qui recherchent l'exclusivité.", button: "Découvrir les parfums", link: "/collections/parfums", button2: "Toutes les collections", link2: "/collections", products: await names("Jean Paul Gaultier Divine", "EMBERLYN", "MATAMBA"), theme: "noir", height: 88 }],
    ["categories", "Les univers", { title: "Les univers", text: "", categories: [], theme: "blanc" }],
    ["promotions", "Sélection précieuse", { title: "La sélection précieuse", text: "Des pièces choisies, à un prix d'exception, tant qu'elles sont là.", limit: 8, layout: "defile", button: "Voir toute la sélection", link: "/promotions", theme: "noir" }],
    ["new", "Nouveautés", { title: "Dernières arrivées", text: "", limit: 6, layout: "liste", button: "", link: "", theme: "blanc" }],
    ["products", "Parfums à l'honneur", { title: "Le sillage avant tout", text: "Les grandes maisons et nos compositions, du floral poudré au boisé profond.", category: await cat("parfums"), products: [], limit: 5, layout: "editoriale", onlyAvailable: true, button: "Tous les parfums", link: "/collections/parfums", theme: "blanc" }],
    ["editorial", "Montres Glam'Inside", { title: "L'Afrique au centre du cadran", text: "Nos montres signées Glam'Inside portent le continent en leur cœur. Un trait graphique, un bracelet milanais, une heure qui raconte d'où l'on vient.", button: "Voir les montres", link: "/collections/montres", image: null, products: await names("MATAMBA"), side: "gauche", theme: "noir" }],
    ["bestsellers", "Meilleures ventes", { title: "Les plus demandés", text: "", products: [], limit: 4, theme: "ivoire" }],
    ["brand", "La maison", { title: "Glam'Inside, la maison", text: "Chez Glam'Inside, rencontrez l'élégance. Nous réunissons des parfums envoûtants, des lunettes au dessin net et des accessoires pensés pour durer. Chaque pièce est choisie avec soin, pour celles et ceux qui recherchent l'exclusivité.", image: null, products: await names("GLAM 100"), button: "Nous écrire sur WhatsApp", link: "whatsapp", theme: "blanc" }],
    ["newsletter", "Newsletter", { title: "Les arrivages, avant tout le monde", text: "Un message de temps en temps. Rien d'autre.", button: "S'inscrire", theme: "noir" }],
    ["products", "Bracelets", { title: "Au poignet", text: "Cuir tressé et lignes nettes. À porter seuls ou superposés.", category: await cat("bracelets"), products: [], limit: 4, onlyAvailable: true, button: "Tous les bracelets", link: "/collections/bracelets", theme: "blanc" }],
    ["reassurance", "Nos engagements", { items: [{ title: "Livraison en moins de 24 h", text: "Un appel, un livreur, votre commande." }, { title: "Paiement à la réception", text: "Vous réglez quand vous recevez." }, { title: "À votre écoute 7 j/7", text: "Par téléphone et sur WhatsApp." }], theme: "blanc" }],
  ];
  const rows = S.map(([type, name, content], position) => ({ id: crypto.randomUUID(), type, name, content: typo(content), position, enabled: !["Bracelets", "Nos engagements"].includes(name) }));
  for (const r of rows) await sql`insert into sections (id, type, name, content, position, enabled) values (${r.id}, ${r.type}, ${r.name}, ${sql.json(r.content)}, ${r.position}, ${r.enabled})`;
  await sql`insert into section_publications (snapshot, author) values (${sql.json(rows)}, 'Installation')`;
  await sql`insert into settings (key, value) values ('seeded', 'true')`;
}
