# Cahier des charges — KatiKati

Plateforme e-commerce de vente de vêtements, chaussures et accessoires de seconde main (friperie) au Sénégal, mettant en relation vendeurs particuliers et acheteurs.

Version : MVP Web (V1) — évolution prévue vers application mobile (V2) et intégration Wave/Orange Money (V2/V3).

---

## 1. Présentation du projet

**Nom :** KatiKati

**Pitch :** Une marketplace type Jumia/Vinted, pensée simple d'usage (type Shein), qui permet à n'importe qui au Sénégal de vendre ses vêtements, chaussures et accessoires (bijoux, chapeaux, sacs, ceintures…) de seconde main sans démarche compliquée, et à n'importe qui d'acheter en toute confiance.

**Marché cible :** Sénégal, usage principalement mobile.

**Modèle économique :** KatiKati prélève une commission de 10 % sur le prix de vente fixé par le vendeur, sur chaque article vendu.

**Contrainte de départ importante :** KatiKati n'a pas encore son RCCM et son NINEA, donc pas de flotte de livraison propre pour le ramassage à domicile chez le vendeur au lancement. Le dépôt de l'article se fait par le vendeur lui-même dans un point relais KatiKati (voir §5.5). La livraison chez l'acheteur reste assurée par KatiKati.

---

## 2. Acteurs et rôles

