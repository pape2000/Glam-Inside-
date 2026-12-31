// Interface de la visite : présentation, commandes, fiches des vrais produits, panier.
const $ = s => document.querySelector(s), corps = document.body, FCFA = n => n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ') + ' FCFA';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
// Deux usages, une seule boutique : posée sur le site, elle utilise le vrai panier ; ailleurs, elle renvoie vers le site et WhatsApp.
const SITE = /\/boutique-3d(\/|$)/.test(location.pathname), ADRESSE = 'https://glam-inside-zeta.vercel.app', WHATSAPP = '221784866327', RELEVE = '31 décembre 2026';
const lien = p => (SITE ? '' : ADRESSE) + '/produit/' + p.slug;
const RAYONS = [['comptoir', 'Comptoir'], ['parfums', 'Parfums'], ['lunettes', 'Lunettes'], ['montres', 'Montres'], ['bracelets', 'Bracelets et sacs']];
const LIEUX = { comptoir: [[-.35, -.75], [.05, 2.6, 1.42]], parfums: [[-2.7, -.6], [-4.2, -.6, 1.45]], lunettes: [[2.85, -.2], [2.85, 1.35, 1.5]], montres: [[2.95, -.05], [4.2, -.05, 1.4]], bracelets: [[2.95, -2.1], [4.2, -2.72, 1.35]] };
const TITRES = { parfums: 'Parfums', lunettes: 'Lunettes', montres: 'Montres', bracelets: 'Bracelets', sacs: 'Sacs et portefeuilles' };
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, tactile = matchMedia('(pointer: coarse)').matches || matchMedia('(hover: none)').matches;
if (tactile) corps.classList.add('tactile');
let monde = null, CAT = [], P = {}, retour = null, sans3D = false;

// ---------- Panier ----------
// lignes : [{ id, q, ligne? }]. Sur le site, c'est le panier réel de la boutique, prix et stocks vérifiés par le serveur.
const CLE = 'glam-inside-3d-selection'; let panier = [], total = 0, occupe = false; if (!SITE) try { panier = JSON.parse(localStorage.getItem(CLE)) || []; } catch { }
const nombre = () => panier.reduce((s, l) => s + l.q, 0);
const ranger = () => { if (!SITE) { try { localStorage.setItem(CLE, JSON.stringify(panier)); } catch { } total = panier.reduce((s, l) => s + (P[l.id]?.prix || 0) * l.q, 0); } const n = nombre(); $('#nb').hidden = !n; $('#nb').textContent = n; $('#panier-b').setAttribute('aria-label', n ? `Panier, ${n} article${n > 1 ? 's' : ''}` : 'Panier vide'); };
const avis = t => { const a = $('#avis'); a.textContent = t; a.classList.add('vu'); clearTimeout(avis.t); avis.t = setTimeout(() => a.classList.remove('vu'), 3200); };
const recevoir = v => { panier = v.lines.map(l => ({ id: String(l.productId), ligne: l.id, q: l.quantity, nom: l.name, variante: l.variant, prix: l.unitPrice, image: l.imageId, max: l.max, ok: l.available })); total = v.subtotal; ranger(); };
async function serveur(corpsReq) {
  occupe = true; try { const r = await fetch('/api/cart', corpsReq ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpsReq) } : { cache: 'no-store' }), d = await r.json(); if (d.lines) recevoir(d); else if (d.cart) recevoir(d.cart); if (!r.ok) { avis(d.error || 'Une erreur est survenue.'); return false; } return true; }
  catch { avis('Connexion interrompue. Réessayez.'); return false; } finally { occupe = false; }
}
async function ajouter(id) { if (SITE) return serveur({ action: 'add', id: +id, variantId: null, quantity: 1 }); const l = panier.find(l => l.id === id); if (l) l.q = Math.min(10, l.q + 1); else panier.push({ id, q: 1 }); ranger(); return true; }
async function quantite(i, q) { const l = panier[i]; if (!l) return; if (SITE) { const ok = await serveur({ action: 'quantity', id: l.ligne, quantity: q }), n = panier.find(x => x.ligne === l.ligne); if (ok && n && q > n.q) avis(`Il n'en reste que ${n.q} en stock`); return ok; } if (q < 1) panier.splice(i, 1); else l.q = Math.min(10, q); ranger(); }

