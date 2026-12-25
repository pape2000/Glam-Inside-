# Glam Inside

Boutique en ligne et gestionnaire de Glam'Inside. Next.js (App Router), TypeScript, Tailwind CSS, PostgreSQL et stockage Supabase, déploiement Vercel.

- Boutique : `/`
- Gestionnaire : `/admin/login`

## Mise en service

1. **Base dédiée.** Créer un projet Supabase réservé à Glam Inside. Ne jamais utiliser la base d'un autre site : les migrations refusent d'ailleurs toute base qui contient déjà des tables étrangères.
2. **Variables d'environnement** dans Vercel (liste commentée dans `.env.example`). L'intégration Supabase de Vercel fournit automatiquement `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`. Ajouter `SETUP_TOKEN` (32 caractères ou plus).
3. **Déployer.** Le build applique les migrations, importe les 454 produits et crée le contenu initial. L'opération est rejouable sans doublon.
4. **Compte propriétaire.** Ouvrir `/admin/setup`, saisir `SETUP_TOKEN` et choisir un mot de passe. La page se ferme définitivement ensuite.
5. **Avant la première commande.** Créer une zone dans Livraison. **Avant de résilier Ecwid**, lancer Produits › Importer › Rapatrier les photographies.

Mot de passe perdu : `POSTGRES_URL=… NEW_PASSWORD=… npm run admin:reset -- email@exemple.com`.

## Organisation

| Dossier | Contenu |
| --- | --- |
| `app/(shop)` | Boutique publique |
| `app/admin` | Gestionnaire et actions serveur |
| `components` | Interface, boutique et gestionnaire |
| `lib` | Règles métier : prix, commandes, authentification, médias |
| `supabase/migrations` | Schéma, sécurité RLS, espace de stockage |
| `data`, `scripts` | Catalogue Ecwid normalisé, migrations, contenu initial |
| `tests` | Tests unitaires et parcours complet |

## Sécurité

- RLS est actif sur toutes les tables, sans politique publique : l'API Supabase anonyme ne lit rien. Seul le serveur accède aux données.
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
