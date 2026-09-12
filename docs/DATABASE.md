# Base de données KatiKati

PostgreSQL, schéma géré par [Prisma](https://www.prisma.io/) — source de vérité :
[`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).

Toutes les valeurs métier (délais, montants, pourcentages, seuils) sont **exclues du
schéma en dur** et vivent dans la table `SystemParameter` (§7.8 du cahier des
charges), modifiable depuis le back-office admin sans redéploiement.

## Vue d'ensemble par domaine

### Identité & comptes
| Table | Rôle |
|---|---|
| `User` | Compte unique pouvant être acheteur et/ou vendeur (§4). `isAdmin` pour le back-office, `accountStatus` pour la suspension/le bannissement globaux. |
| `RefreshToken` | Rotation des tokens JWT de rafraîchissement. |
| `VendorProfile` | Profil vendeur 1-1 : point relais préféré, moyen/numéro de reversement Wave/OM, note moyenne, suspension/bannissement liés aux sanctions (§7.7). |
| `Address` | Adresses acheteur enregistrées, rattachées à une `DeliveryZone`. |
| `PointRelaisAgent` | Rattache un compte `User` à un point relais qu'il gère (confirmation des dépôts/retraits). |

### Consentement (§4.1, §5.1)
| Table | Rôle |
|---|---|
| `CguCgvVersion` | Textes CGU / CGV vendeur / CGV acheteur, versionnés et éditables sans déploiement. |
| `UserAgreementAcceptance` | Trace horodatée de chaque acceptation (obligatoire, non pré-cochée). |

### Catalogue (§5.2, §5.3, §6)
| Table | Rôle |
|---|---|
| `Category` | Arbre catégorie/sous-catégorie (`parentId`), avec `requiresSize`/`requiresBrand` configurables. |
| `Grade` | Liste fermée mais éditable des 5 grades d'état (§6). |
| `Article` | Annonce vendeur : statut (`BROUILLON` → `EN_ATTENTE_MODERATION` → `EN_LIGNE` → `RESERVE`/`VENDU`/`RETIRE`/`REFUSE`), prix, catégorie, grade. Le gain vendeur (90 %) et la commission (10 %) sont calculés à l'affichage à partir de `SystemParameter`, pas stockés sur l'article. |
| `ArticlePhoto` | Photos liées à un article. |
| `Favorite` | Liste de souhaits acheteur. |
| `Report` | Signalement d'un article ou d'un vendeur par un utilisateur (modération a posteriori). |

### Zones & points relais (§5.5, §5.6)
| Table | Rôle |
|---|---|
| `DeliveryZone` | Zone de livraison à domicile, prix géré par l'admin (le plancher 500 FCFA est une règle applicative lue depuis `SystemParameter`, pas une contrainte de colonne). |
| `PointRelais` | Point relais de dépôt/retrait, CRUD admin complet. |

### Panier & commande (§5.4, §7.3)
| Table | Rôle |
|---|---|
| `Cart` / `CartItem` | Panier multi-vendeur d'un acheteur. |
| `Order` | Commande acheteur globale : mode de réception, zone ou point relais, frais de livraison, montant total. |
| `SubOrder` | Une par vendeur au sein d'une commande : point relais de dépôt choisi par le vendeur, statut, délais de dépôt/validation. C'est la maille sur laquelle portent le règlement et les litiges. |
| `SubOrderItem` | Article vendu au sein d'une sous-commande : prix, commission et gain net **figés** au moment de la vente (indépendants d'un changement ultérieur du taux de commission). |
| `OrderStatusHistory` | Traçabilité de chaque changement de statut (commande ou sous-commande), avec acteur. |

Le cycle de statuts (`SubOrderStatus`) suit le §5.7 : `EN_ATTENTE_DEPOT` →
`DEPOSE_AU_POINT_RELAIS` → `EN_COURS_CONSOLIDATION` → `EN_COURS_LIVRAISON` →
`LIVRE_ATTENTE_VALIDATION` → `CONFORME_VALIDE` ou `LITIGE_SIGNALE` (ou
`RETIRE_EN_POINT_RELAIS`, `LIVRAISON_REFUSEE`, `ANNULEE`).

### Comptabilité & règlement (§7.1, §7.2, §5.8)
| Table | Rôle |
|---|---|
| `Transaction` | Ledger générique multi-moyens (cash, Wave, Orange Money) : cash collecté, commission, règlement vendeur, remboursement, frais de livraison. Pensé dès le MVP pour brancher de nouveaux moyens de paiement sans migration de schéma. |
| `VendorSettlement` | Montant dû à un vendeur pour un `SubOrderItem`, fenêtre planifiée (4h–24h, paramétrable), confirmation manuelle du virement Wave/OM par l'admin en V1 (`payoutMethod`, `payoutNumber`, `confirmedByUserId`). |

### Litiges (§7.6, §7.7)
| Table | Rôle |
|---|---|
| `Dispute` | Signalement acheteur sur un `SubOrderItem` : statut (`SIGNALE` → `EN_EXAMEN` → `REJETE` / `FONDE_ATTENTE_RECUPERATION` → `ARTICLE_RECUPERE` → `REMBOURSE`), deadlines de récupération (24h) et de remboursement (24h), moyen/numéro de remboursement choisis par l'acheteur. |
| `DisputePhoto` | Photos jointes au signalement. |

### Réputation & sanctions (§5.10, §7.7)
| Table | Rôle |
|---|---|
| `Review` | Note + commentaire acheteur sur une sous-commande livrée et validée. |
| `VendorIncident` | Incident vendeur (non-dépôt, non-récupération litige), horodaté pour le calcul de la fenêtre glissante de sanction. |
| `VendorSanction` | Sanction appliquée (avertissement/suspension/bannissement), avec le numéro d'incident déclencheur et, pour le bannissement, l'admin ayant validé la revue manuelle. |

### Paramétrage, notifications, audit (§7.8, §5.12, §8.3)
| Table | Rôle |
|---|---|
| `SystemParameter` | Table clé/valeur typée couvrant l'intégralité de la liste du §7.8 (commission, délais, seuils de sanction, prix plancher, activation de la modération...). Lue par le backend à l'exécution, éditable uniquement via le back-office. |
| `Notification` | File de notifications SMS/email (fournisseur pluggable, voir `apps/api/src/config`). |
| `AuditLog` | Journal des actions sensibles (paiement confirmé, dépôt confirmé, modération, changement de paramètre système). |

## Conventions

- Identifiants : `cuid()`.
- Montants (`price`, `amount`, `deliveryFee`...) : entiers en FCFA (devise sans
  subdivision usuelle), jamais de flottant pour l'argent.
- Toute valeur métier modifiable par l'admin est lue depuis `SystemParameter` via
  les clés définies dans `packages/shared/src/system-parameter-keys.ts` — jamais
  une constante codée en dur dans le code applicatif.
- Les migrations sont versionnées dans `apps/api/prisma/migrations/` et appliquées
  via `pnpm db:migrate` (dev) ou `prisma migrate deploy` (production).
