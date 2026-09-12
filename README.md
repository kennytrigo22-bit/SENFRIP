# KatiKati

Marketplace de vente de vêtements, chaussures et accessoires de seconde main au
Sénégal — vendeurs particuliers ↔ acheteurs, dépôt vendeur en point relais,
livraison assurée par KatiKati, paiement cash à la livraison.

Cahier des charges complet : [`KatiKati_Cahier_des_charges.md`](./KatiKati_Cahier_des_charges.md).
Schéma de base de données documenté : [`docs/DATABASE.md`](./docs/DATABASE.md).

## Stack technique

- **Monorepo** : pnpm workspaces + Turborepo
- **Backend** (`apps/api`) : NestJS + TypeScript, API REST, Prisma + PostgreSQL, BullMQ + Redis pour les jobs planifiés (délais de validation, de règlement, de litige)
- **Frontend** (`apps/web`) : Next.js (App Router) + TypeScript + Tailwind CSS
- **Partagé** (`packages/shared`) : enums et clés de paramètres système communs à l'API et au web
- **Stockage photos** : S3-compatible (MinIO en local)

Aucune valeur métier (délai, montant, pourcentage) n'est codée en dur : tout est
lu depuis la table `SystemParameter`, éditable depuis le back-office admin sans
redéploiement (voir §7.8 du cahier des charges).

## Prérequis

- Node.js ≥ 20
- pnpm (`corepack enable` ou `npm install -g pnpm`)
- Docker + Docker Compose

## Installation

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm db:migrate
pnpm db:seed
```

`docker compose up -d` démarre PostgreSQL (port `5433` en local, pour éviter les
conflits avec d'autres projets), Redis (`6380`) et MinIO (`9000`/`9001` — console
sur `9001`, identifiants dans `.env`).

Le seed charge les données de démarrage : les 3 points relais (HLM Grand Yoff,
Niarry Tally, Dieuppeul), les 7 zones de livraison avec leurs prix, les 5 grades
d'état, les catégories/sous-catégories de base, et tous les paramètres système
(§7.8).

## Lancer le projet en local

```bash
pnpm dev
```

Démarre l'API (`http://localhost:4000/api`) et le web (`http://localhost:3000`)
en parallèle via Turborepo. Pour lancer un seul workspace :

```bash
pnpm --filter @katikati/api dev
pnpm --filter @katikati/web dev
```

Vérifier que tout fonctionne : `http://localhost:3000` doit afficher
« API : connectée (ok) ».

## Structure du projet

```
apps/
  api/            NestJS — API REST, logique métier, jobs planifiés
    prisma/       schema.prisma, migrations, seed.ts
    src/
      config/     configuration + validation des variables d'environnement
      prisma/     module Prisma partagé
      modules/    un module par domaine métier (auth, catalogue, commandes, ...)
      common/     filtres, guards, décorateurs transverses
  web/            Next.js — front-end mobile-first
    src/
      app/        routes (groupes de routes : boutique, acheteur, vendeur, admin)
      components/ composants réutilisables (charte graphique commune)
packages/
  shared/         enums et clés de paramètres système partagés (API ↔ web)
docs/
  DATABASE.md     documentation du schéma de base de données
```

## Commandes utiles

| Commande | Effet |
|---|---|
| `pnpm dev` | Lance l'API et le web en parallèle |
| `pnpm build` | Build de tous les workspaces |
| `pnpm db:migrate` | Crée/applique une migration Prisma (dev) |
| `pnpm db:seed` | Recharge les données de démarrage |
| `pnpm db:studio` | Ouvre Prisma Studio pour explorer la base |

## Problème connu : `pnpm build` du web sur Node 24 (mitigé)