// ---------- Panneaux ----------
function ouvrir(el) { for (const q of document.querySelectorAll('.panneau')) if (q !== el) q.hidden = true; if (el.hidden) retour = document.activeElement; el.hidden = false; }
function fermer(el) { el.hidden = true; if (el.id === 'fiche') { corps.classList.remove('avec-fiche'); monde?.poser(); if (monde && !corps.classList.contains('intro')) monde.mode = 'visite'; } if (retour?.isConnected && retour !== corps) retour.focus({ preventScroll: true }); retour = null; }
const fermerTout = () => { if (!$('#loupe').hidden) { fermerLoupe(); return 1; } const o = [...document.querySelectorAll('.panneau:not([hidden])')]; o.forEach(fermer); return o.length; };

// ---------- Fiche produit ----------
let vue = 0, courant = null;
function fiche(id, pose) {
  const p = courant = P[id]; vue = 0; const f = $('#fiche'); ouvrir(f); corps.classList.add('avec-fiche'); $('#nom').classList.remove('vu');
  if (monde && pose) monde.prendre(pose);
  dessinerFiche(p, !!(monde && pose)); f.querySelector('.croix').focus({ preventScroll: true });
}
const prixHtml = p => `<p class="prix"><span>${FCFA(p.prix)}</span>${p.avant ? ` <s>${FCFA(p.avant)}</s> <em>−${Math.round((1 - p.prix / p.avant) * 100)} %</em>` : ''}</p>`;
function dessinerFiche(p, trois) {
  const f = $('#fiche'), sc = f.querySelector('.corps')?.scrollTop || 0; if (!trois && !vue) vue = 1; f.classList.toggle('photo-ouverte', !!vue);
  f.innerHTML = `<div class="tete"><h2 id="f-nom">${esc(p.nom)}</h2><button class="croix" aria-label="Reposer le produit">${X}</button></div>
  <div class="corps"><p class="type">${esc(p.cat || p.type)}<span class="${p.dispo ? 'stock' : 'stock non'}">${p.dispo ? 'En stock' : 'Épuisé'}</span></p>${prixHtml(p)}
  ${vue ? `<button class="vue" data-loupe aria-label="Agrandir la photo"><img src="${esc(p.photos[vue - 1])}" alt="${esc(p.nom)}, photo du produit"><span>Agrandir</span></button>` : ''}
  <div class="photos" role="group" aria-label="Vues du produit">${trois ? `<button class="trois" data-vue="0" aria-pressed="${!vue}">En main</button>` : ''}${p.photos.map((u, i) => `<button data-vue="${i + 1}" aria-pressed="${vue === i + 1}" aria-label="Photo ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy" width="74" height="74"></button>`).join('')}</div>
  ${p.desc ? `<p class="desc">${esc(p.desc)}</p>` : ''}${p.infos.length ? `<dl>${p.infos.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : ''}
  <p class="demo"><a class="lien" href="${lien(p)}" target="_blank" rel="noopener">Voir la fiche sur le site</a>${SITE ? '' : `<br>Prix du site au ${RELEVE}.`}</p></div>
  <div class="pied deux">${p.dispo ? `<button class="or" data-ajout>Ajouter au panier</button>${SITE ? '<button class="fin" data-achat>Acheter maintenant</button>' : `<a class="fin" href="${lien(p)}" target="_blank" rel="noopener">Acheter sur le site</a>`}` : '<p>Ce produit vient d’être épuisé.</p>'}</div>`;
  f.querySelector('.corps').scrollTop = sc; f.dataset.trois = trois ? 1 : '';
}
$('#fiche').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const trois = !!$('#fiche').dataset.trois;
  if (b.classList.contains('croix')) return fermer($('#fiche'));
  if ('loupe' in b.dataset) return ouvrirLoupe(courant);
  if (b.dataset.vue) { vue = +b.dataset.vue; dessinerFiche(courant, trois); $(`#fiche [data-vue="${vue}"]`)?.focus({ preventScroll: true }); }
  if ('ajout' in b.dataset && !occupe) { const p = courant; b.disabled = true; const ok = await ajouter(p.id); b.disabled = false; if (ok) { avis(`${p.nom} est dans votre panier`); delete b.dataset.ajout; b.dataset.voir = 1; b.textContent = 'Voir le panier'; } }
  else if (b.dataset.voir) return panneauPanier();
  if ('achat' in b.dataset && !occupe && await ajouter(courant.id)) location.href = '/commande';
});
// Photo en grand, à parcourir du doigt ou à la souris
function ouvrirLoupe(p) { const l = $('#loupe'); l.innerHTML = `<button class="croix" aria-label="Fermer la photo">${X}</button><div class="toile"><img src="${esc(p.photos[Math.max(0, vue - 1)])}" alt="${esc(p.nom)}"></div>`; l.hidden = false; l.querySelector('.croix').focus({ preventScroll: true }); }
function fermerLoupe() { $('#loupe').hidden = true; $('#fiche [data-loupe]')?.focus({ preventScroll: true }); }
$('#loupe').addEventListener('click', e => { const i = e.target.closest('img'); if (i) { const g = i.parentElement, zoom = !g.classList.contains('gros'), r = i.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; g.classList.toggle('gros', zoom); if (zoom) { g.scrollLeft = fx * g.scrollWidth - g.clientWidth / 2; g.scrollTop = fy * g.scrollHeight - g.clientHeight / 2; } } else fermerLoupe(); });

