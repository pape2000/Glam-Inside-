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
| Photographies (Vercel Blob privé) | `glam-inside-photos` | `store_PCCoiTcxtvLDl2GS` |

À chaque déploiement, le build applique les migrations, importe le catalogue s'il est absent et copie les photos manquantes. L'opération est rejouable sans doublon. Les migrations refusent une base qui contient des tables étrangères.

**Migrer vers Supabase plus tard :** créer un projet dédié, y restaurer la base (`pg_dump` puis `pg_restore`), remplacer `POSTGRES_URL` et `POSTGRES_URL_NON_POOLING`, puis redéployer. Le code n'a pas à changer.

**Compte propriétaire :** ouvrir `/admin/setup`, saisir `SETUP_TOKEN` (variable du projet Vercel) et choisir un mot de passe. La page se ferme ensuite. Mot de passe perdu : `POSTGRES_URL=… NEW_PASSWORD=… npm run admin:reset -- email@exemple.com`.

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
- Authentification propre à Glam Inside : mots de passe scrypt, jetons de session hachés, révocation immédiate, blocage après 8 échecs, journal.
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