Le projet a été migré vers Next.js 15.5.x (voir "Sécurité & production"
ci-dessous). Sur une machine de développement en Node.js 24 (non officiellement
supporté par Next.js, qui cible les LTS 18/20/22), `next build` peut encore
échouer de façon intermittente pendant la génération statique
(`Cannot read properties of null (reading 'useContext')`) à cause d'une
incompatibilité de bas niveau entre le pool de workers de Next.js et Node 24.
`experimental.cpus: 1` dans `apps/web/next.config.mjs` force une génération
séquentielle et contourne le problème (aucun impact sur les performances en
production, seulement sur la durée du build). Le Dockerfile de production
utilise Node 22 (LTS), où le problème ne se manifeste pas du tout — voir
"Sécurité & production".

## Variables d'environnement

Voir [`.env.example`](./.env.example) — un seul fichier `.env` à la racine,
partagé par l'API et le web (chargé via `dotenv-cli` dans les scripts de chaque
app). En V1, les fournisseurs SMS/email sont en mode `console` (OTP et liens
affichés dans les logs du terminal) — à remplacer par un vrai fournisseur
(Twilio, agrégateur local, SMTP...) en configurant `SMS_PROVIDER`/`EMAIL_PROVIDER`
sans changer le code (interface `SmsProvider`/`EmailProvider`).

Le règlement vendeur et le remboursement acheteur via Wave/Orange Money sont, en
V1, confirmés manuellement par l'administrateur dans le back-office (l'admin
effectue le virement depuis l'app Wave/OM puis renseigne la référence) — voir
`VendorSettlement` et `Dispute` dans le schéma. L'architecture (interface
`PayoutProvider`) permet de brancher les API réelles plus tard sans réécriture.

## Sécurité & production

- **Images Docker** : `apps/api/Dockerfile` et `apps/web/Dockerfile` (multi-stage,
  utilisateur non-root, Node 22 LTS). `docker-compose.prod.yml` déploie
  postgres/redis/minio/api/web ensemble — contrairement au `docker-compose.yml`
  de dev, aucune valeur par défaut faible n'est acceptée (le démarrage échoue
  si une variable sensible manque) et postgres/redis/minio ne sont **pas**
  exposés à l'hôte (réseau Docker interne uniquement ; seuls `api` et `web`
  sont censés être routés par un reverse proxy TLS externe, non fourni ici).
- **Dépendances** : `pnpm audit --prod` est passé de 42 vulnérabilités
  (dont 18 hautes — Next.js, sharp/libvips, multer, lodash, postcss...) à 1
  seule restante, non applicable (CVE Server-Sent Events de `@nestjs/core`
  11.x — cette API est en 10.x et n'utilise pas les SSE). Voir les
  `overrides` dans `pnpm-workspace.yaml`.
- **Photos privées** : les pièces jointes de litige, de ticket support et les
  notes vocales (potentiellement sensibles) ne sont plus servies en lecture
  publique anonyme — seuls `articles/` et `avatars/` le restent. Le reste est
  accessible uniquement via URL pré-signée à durée limitée, générée après
  vérification d'accès côté API (`StorageService.toAccessibleUrl`).
- **OAuth Google** : protection anti-CSRF (`state`) implémentée manuellement
  via cookie httpOnly de courte durée (`GoogleAuthGuard`/`GoogleStateGuard`),
  l'API n'ayant pas de session Express.
- **Garde-fou providers** : le démarrage en production échoue si
  `SMS_PROVIDER`/`EMAIL_PROVIDER` sont restés sur `console` (qui loggerait les
  codes OTP/liens de réinitialisation en clair au lieu de les envoyer) — un
  vrai fournisseur doit être configuré avant déploiement.
- **En-têtes de sécurité** (`apps/web/next.config.mjs`) : CSP, HSTS (prod
  uniquement), `X-Frame-Options`, `Permissions-Policy` (micro autorisé sur
  `self` uniquement, pour la note vocale support), `Cross-Origin-Opener-Policy`.

## État d'avancement

Le développement suit un plan par phases (voir le cahier des charges et le suivi
de projet). Phase actuelle : **Phase 0 — socle technique** (monorepo, base de
données, seed, squelettes API/web) ✅. Prochaine étape : authentification et
comptes (Phase 1).