// ---------- Panier ----------
function rangerFiche() { if (monde?.inspecte) { monde.poser(); monde.mode = 'visite'; } corps.classList.remove('avec-fiche'); }
async function panneauPanier() { const el = $('#panier'); rangerFiche(); ouvrir(el); dessinerPanier(); el.querySelector('.croix').focus({ preventScroll: true }); if (SITE) { await serveur(); dessinerPanier(); } }
const messageWhatsApp = () => 'Bonjour Glam Inside, je souhaite commander :\n' + panier.map(l => `- ${l.q} x ${P[l.id].nom} (${FCFA(P[l.id].prix * l.q)}) ${lien(P[l.id])}`).join('\n') + `\nTotal des articles : ${FCFA(total)}`;
function dessinerPanier() {
  const el = $('#panier'); let c, p;
  if (!panier.length) { c = `<div class="vide"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/></svg><p>Rien pour le moment. Prenez un produit en rayon et ajoutez-le ici.</p></div>`; p = `<button class="or" data-fin>Continuer la visite</button>`; }
  else {
    c = panier.map((l, i) => { const a = P[l.id], n = esc(l.nom || a.nom), u = l.prix ?? a.prix, img = l.image && SITE ? `/media/${l.image}/320` : a?.photos[0]; return `<div class="ligne"><img src="${esc(img || '')}" alt="" width="78" height="78"><b>${n}</b><span>${FCFA(u * l.q)}</span><small>${l.ok === false ? `<span class="err">${l.max ? `Il en reste ${l.max}` : 'Plus disponible'}</span>` : l.variante ? esc(l.variante) : SITE ? `${FCFA(u)} l'unité` : `<a class="lien" href="${lien(a)}" target="_blank" rel="noopener" aria-label="Acheter ${n} sur le site">Acheter sur le site</a>`}</small><div class="qte"><button data-moins="${i}" aria-label="Un de moins : ${n}">−</button><span>${l.q}</span><button data-plus="${i}" aria-label="Un de plus : ${n}">+</button></div><button class="ret lien" data-retire="${i}" aria-label="Retirer ${n}">Retirer</button></div>`; }).join('');
    p = `<div class="tot g"><span>Total des articles</span><span>${FCFA(total)}</span></div>` + (SITE ? `<a class="or" href="/commande">Passer commande</a><a class="lien" href="/panier">Voir le panier du site</a>` : `<a class="or" href="https://wa.me/${WHATSAPP}?text=${encodeURIComponent(messageWhatsApp())}" target="_blank" rel="noopener">Commander sur WhatsApp</a><p class="demo">WhatsApp s'ouvre avec votre liste déjà écrite. Rien ne part sans vous. Livraison et prix sont confirmés par la boutique.</p>`);
  }
  el.innerHTML = `<div class="tete"><h2>Votre panier</h2><button class="croix" aria-label="Fermer">${X}</button></div><div class="corps">${c}</div><div class="pied">${p}</div>`;
}
$('#panier').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (b.classList.contains('croix') || 'fin' in d) return fermer($('#panier')); if (occupe) return;
  if (d.plus) await quantite(+d.plus, panier[d.plus].q + 1); if (d.moins) await quantite(+d.moins, panier[d.moins].q - 1); if (d.retire) await quantite(+d.retire, 0);
  dessinerPanier(); (d.plus && $(`#panier [data-plus="${d.plus}"]`) || d.moins && $(`#panier [data-moins="${d.moins}"]`) || $('#panier .croix')).focus({ preventScroll: true });
});

