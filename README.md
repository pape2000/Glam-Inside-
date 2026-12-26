# Glam Inside

Boutique en ligne et gestionnaire de Glam'Inside. Next.js (App Router), TypeScript, Tailwind CSS, PostgreSQL et stockage d'images dédiés, déploiement Vercel.

- Boutique : `/`
- Gestionnaire : `/admin/login`

## Infrastructure de production

Tout est réservé à Glam Inside, sans partage avec un autre site.

| Ressource | Nom | Identifiant |
| --- | --- | --- |
| Vercel (équipe 221 DIGITAL) | `glam-inside` | `prj_EFbDOkb0EQhg3uYtwwifRdQFjbVG` |
| Base PostgreSQL 17 (Neon, Francfort) | `glam-inside-production` | `wild-firefly-39595078` |
| Photographies et vidéos (Vercel Blob privé) | `glam-inside-photos` | `store_PCCoiTcxtvLDl2GS` |

À chaque déploiement, le build applique les migrations, importe le catalogue s'il est absent et copie les photos manquantes. L'opération est rejouable sans doublon. Les migrations refusent une base qui contient des tables étrangères.

**Passer à Supabase.** Créer un projet vide réservé à Glam Inside, puis :

```bash
SOURCE_POSTGRES_URL=… TARGET_POSTGRES_URL=… BLOB_READ_WRITE_TOKEN=… SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… \
  node scripts/migrate-to-supabase.mjs
```

Le script écrit une sauvegarde, refuse une cible non vide, copie les données et les fichiers, puis compare les empreintes. S'il annonce « complète et vérifiée », remplacer dans Vercel `POSTGRES_URL` et `POSTGRES_URL_NON_POOLING`, ajouter `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`, puis redéployer. Dès que ces deux dernières existent, Supabase Storage est utilisé à la place de Vercel Blob. Retour arrière : remettre les anciennes valeurs et redéployer.

**Code d'accès du gestionnaire.** Un seul code, conservé sous forme d'empreinte scrypt. Il se change dans Paramètres, Sécurité. Code perdu : `POSTGRES_URL=… npm run admin:code` en génère un nouveau et ferme toutes les sessions.

**Couverture vidéo.** Une vidéo par appareil, réglée dans Produits, Couverture et vidéos. Les deux vidéos d'origine, dans `assets/couverture`, sont installées une seule fois par `scripts/seed-cover.mjs`.

**Photos produits.** `scripts/frame-photos.mjs` mesure chaque photo au build (`media.frame`), puis `/media/<id>/d640` la sert dans un cadre carré centré sur le produit. L'original n'est jamais modifié.

**Variantes.** Types et valeurs dans `option_types` et `option_values`, déclinaisons par produit dans `product_variants`, reliées par `variant_values`.

**Commande.** Quatre informations : nom, téléphone, adresse, livraison ; une heure souhaitée facultative (`orders.delivery_time`). Les livraisons proposées viennent de `matchZones` (`lib/pricing.ts`), qui compare l'adresse aux quartiers des zones. Le serveur recalcule toujours frais, stock et remises.

**Sélection précieuse.** Section `promotions`, mise en page `defile`. Chaque photographie (`content.pieces`) se règle dans Sections : produit, photo, zoom, cadrage.

**Typographie.** Bodoni Moda (titres) et Jost (tout le reste), licence OFL, servies par le site depuis `app/fonts`.

**Logos des réseaux.** Générés depuis `simple-icons` (CC0) par `scripts/brand-icons.mjs`.

## Organisation

| Dossier | Contenu |
| --- | --- |
| `app/(shop)` | Boutique publique |
| `app/admin` | Gestionnaire et actions serveur |
| `components` | Interface, boutique et gestionnaire |
| `lib` | Règles métier : prix, commandes, authentification, médias |
| `supabase/migrations` | Schéma PostgreSQL et sécurité RLS |
| `data`, `scripts` | Catalogue Ecwid normalisé, migrations, contenu initial |
| `tests` | Tests unitaires et parcours complet |

## Sécurité

- RLS est actif sur toutes les tables, sans politique publique. Seul le serveur accède aux données.
- Authentification propre à Glam Inside : code unique haché (scrypt), jetons de session hachés, cookie HttpOnly, Secure et SameSite, expiration après 7 jours ou 48 heures sans activité, révocation immédiate, blocage après 6 essais, journal.
- Prix, remises, livraison et stock sont recalculés par le serveur, dans une transaction, au moment de la commande.
- Une commande n'est « payée » qu'après une notification signée du prestataire ou un encaissement confirmé par le propriétaire.

## Paiements

Paiement à la livraison actif. Wave s'active avec `WAVE_API_KEY` et `WAVE_WEBHOOK_SECRET` (notification : `/api/payments/wave`). Orange Money et carte : ajouter un fournisseur dans `lib/payments.ts`.

## Développement

```bash
npm install
cp .env.example .env.local   # base PostgreSQL locale et MEDIA_DIR=.local-media
npm run db:migrate && npm run dev
npm run typecheck && npm test
npm run build && TRACK_HEADLESS=1 ALLOW_INSECURE_COOKIES=1 npm start -- -p 3100
npm run test:e2e             # serveur local et base jetable uniquement
```

## Domaine glaminside.com

Rien n'est modifié à ce jour. Une fois la propriété vérifiée : ajouter le domaine au projet Vercel, recopier chez le registraire les enregistrements DNS affichés par Vercel, définir `SITE_URL=https://glaminside.com`, puis redéployer.

## Sauvegarde et restauration

Chaque nuit, Vercel appelle `/api/cron/sauvegarde` (secret `CRON_SECRET`) : toutes les données sont copiées, relues et vérifiées dans le stockage privé, hors de Neon. Le propriétaire peut aussi en faire une et la télécharger dans Paramètres › Sauvegardes.

Pour restaurer : créer une base vide, lancer `TARGET_POSTGRES_URL=… node scripts/restaurer.mjs fichier.json.gz`, redéfinir le code avec `npm run admin:code`, puis remplacer `POSTGRES_URL` dans Vercel et redéployer. La base d'origine n'est jamais touchée.