| Rôle | Description |
|---|---|
| **Visiteur** | Consulte le catalogue sans compte (lecture seule, pas d'achat) |
| **Acheteur** | Compte vérifié, parcourt, filtre, achète, paie à la livraison |
| **Vendeur** | Compte vérifié, publie des articles, dépose en point relais, reçoit ses gains |
| **Livreur / Agent point relais** | Réceptionne les articles déposés par les vendeurs, gère la livraison finale à l'acheteur et l'encaissement |
| **Administrateur KatiKati** | Back-office : modération, gestion des commandes/litiges, gestion des points relais, suivi des commissions |

Un même utilisateur peut être à la fois acheteur et vendeur avec un seul compte.

---

## 3. Périmètre du MVP (V1 — Web)

**Inclus dans le MVP :**
- Inscription/connexion par numéro de téléphone, email, ou compte Google, avec vérification obligatoire (OTP SMS ou lien/code email) à la création du compte
- Publication d'articles par les vendeurs avec grade d'état standardisé obligatoire
- Catalogue unique multi-vendeurs, recherche et filtres
- Panier, commande, paiement à la livraison (cash uniquement)
- Dépôt de l'article par le vendeur dans un point relais KatiKati le jour de la commande (obligatoire)
- Livraison par un livreur KatiKati jusqu'à l'acheteur
- Calcul et affichage automatique de la commission (10 %) et du gain net vendeur dès la publication
- Acceptation obligatoire et tracée des CGU/CGV (une version vendeur, une version acheteur)
- Tableaux de bord vendeur et acheteur
- Back-office administrateur

**Explicitement hors MVP (prévu plus tard) :**
- Paiement in-app Wave / Orange Money (V2)
- Ramassage à domicile chez le vendeur par une flotte KatiKati (nécessite RCCM/NINEA)
- Application mobile native iOS/Android (V2 — mais l'architecture du MVP doit être pensée API-first pour la rendre possible sans réécriture, voir §8)
- Messagerie interne acheteur-vendeur
- Paiement échelonné, enchères, ou offres négociées

---

## 4. Parcours utilisateurs

### 4.1 Parcours vendeur
1. Inscription (téléphone, email ou Google) → vérification obligatoire du numéro ou de l'email
2. Acceptation des CGV vendeur (case à cocher, non pré-cochée, obligatoire pour continuer)
3. Complétion du profil vendeur (nom, ville, point relais préféré/le plus proche, **moyen de reversement Wave ou Orange Money et numéro associé** — modifiable à tout moment)
4. Publication d'un article :
   - Photos (plusieurs, obligatoire au moins 1, recommandé 3 à 5)
   - Titre, description
   - Catégorie et sous-catégorie
   - Taille (selon type d'article)
   - Marque (optionnel)
   - **Grade d'état** (obligatoire, liste fermée — voir §6)
   - Prix de vente fixé par le vendeur
   - Affichage instantané et automatique : gain net vendeur (90 %) et commission KatiKati (10 %)
5. Publication en ligne, visible immédiatement dans le catalogue (ou après modération si activée, voir §5.8)
6. Notification à la vente : le vendeur choisit le point relais où déposer (parmi les 3 disponibles) et reçoit le délai de dépôt (ex. : à déposer le jour même avant Xh)
7. Dépôt de l'article au point relais choisi, remise contre code/référence de commande
8. Suivi du statut de la commande jusqu'à livraison et encaissement
9. Réception du paiement (gain net) entre 4h et 24h maximum après validation de la conformité de l'article par l'acheteur (explicite ou tacite si le délai de signalement de 2h expire — voir §7.2 et §7.6)
10. Tableau de bord : articles en ligne, vendus, en attente de dépôt, revenus cumulés, historique des paiements reçus

### 4.2 Parcours acheteur
1. Inscription (téléphone, email ou Google) → vérification obligatoire
2. Acceptation des CGV acheteur
3. Navigation dans le catalogue global (tous vendeurs confondus)
4. Recherche / filtres : catégorie, sous-catégorie, taille, prix, marque, grade d'état, mots-clés, date de publication (plus récent en premier par défaut)
5. Fiche produit : photos, description, prix, grade d'état, catégorie, vendeur (nom/pseudo, note)
6. Ajout au panier (un panier peut contenir des articles de plusieurs vendeurs différents, voir règle de gestion §7.3)
7. Validation du panier → choix du mode de réception : **livraison à domicile** (sélection de la zone dans un menu déroulant, frais affichés) ou **retrait en point relais** (choix parmi les 3 points relais, gratuit)
8. Choix du mode de paiement : paiement à la livraison ou au retrait (seul mode disponible en V1)
9. Confirmation de commande → la ou les sous-commandes sont transmises aux vendeurs concernés, chacun choisissant son point relais de dépôt
10. Suivi de commande (statuts, voir §5.7)
11. Réception de la commande (livraison à domicile par un livreur KatiKati, ou retrait en point relais), vérification de l'article, paiement cash
12. **Délai de 2h après réception** pour signaler un défaut ou demander un retour (voir §7.6) ; passé ce délai sans signalement, l'article est considéré conforme (validation tacite) et déclenche le règlement du vendeur
13. Confirmation de réception (explicite ou tacite) → possibilité de laisser un avis/note sur le vendeur
14. Tableau de bord acheteur : historique de commandes, favoris, suivi en cours

### 4.3 Parcours administrateur (back-office)
- Gestion des comptes (suspension, vérification manuelle en cas de doute)
- Modération des articles publiés (contenu interdit, contrefaçon signalée, photos non conformes)
- Gestion des catégories et sous-catégories
- Gestion des zones de livraison (création, modification, suppression, prix — plancher 500 FCFA) et des points relais (création, modification, suppression, adresse, horaires, statut)
- Suivi des commandes et gestion des litiges (article non conforme, refus à la livraison, non-dépôt vendeur)
- Suivi financier : commissions perçues, montants dus aux vendeurs, cycle de règlement
- Statistiques : ventes, top catégories, top vendeurs, taux de refus à la livraison

---

## 5. Fonctionnalités détaillées

### 5.1 Authentification
- Inscription par numéro de téléphone (format sénégalais +221), email, ou OAuth Google
- Vérification obligatoire à la création de compte : OTP par SMS pour le téléphone, lien ou code de confirmation pour l'email
- Connexion par téléphone/mot de passe, email/mot de passe, ou Google
- Récupération de mot de passe (SMS ou email)
- Un seul compte peut avoir à la fois le profil acheteur et vendeur (pas de duplication de compte)
- Acceptation des CGU générales à l'inscription + CGV spécifiques déclenchées à la première action (publier = CGV vente, acheter = CGV achat), avec horodatage et version enregistrés en base

### 5.2 Publication d'article (vendeur)
- Formulaire multi-étapes ou formulaire unique avec upload de photos (compression/redimensionnement automatique côté serveur)
- Champs obligatoires : catégorie, sous-catégorie, titre, au moins 1 photo, grade d'état, prix
- Champs optionnels : marque, taille (obligatoire si la sous-catégorie l'exige, ex. vêtements/chaussures), description libre
- Calcul en temps réel (JavaScript côté formulaire + validation serveur) : `gain_vendeur = prix * 0.9`, `commission_katikati = prix * 0.1`, affichés clairement avant publication
- Statut de l'article : brouillon, en attente de modération, en ligne, vendu, retiré, refusé (modération)
- Le vendeur peut modifier ou retirer un article tant qu'il n'est pas vendu

### 5.3 Catalogue, recherche et filtres
- Liste de tous les articles "en ligne" de tous les vendeurs, format grille (type Shein)
- Filtres combinables : catégorie, sous-catégorie, taille, tranche de prix, marque, grade d'état
- Recherche par mots-clés (titre, description, marque)
- Tri : plus récent, prix croissant/décroissant
- Pagination ou scroll infini

### 5.4 Panier et commande
- Ajout au panier depuis la fiche produit
- Un panier peut contenir des articles de vendeurs différents — **le multi-vendeur est supporté dès le MVP** (voir §7.3)
- Au moment de la validation, le panier est **scindé automatiquement en une sous-commande par vendeur** : chaque vendeur dépose son (ou ses) article(s) dans **le point relais de son choix parmi les 3 disponibles** (§5.5). KatiKati se charge en interne de **rassembler tous les articles d'une même commande acheteur dans un seul point relais** avant la livraison finale, afin que l'acheteur ne reçoive qu'une seule livraison
- Un article ne peut être acheté que par un seul acheteur : dès l'ajout à un panier validé/payé en attente, l'article passe en statut "réservé" puis "vendu" pour éviter les doubles ventes
- Au checkout, l'acheteur choisit un mode de réception :
  - **Livraison à domicile** : sélection de sa zone dans un menu déroulant (§5.6), frais affichés avant validation
  - **Retrait en point relais** : sélection d'un des 3 points relais, **gratuit** (pas de frais de livraison)
- Adresse de livraison (si livraison à domicile) : saisie manuelle ou sélection sur carte (a minima ville + quartier + repère), en cohérence avec la zone choisie

### 5.5 Points relais (dépôt vendeur / retrait acheteur)
- **Points relais actifs au lancement (3) :**

| Point relais | Zone |
|---|---|
| HLM Grand Yoff | Dakar |
| Niarry Tally | Dakar |
| Dieuppeul | Dakar |

- Le vendeur choisit librement, à chaque dépôt, le point relais le plus pratique pour lui parmi les points relais actifs (pas d'assignation automatique) — indispensable pour supporter le panier multi-vendeurs (§5.4)
- KatiKati consolide en interne les articles d'une même commande dans un seul point relais avant l'envoi vers l'acheteur, ou les remet directement si l'acheteur a choisi le retrait en point relais
- Le vendeur reçoit une notification avec le délai de dépôt (ex. : à déposer le jour même avant Xh) et un code/référence à présenter
- L'agent du point relais confirme la réception de l'article dans le back-office (scan de code ou saisie manuelle)
- Si le vendeur ne dépose pas l'article dans le délai imparti : la commande est annulée côté acheteur, notification aux deux parties, éventuelle pénalité de fiabilité sur le profil vendeur (compteur d'incidents)
- **Gestion admin (back-office)** : CRUD complet sur les points relais — ajouter, modifier (nom, adresse, ville, horaires, statut actif/inactif) ou supprimer un point relais. La liste des 3 points relais ci-dessus est la donnée de lancement, pas une contrainte figée dans le code

### 5.6 Zones de livraison et tarification
- Le prix de la livraison à domicile dépend de la **zone géographique** choisie par l'acheteur dans un menu déroulant au checkout
- **Règle globale : prix plancher de 500 FCFA** — aucune zone ne peut être tarifée en dessous de ce montant, y compris lors de modifications ultérieures par l'admin
- **Retrait en point relais = toujours gratuit**, quelle que soit la zone de l'acheteur
- Proposition de découpage des zones pour Dakar et ses environs (nom, communes/quartiers couverts, prix par défaut) — à valider et affiner, les prix restant modifiables par l'admin :

| Zone | Quartiers / communes couverts (indicatif) | Prix de départ |
|---|---|---|
| Dakar Centre | Grand Yoff, HLM, Niarry Tally, Dieuppeul, Sicap, Liberté, Grand Dakar, Fann, Point E, Médina, Plateau, Fass, Mermoz, Sacré-Cœur, Colobane | 1000 FCFA (plancher) |
| Dakar Ouest / Nord | Ouakam, Ngor, Yoff, Almadies, Parcelles Assainies, Cambérène, Hann-Bel Air | 2 000 FCFA |
| Banlieue proche | Guédiawaye, Pikine, Keur Massar, Malika | 3 000 FCFA |
| Banlieue élargie | Rufisque, Bargny, Sébikotane | 4 000 FCFA |
| Diamniadio et environs | Diamniadio | 5 500 FCFA |
| Thiès | Thiès ville et environs proches | 5 500 FCFA |
| Mbour / Petite Côte | Mbour et environs | 5 500 FCFA |

Ces montants sont des **valeurs de démarrage**, à charger comme données initiales — l'admin peut les modifier à tout moment depuis le back-office (§7.8).

- **Gestion admin (back-office)** : CRUD complet sur les zones de livraison — ajouter, modifier (nom, liste de quartiers/communes couverts, prix) ou supprimer une zone, à tout moment, sans intervention technique
- Une commande ne peut être validée que si la zone choisie par l'acheteur est active et a un prix défini par l'admin

### 5.7 Statuts de commande
Suggestion de cycle de statuts à implémenter :
`en attente de dépôt vendeur` → `déposé au point relais` → `en cours de consolidation` (si multi-vendeur) → `en cours de livraison` → `livré, en attente de validation client (2h)` → `conforme / validé` (déclenche le règlement vendeur, §7.2) ou `litige signalé` (voir §7.6) — (ou `retiré en point relais`, `livraison refusée`, `annulée`)

Chaque changement de statut déclenche une notification à l'acheteur et au vendeur concernés. Le statut `livré, en attente de validation client` doit basculer automatiquement en `conforme / validé` si le délai de 2h expire sans signalement (job planifié côté serveur).

### 5.8 Paiement (V1 : cash à la livraison ou au retrait)
- Aucune intégration de paiement en ligne au lancement
- Le livreur (ou l'agent du point relais en cas de retrait) encaisse le montant total (prix article + frais de livraison le cas échéant) au moment de la remise
- L'encaissement est confirmé dans l'interface (mobile ou back-office simplifié) → déclenche le passage en statut "livré et payé" et la mise à jour du solde du vendeur
- Prévoir dès le MVP les champs et l'architecture nécessaires pour brancher Wave et Orange Money en V2 (table des transactions déjà pensée pour plusieurs moyens de paiement, pas uniquement cash)
- **Exception dès le MVP :** les **remboursements clients en cas de litige fondé** (§7.7) se font via **Wave ou Orange Money**, au choix de l'acheteur — ce flux sortant doit donc être intégré dès la V1, même si le paiement entrant (achat) reste en cash. Prévoir la saisie du numéro Wave/OM de l'acheteur au moment de la demande de remboursement

### 5.9 Modération
- **Confirmé : modération a priori.** Chaque nouvel article publié par un vendeur passe obligatoirement par une file de modération et doit être validé par l'équipe KatiKati avant d'être visible dans le catalogue public
- Statut supplémentaire de l'article : `en attente de modération` (entre "brouillon" et "en ligne", voir §5.2)
- Signalement d'un article ou d'un vendeur déjà en ligne par les utilisateurs (modération a posteriori complémentaire, sur signalement)

### 5.10 Avis et réputation
- L'acheteur peut noter le vendeur (étoiles + commentaire court) après réception confirmée
- Note moyenne affichée sur le profil vendeur et sur ses fiches produits
- Compteur d'incidents (non-dépôt, article non conforme) visible côté admin, pouvant mener à suspension

### 5.11 Tableaux de bord
- **Vendeur :** articles en ligne / vendus / en attente de dépôt, revenus cumulés, historique des paiements, note moyenne
- **Acheteur :** historique de commandes avec statuts, favoris/liste de souhaits, adresses enregistrées
- **Admin :** vue d'ensemble commandes, commissions perçues, montants à reverser aux vendeurs, gestion des zones de livraison et de leurs prix, gestion des points relais, gestion des catégories, modération

### 5.12 Notifications
- V1 : email + SMS pour les événements clés (compte vérifié, article vendu, dépôt à faire, commande livrée)
- Architecture pensée pour ajouter le push notification en V2 (app mobile)

---

## 6. Grades d'état standardisés (obligatoire à la publication)

Nomenclature proposée (adaptable, mais doit être une liste fermée en base de données, pas un champ libre) :

1. **Neuf avec étiquette** — jamais porté, étiquette encore présente
2. **Comme neuf** — porté très peu, aucune trace d'usure visible
3. **Très bon état** — porté, entretenu, défauts mineurs quasi invisibles
4. **Bon état** — signes d'usure normaux et visibles, pleinement fonctionnel
5. **Satisfaisant / usé** — usure marquée mais article correct et utilisable, défauts à préciser obligatoirement dans la description

Le grade choisi doit apparaître de façon visible sur la fiche produit et être filtrable dans le catalogue.

---

## 7. Règles de gestion

### 7.1 Commission
- Commission fixe de 10 % du prix de vente, sur chaque article vendu, quel que soit la catégorie
- Le prix affiché à l'acheteur est le prix fixé par le vendeur (la commission n'est pas ajoutée par-dessus, elle est prélevée sur ce montant)
- Exemple : article à 10 000 FCFA → vendeur perçoit 9 000 FCFA, KatiKati perçoit 1 000 FCFA

### 7.2 Cycle de règlement des vendeurs
**Confirmé : règlement du vendeur entre 4h et 24h maximum après validation de la conformité de l'article par l'acheteur** (validation explicite dans l'app, ou validation tacite si le délai de signalement de 2h expire sans réclamation — voir §7.6). Ce délai (4h à 24h) déclenche une file/tâche planifiée côté backend qui doit garantir le versement dans la fenêtre annoncée.

**Moyen de reversement : Wave ou Orange Money, au choix du vendeur**, renseigné dans son profil (numéro associé au moyen choisi). Le vendeur doit pouvoir modifier ce choix à tout moment depuis son tableau de bord. Traçabilité comptable de chaque mouvement à conserver (commande → cash collecté → commission retenue → validation client → montant dû au vendeur → moyen et numéro utilisés → date/heure de reversement effectif).

### 7.3 Panier multi-vendeurs
**Confirmé : le multi-vendeur est autorisé dès le MVP.** Un panier peut contenir des articles de plusieurs vendeurs. Chaque vendeur dépose son article dans le point relais de son choix parmi les 3 disponibles (§5.5). KatiKati consolide ensuite tous les articles d'une même commande dans un seul point relais avant la livraison (ou avant mise à disposition si l'acheteur a choisi le retrait). L'acheteur ne paie qu'une seule fois les frais de livraison pour l'ensemble de sa commande, quel que soit le nombre de vendeurs.

### 7.4 Frais de livraison
**Confirmé : tarification par zone géographique**, gérée par l'admin (voir §5.6). Prix plancher système : 500 FCFA. Le retrait en point relais est toujours gratuit. Les prix sont affichés à l'acheteur avant validation de la commande, en fonction du mode de réception et de la zone choisis.

### 7.5 Gestion des refus à la livraison
Si l'acheteur refuse l'article au moment de la remise (avant paiement) : le colis retourne au point relais, le vendeur est notifié, l'article repasse "en ligne" ou "à récupérer" selon décision vendeur, aucun paiement n'est dû. Prévoir un compteur de refus par acheteur pour détecter les abus.

### 7.6 Délai de signalement / retour après réception
Une fois le colis remis et payé, l'acheteur dispose de **2h maximum après réception** pour signaler un défaut ou demander un retour de l'article via l'app. Passé ce délai sans signalement, l'article est considéré conforme (validation tacite), ce qui déclenche le compte à rebours de règlement du vendeur (§7.2). En cas de signalement dans les 2h, la commande passe en statut `litige signalé` et le règlement du vendeur est suspendu jusqu'à résolution (voir §7.7).

### 7.7 Résolution des litiges (règles précises)

**Étape 1 — Signalement**
L'acheteur signale le défaut/problème dans l'app dans les 2h après réception (§7.6), avec description obligatoire et photos à l'appui. La commande passe en statut `litige signalé`, le règlement du vendeur pour cette commande est gelé.

**Étape 2 — Examen par KatiKati**
L'équipe KatiKati (back-office admin) examine le dossier (photos du vendeur à la publication vs photos/description du signalement acheteur) et rend une décision :
- **Plainte non fondée** : rejet motivé, notification à l'acheteur, la commande repasse en statut `conforme / validé`, le règlement du vendeur reprend normalement selon le cycle habituel (§7.2).
- **Plainte fondée, retour de l'article nécessaire** : voir étape 3.

**Étape 3 — Retour de l'article (plainte fondée)**
- Le vendeur dispose d'un **délai maximum de 24h** pour récupérer l'article (au point relais où il a été retourné, ou selon procédure définie).
- Le vendeur confirme dans l'app/back-office la récupération effective de l'article.
- **KatiKati rembourse l'acheteur sous 24h maximum à partir de cette confirmation de retour.**
- **Moyen de remboursement : Wave ou Orange Money, au choix de l'acheteur** au moment de la demande de remboursement (l'acheteur sélectionne son moyen préféré et le numéro associé).
- Cette commande n'ouvre droit à aucun règlement pour le vendeur : la commission KatiKati correspondante est également annulée.
- **Vendeur qui ne récupère pas l'article dans les 24h :** l'incident est enregistré sur le compteur de fiabilité du vendeur (même compteur que les incidents de non-dépôt, §5.5/§5.10) et il **ne perçoit aucun gain pour cet article**. Politique de sanction progressive :
  - **1er incident** : avertissement automatique (notification), perte des gains de l'article concerné, aucune suspension
  - **2ᵉ incident** (sur une fenêtre glissante de 12 mois) : suspension temporaire du compte pendant 30 jours (le vendeur ne peut plus publier ni vendre pendant cette période)
  - **3ᵉ incident** : bannissement définitif de la plateforme, après revue manuelle du dossier par l'admin avant application
- Pour éviter que le dossier de remboursement reste bloqué indéfiniment faute de confirmation vendeur, **le décompte des 24h de remboursement acheteur démarre à la fin du délai de récupération de 24h** si le vendeur n'a rien confirmé à ce moment-là (plutôt que d'attendre une confirmation qui ne viendra jamais).

**Statuts de litige à prévoir dans le back-office :** `litige signalé` → `en examen` → `rejeté (non fondé)` / `fondé — en attente de récupération vendeur` → `article récupéré` → `remboursé`.

### 7.8 Paramètres configurables par l'admin (obligatoire — rien de codé en dur)

Principe directeur pour Claude Code : **aucun délai, montant ou pourcentage métier ne doit être codé en dur dans le code source.** Toutes les valeurs ci-dessous doivent être stockées en base de données (table de paramètres système) et modifiables depuis le back-office admin, sans intervention d'un développeur ni redéploiement :

- Taux de commission KatiKati et part vendeur (actuellement 10 % / 90 %)
- Délai de dépôt vendeur après commande (actuellement : jour même, avant Xh)
- Délai de signalement/retour client après réception (actuellement 2h)
- Délai de récupération de l'article par le vendeur en cas de litige fondé (actuellement 24h)
- Délai de remboursement client après confirmation de retour (actuellement 24h)
- Fenêtre de règlement vendeur après validation de conformité (actuellement 4h à 24h — un minimum et un maximum paramétrables)
- Seuils de la politique de sanction vendeur (actuellement : 2ᵉ incident = 30 jours de suspension, 3ᵉ incident = bannissement — nombre d'incidents et durées modifiables)
- Prix plancher système des frais de livraison (actuellement 500 FCFA)
- Zones de livraison et leurs prix respectifs (§5.6)
- Liste des points relais (§5.5)
- Liste et libellés des grades d'état (§6) — actuellement 5 niveaux fixes dans le cahier des charges, mais doit être une liste éditable (ajout/modification/suppression) en base, pas figée dans le code
- Liste des catégories et sous-catégories, avec leurs attributs (taille obligatoire ou non, etc.)
- Activation/désactivation de la modération a priori
- Textes des CGU/CGV (versionnés, éditables sans déploiement)
- Moyens de paiement/remboursement disponibles (Wave, Orange Money, cash — activables/désactivables individuellement, avec possibilité d'ajouter un nouveau moyen plus tard sans réécrire le code)

Cette exigence doit guider l'architecture technique dès le départ (§8.1) : une table `parametres_systeme` (clé/valeur typée) ou équivalent, lue par le backend à l'exécution, avec une interface d'administration dédiée pour les modifier.

---

## 8. Exigences techniques et non-fonctionnelles

### 8.1 Architecture
- **API-first obligatoire** : toute la logique métier doit passer par une API backend (REST ou GraphQL) consommée par le frontend web, afin de pouvoir brancher une application mobile native en V2 sans réécrire le backend
- Séparation claire frontend / backend / base de données
- Architecture pensée pour ajouter facilement : nouveaux moyens de paiement (Wave, Orange Money), nouveaux rôles (livreur avec appli dédiée), notifications push
- **Table/service de paramètres système** (clé/valeur typée) pour tous les délais, montants et pourcentages métier, lue par le backend et modifiable uniquement via le back-office admin — voir la liste complète en §7.8. Aucune de ces valeurs ne doit être une constante codée en dur dans le code source

### 8.2 Sécurité
- HTTPS obligatoire partout
- Mots de passe hashés (bcrypt/argon2), jamais stockés en clair
- Protection contre les injections (requêtes préparées/ORM), XSS, CSRF
- Limitation du débit (rate limiting) sur les endpoints sensibles (connexion, OTP, création de compte) contre le brute force et le spam
- Upload de photos sécurisé (vérification du type de fichier, taille max, scan si possible)
- Gestion des rôles et permissions stricte (un vendeur ne peut pas accéder aux données d'un autre vendeur, un acheteur ne voit pas les infos personnelles d'un autre acheteur)
- Conformité avec la réglementation sénégalaise sur la protection des données personnelles (loi n°2008-12 / CDP), notamment sur le consentement (CGU/CGV tracées) et la conservation des données

### 8.3 Autres exigences
- Interface entièrement en français, montants en FCFA
- Site responsive, optimisé mobile en priorité (le trafic sera majoritairement mobile)
- Temps de chargement rapide sur connexions mobiles moyennes (optimisation images notamment)
- Logs et traçabilité des actions sensibles (paiement confirmé, dépôt confirmé, modération)

### 8.4 Expérience utilisateur (UX) et design — exigence prioritaire
Le site doit offrir une **excellente expérience utilisateur**, au niveau des standards des meilleures apps e-commerce mobiles (référence donnée : Shein pour la simplicité). Points obligatoires :
- **Simplicité avant tout** : parcours d'achat en un minimum d'étapes, formulaire de publication d'article court et guidé (objectif : un vendeur novice doit pouvoir publier un article en moins de 2 minutes)
- **Respect des bonnes pratiques UX/UI standards** : hiérarchie visuelle claire, feedback immédiat sur chaque action (chargement, succès, erreur), messages d'erreur explicites et compréhensibles (pas de jargon technique), champs de formulaire validés en temps réel
- **Charte graphique cohérente** : palette de couleurs, typographie et composants (boutons, cartes produit, badges de grade d'état…) réutilisés de façon cohérente sur tout le site
- **Accessibilité de base** : contrastes suffisants, taille de police lisible, zones cliquables/tactiles assez grandes, navigation utilisable au clavier pour le back-office
- **Navigation mobile fluide** : menu simple, retour en arrière naturel, panier et recherche accessibles en permanence, filtres faciles à ouvrir/fermer sur petit écran
- **Confiance perçue** : mise en avant claire du grade d'état, des photos, de la note du vendeur et des informations de livraison/point relais sur chaque fiche produit, pour rassurer sur un marché de seconde main
- Recommandation : prévoir une phase de test utilisateur (même informelle, avec quelques vendeurs/acheteurs réels) avant la mise en production, pour valider que l'app est utilisable par un public non technophile

---

## 9. Suggestion de stack technique

*(Base de discussion pour Claude Code — à ajuster selon ses recommandations et vos contraintes d'hébergement.)*

- **Frontend web :** React ou Next.js (facilite le SEO du catalogue public et la réutilisation de composants/logique pour une future PWA)
- **Backend :** Node.js (Express ou NestJS) exposant une API REST
- **Base de données :** PostgreSQL
- **Stockage des photos :** service de stockage objet (type S3-compatible)
- **Authentification :** JWT pour les sessions API + OAuth Google
- **SMS OTP :** fournisseur avec bonne couverture Sénégal (ex. Twilio ou un agrégateur local)
- **Hébergement :** à définir selon budget (cloud international ou hébergeur local)

---

## 10. Roadmap / Phasage

| Phase | Contenu |
|---|---|
| **V1 — MVP Web** | Tout ce qui précède : inscription vérifiée, publication avec grade d'état obligatoire, catalogue/filtres, panier, paiement cash à la livraison, dépôt vendeur en point relais, back-office admin, architecture API-first |
| **V2** | Intégration paiement Wave et Orange Money (achat en ligne, et éventuellement reversement vendeur) |
| **V3** | Application mobile native (iOS/Android) consommant l'API existante |
| **V4** | Ramassage à domicile chez le vendeur par une flotte KatiKati, une fois RCCM et NINEA obtenus (remplace ou complète le point relais) |

---

## 11. Livrables attendus

- Application web fonctionnelle (frontend + backend + base de données)
- API documentée (endpoints, authentification, modèles de données) pour préparer la V2 mobile
- Back-office administrateur fonctionnel
- Schéma de base de données
- Environnement de démonstration/staging avant mise en production

---

## 12. Points restant à trancher avant développement

Aucun point bloquant restant : toutes les règles de gestion (commission, délais, litiges, sanctions, zones et prix de livraison) sont tranchées dans ce document. Les valeurs chiffrées (prix des zones, seuils de sanction, délais) sont des **valeurs de démarrage** — grâce au §7.8, l'équipe KatiKati pourra toutes les ajuster depuis le back-office admin après le lancement, sans repasser par le développement. Ce document est prêt à être transmis à Claude Code.