// ---------- Tous les produits ----------
function catalogue() {
  const el = $('#catalogue'); rangerFiche();
  el.innerHTML = `<div class="tete"><h2>Les produits en rayon</h2><button class="croix" aria-label="Fermer">${X}</button></div><div class="corps"><div class="grille">${Object.keys(TITRES).map(r => `<h3>${TITRES[r]}</h3>` + CAT.filter(p => p.rayon === r && p.dispo).map(p => `<button data-id="${p.id}"><img src="${esc(p.photos[0])}" alt="" loading="lazy" width="200" height="200"><b>${esc(p.nom)}</b><span>${FCFA(p.prix)}</span></button>`).join('')).join('')}</div></div>`; ouvrir(el); el.querySelector('.croix').focus({ preventScroll: true });
}
$('#catalogue').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (!b.dataset.id) return fermer($('#catalogue')); const id = b.dataset.id; $('#catalogue').hidden = true;
  const visite = monde?.pret && !corps.classList.contains('intro'); if (visite) { const p = monde.trouver(id); monde.mode = 'visite'; monde.approcher(p, () => fiche(id, p)); } else fiche(id);
});

// ---------- Entrer, sortir, rayons ----------
const finAide = () => { $('#aide').classList.add('fini'); };
function entrer() {
  if (!monde?.pret) return; fermerTout(); $('#fondu').classList.add('vu');
  setTimeout(() => { corps.classList.remove('intro'); monde.pos = { x: -.15, y: -4.05 }; monde.lacet = 0; monde.tangage = -.02; monde.mode = 'visite'; $('#fondu').classList.remove('vu'); $('#toile').focus({ preventScroll: true }); marquer('');
    monde.aller(-.15, -2.6, [.05, 2.6, innerWidth < innerHeight ? 1.05 : 1.4]); if (!entrer.vu) $('#aide').classList.remove('fini'); entrer.vu = 1; }, calme ? 0 : 480);
}
function sortir() { fermerTout(); monde.arreter(); monde.designer(null); monde.manche.x = monde.manche.y = 0; monde.touches.clear(); $('#fondu').classList.add('vu'); setTimeout(() => { corps.classList.add('intro'); monde.poser(true); monde.mode = 'intro'; $('#fondu').classList.remove('vu'); $('#entrer').focus({ preventScroll: true }); }, calme ? 0 : 480); }
const marquer = r => document.querySelectorAll('#rayons button').forEach(b => b.setAttribute('aria-current', b.dataset.r === r));
$('#rayons').innerHTML = RAYONS.map(([r, n]) => `<button data-r="${r}">${n}</button>`).join('');
$('#rayons').addEventListener('click', e => { const r = e.target.dataset?.r; if (!r) return; fermerTout(); finAide(); monde.designer(null); const [p, c] = LIEUX[r]; marquer(r); monde.aller(...p, c); e.target.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calme ? 'auto' : 'smooth' }); });
$('#entrer').onclick = () => sans3D ? catalogue() : entrer(); $('#sortir').onclick = sortir; $('#panier-b').onclick = panneauPanier; $('#tous').onclick = catalogue; $('#liste-accueil').onclick = catalogue;
$('#compris').onclick = () => { finAide(); $('#toile').focus({ preventScroll: true }); }; $('#aide-b').onclick = () => $('#aide').classList.toggle('fini');

