import type { Boutique3D } from "./boutique-3d";
/** Version des fichiers de la boutique 3D : à changer quand app.js ou style.css changent, pour que les visiteurs reçoivent la nouvelle. */
const V = 1;
/** La page de la boutique 3D. Elle n'existe que servie par la route /boutique-3d, qui vérifie d'abord l'interrupteur du gestionnaire. */
export const pageBoutique3D = (v: Boutique3D) => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<base href="/boutique-3d/">
<title>Glam Inside, boutique virtuelle</title>
<meta name="description" content="Entrez dans la boutique Glam Inside en 3D : parfums, lunettes, montres, bracelets et sacs en rayon.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#3a1224">
<link rel="icon" type="image/webp" href="logo.webp">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,400;6..96,500&family=Jost:wght@400;500;600&display=swap">
<link rel="stylesheet" href="style.css?v=${V}">
<style>:root{--ajout:${v.ajout.fond};--ajout-t:${v.ajout.texte};--achat:${v.achat.fond};--achat-t:${v.achat.texte}}</style>
<script type="importmap">{"imports":{"three":"./lib/three.module.min.js","three/addons/":"./lib/addons/"}}</script>
</head>
<body class="intro" data-ajouter="${+v.ajouter}" data-acheter="${+v.acheter}" data-fiche="${+v.fiche}">
<canvas id="toile" tabindex="-1" aria-label="Boutique Glam Inside en trois dimensions. La liste « Tous les produits » donne accès aux mêmes articles."></canvas>

<main id="accueil">
  <a class="retour-site" href="/">Retour au site</a>
  <div class="photo" aria-hidden="true"></div>
  <div class="bloc">
    <img src="logo.webp" alt="Glam Inside" width="420" height="300">
    <h1>Entrez, la boutique est ouverte.</h1>
    <p>Promenez-vous entre les parfums, les lunettes, les montres, les bracelets et les sacs. Touchez ce qui vous plaît pour le voir de près.</p>
    <button id="entrer" class="or" disabled><span class="jauge"></span><b>Ouverture de la boutique…</b></button>
    <button id="liste-accueil" class="lien">Voir la liste des produits</button>
    <small>Les vrais produits de Glam Inside, avec leurs photos et leurs prix.</small>
  </div>
</main>

<header id="barre" class="hud">
  <button id="sortir" class="rond long" aria-label="Sortir de la boutique"><svg viewBox="0 0 24 24"><path d="M14 4h5v16h-5M4 12h11M8 8l-4 4 4 4"/></svg><span>Sortir</span></button>
  <nav aria-label="Rayons" id="rayons"></nav>
  <div class="droite">
    <button id="tous" class="rond" aria-label="Tous les produits"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
    <button id="aide-b" class="rond" aria-label="Comment se déplacer"><svg viewBox="0 0 24 24"><path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.6v.1"/></svg></button>
    <button id="panier-b" class="rond" aria-label="Panier"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/></svg><i id="nb" hidden></i></button>
  </div>
</header>

<div id="manche" class="hud" aria-hidden="true"><i></i></div>
<div id="nom" class="hud" aria-hidden="true"><b></b><span></span></div>

<section id="aide" class="hud" aria-label="Comment se déplacer">
  <ul class="ordi">
    <li><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou les flèches pour marcher</li>
    <li>Glissez la souris pour regarder autour de vous</li>
    <li>Cliquez sur le sol pour y aller, sur un produit pour le prendre</li>
  </ul>
  <ul class="tel">
    <li>Le rond en bas à gauche vous fait marcher</li>
    <li>Glissez le doigt sur l'image pour regarder autour</li>
    <li>Touchez un produit pour le prendre, le sol pour y aller</li>
  </ul>
  <button id="compris" class="or petit">J'ai compris</button>
</section>

<aside id="fiche" class="panneau" role="dialog" aria-modal="false" aria-labelledby="f-nom" hidden></aside>
<aside id="panier" class="panneau" role="dialog" aria-modal="true" aria-label="Panier" hidden></aside>
<aside id="catalogue" class="panneau large" role="dialog" aria-modal="true" aria-label="Tous les produits" hidden></aside>
<div id="loupe" role="dialog" aria-modal="true" aria-label="Photo en grand" hidden></div>
<div id="avis" role="status" aria-live="polite"></div>
<div id="fondu" aria-hidden="true"></div>
<noscript><p style="position:fixed;inset:auto 0 0;padding:20px;background:#fff;color:#2a0f1c">La boutique virtuelle a besoin de JavaScript.</p></noscript>
<script type="module" src="app.js?v=${V}"></script>
</body>
</html>`;
/** Boutique 3D désactivée : rien de la 3D n'est envoyé. */
export const pageFermee = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Boutique 3D fermée, Glam Inside</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0a0a;color:#f7f5f0;font:17px/1.6 system-ui,sans-serif;text-align:center}main{padding:32px;max-width:32rem}h1{font:400 34px/1.15 Didot,"Bodoni 72",Georgia,serif;margin:0 0 12px}a{display:inline-block;margin-top:24px;padding:15px 30px;background:#f7f5f0;color:#0a0a0a;text-decoration:none;border-radius:.3rem}</style></head>
<body><main><h1>La boutique 3D est fermée pour le moment</h1><p>Tous nos produits restent disponibles sur le site.</p><a href="/">Retour au site</a></main></body></html>`;