// ---------- Commandes ----------
function commandes() {
  const t = $('#toile'), etiq = $('#nom'), visite = () => !corps.classList.contains('intro'), libre = () => visite() && !document.querySelector('.panneau[aria-modal=true]:not([hidden])');
  const K = { KeyW: 'av', ArrowUp: 'av', KeyS: 'ar', ArrowDown: 'ar', KeyA: 'ga', KeyD: 'dr', ArrowLeft: 'tg', ArrowRight: 'td', ShiftLeft: 'vite', ShiftRight: 'vite' };
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!fermerTout() && visite()) $('#aide').classList.add('fini'); return; } if (e.target.matches?.('input,select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (K[e.code] && libre()) { if (monde.inspecte) { if (e.code.startsWith('Arrow')) { e.preventDefault(); monde.tourner(e.code === 'ArrowLeft' ? -30 : e.code === 'ArrowRight' ? 30 : 0, e.code === 'ArrowUp' ? -20 : e.code === 'ArrowDown' ? 20 : 0); return; } if (!e.repeat) fermer($('#fiche')); } monde.touches.add(K[e.code]); e.preventDefault(); marquer(''); if (!e.repeat && !K[e.code].startsWith('v')) setTimeout(finAide, 1500); }
    if ((e.code === 'Enter' || e.code === 'KeyE') && libre() && !monde.inspecte && (document.activeElement === t || document.activeElement === corps)) { const v = monde.viser(innerWidth / 2, innerHeight / 2); if (v?.pose) choisir(v.pose); }
  });
  addEventListener('keyup', e => K[e.code] && monde.touches.delete(K[e.code])); addEventListener('blur', () => monde.touches.clear());
  const pts = new Map(); let dep = null, pince = 0; const ecart = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  t.addEventListener('pointerdown', e => { if (!visite()) return; t.focus({ preventScroll: true }); t.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && monde.inspecte) { pince = ecart() / monde.inspecte.ech; if (dep) dep.m = 99; } if (pts.size === 1) dep = { x: e.clientX, y: e.clientY, t: performance.now(), m: 0 }; });
  t.addEventListener('pointermove', e => {
    if (!visite()) return; const p = pts.get(e.pointerId);
    if (p) { const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && pince && monde.inspecte) { monde.grossir(ecart() / pince); return; } if (dep) dep.m += Math.abs(dx) + Math.abs(dy); if (dep && dep.m > 7) { t.classList.add('tire'); monde.tourner(dx, dy); viseur(null); } }
    else if (e.pointerType === 'mouse' && !monde.inspecte) souris = [e.clientX, e.clientY];
  });
  const fin = e => { const etait = pts.delete(e.pointerId); t.classList.remove('tire'); if (etait && dep && e.type === 'pointerup' && dep.m <= 7 && performance.now() - dep.t < 600) toucher(e.clientX, e.clientY); if (pts.size < 2) pince = 0; if (!pts.size) dep = null; }; t.addEventListener('pointerup', fin); t.addEventListener('pointercancel', fin); t.addEventListener('pointerleave', () => { souris = null; viseur(null); });
  let souris = null, elan = 0; t.addEventListener('wheel', e => { e.preventDefault(); if (!libre()) return; if (monde.inspecte) { monde.grossir(monde.inspecte.ech * (e.deltaY < 0 ? 1.07 : .93)); return; } monde.touches.delete('av'); monde.touches.delete('ar'); monde.touches.add(e.deltaY < 0 ? 'av' : 'ar'); clearTimeout(elan); elan = setTimeout(() => { monde.touches.delete('av'); monde.touches.delete('ar'); }, 170); }, { passive: false });
  let vuPose = null; const viseur = v => { const p = v?.pose || null; t.classList.toggle('cible', !!p); if (p !== vuPose) { vuPose = p; monde.designer(p); if (p) { etiq.querySelector('b').textContent = P[p.id].nom; etiq.querySelector('span').textContent = FCFA(P[p.id].prix) + (P[p.id].avant ? '  au lieu de ' + FCFA(P[p.id].avant) : ''); } } etiq.classList.toggle('vu', !!p); repere(v?.sol && !tactile ? v.sol : null); };
  const an = repereSol(), repere = s => { an.visible = !!s && !monde.bloque(...s); if (s) an.position.set(s[0], s[1], .012); };
  let n = 0; monde.ecoute.image = () => { if (!visite()) return; if (monde.inspecte) { if (vuPose) viseur(null); an.visible = false; return; } if (souris && !pts.size && ++n % 2 === 0) viseur(monde.viser(...souris)); if (vuPose) { const [x, y, ok] = monde.ecran(vuPose), w = etiq.offsetWidth; etiq.style.transform = `translate(${Math.min(innerWidth - w - 8, Math.max(8, x - w / 2))}px,${Math.max(70, y - 62)}px)`; if (!ok) etiq.classList.remove('vu'); } };
  function choisir(p) { viseur(null); finAide(); if (monde.distance(p) < 1.9) { monde.arreter(); fiche(p.id, p); } else monde.approcher(p, () => { if (!monde.inspecte && libre()) fiche(p.id, p); }); }
  function toucher(x, y) { if (!libre()) return; if (monde.inspecte) return fermer($('#fiche')); const v = monde.viser(x, y); if (!v) return; if (v.pose) { if (tactile) { viseur(v); setTimeout(() => choisir(v.pose), 160); } else choisir(v.pose); } else { marquer(''); monde.aller(...v.sol); setTimeout(finAide, 1200); } }
  // Manche tactile
  const m = $('#manche'), b = m.querySelector('i'); let id = null; const bouger = e => { const r = m.getBoundingClientRect(); let dx = (e.clientX - r.left - r.width / 2) / (r.width * .4), dy = (e.clientY - r.top - r.height / 2) / (r.height * .4); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } monde.manche.x = Math.abs(dx) < .12 ? 0 : dx; monde.manche.y = Math.abs(dy) < .12 ? 0 : dy; b.style.transform = `translate(${dx * r.width * .32}px,${dy * r.width * .32}px)`; };
  m.addEventListener('pointerdown', e => { id = e.pointerId; m.setPointerCapture(id); bouger(e); marquer(''); setTimeout(finAide, 1500); }); m.addEventListener('pointermove', e => e.pointerId === id && bouger(e)); const l = e => { if (e.pointerId === id) { id = null; monde.manche.x = monde.manche.y = 0; b.style.transform = ''; } }; m.addEventListener('pointerup', l); m.addEventListener('pointercancel', l);
  addEventListener('resize', () => monde.taille()); document.addEventListener('contextmenu', e => e.target === t && e.preventDefault());
}
let repereSol;

// ---------- Démarrage ----------
/** Sur le site : prix, promotions et disponibilité du moment, lus dans le vrai catalogue. */
async function enDirect() {
  try {
    const r = await fetch('/api/boutique-3d', { cache: 'no-store' }); if (!r.ok) return; const L = new Map((await r.json()).map(p => [String(p.id), p]));
    for (const p of CAT) { const v = L.get(p.id); if (!v) { p.dispo = false; continue; } Object.assign(p, { nom: v.nom, slug: v.slug, prix: v.prix, avant: v.avant, dispo: v.dispo, desc: v.desc, infos: v.infos, photos: v.photos.length ? v.photos : p.photos }); }
  } catch { }
}
const bouton = (txt, ok) => { $('#entrer b').textContent = txt; $('#entrer').disabled = !ok; };
function repli(e) { console.warn('3D indisponible', e); sans3D = true; monde = null; corps.classList.remove('pret'); bouton('Voir les produits', true); $('#accueil p').textContent = 'La visite en 3D ne peut pas s’ouvrir sur cet appareil ou avec cette connexion. Tous les produits restent accessibles en liste, avec leurs fiches et le panier.'; }
async function demarrer() {
  try { CAT = await (await fetch('catalogue.json')).json(); } catch { try { CAT = await (await fetch('catalogue.json')).json(); } catch { bouton('Connexion interrompue, réessayer', true); $('#entrer').onclick = () => location.reload(); return; } }
  P = Object.fromEntries(CAT.map(p => [p.id, p])); if (!SITE) panier = panier.filter(l => P[l.id] && l.q > 0); ranger(); if (SITE) { serveur(); await enDirect(); }
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL2 absent');
    const [{ Monde }, THREE] = await Promise.all([import('./monde.js'), import('three')]);
    const m = new Monde($('#toile'), { mobile: tactile || Math.min(innerWidth, innerHeight) < 600, calme });
    await m.charger(p => { $('#entrer').style.setProperty('--p', p); bouton(`Ouverture de la boutique, ${Math.round(p * 100)} %`, false); }); monde = m;
    repereSol = () => { const a = new THREE.Mesh(new THREE.RingGeometry(.11, .14, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd977'), transparent: true, opacity: .9, depthWrite: false })); a.visible = false; m.racine.add(a); return a; };
    m.ecoute.perdu = () => { corps.classList.add('intro'); fermerTout(); bouton('Rouvrir la boutique', true); $('#entrer').onclick = () => location.reload(); };
    commandes(); m.demarrer(); corps.classList.add('pret'); bouton('Entrer dans la boutique', true); window.__monde = m;
  } catch (e) { repli(e); }
}
demarrer();
