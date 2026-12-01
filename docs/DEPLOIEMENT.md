# Déploiement en production — VPS Hostinger partagé

- **Serveur** : VPS Hostinger sous Ubuntu, partagé entre `kenny` et `steve`.
- **Code** : `/home/kenny/katikati`.
- **Adresse** : **https://katikati.cabinet-aclog.com**. Un seul sous-domaine
  sert à la fois le site, l'API et les photos.

```
Internet ──443──► Caddy COMMUN du VPS (HTTPS automatique, un fichier par site)
                   └─ katikati.cabinet-aclog.com   (/etc/caddy/sites/katikati.caddy)
                        ├─ /api/*, /socket.io/*  → 127.0.0.1:4100  API NestJS
                        ├─ /katikati-photos/*    → 127.0.0.1:9100  MinIO (lecture seule)
                        └─ le reste              → 127.0.0.1:3100  site Next.js
                   └─ sites de Steve            (/etc/caddy/sites/steve-*.caddy)

Conteneurs KatiKati : postgres, redis (réseau interne, jamais exposés),
                      minio, api, web (publiés uniquement sur 127.0.0.1)
```

Les commandes marquées **(root)** demandent `sudo`. Toutes les autres se
lancent en tant que `kenny`.

---

## 1. Vérifications avant de commencer

### 1.1 DNS
Dans la zone DNS de `cabinet-aclog.com` (cPanel o2switch → Zone Editor), il
faut un enregistrement **A** `katikati` → **IP du VPS Hostinger** (affichée
dans hPanel → VPS → Aperçu). Vérifie depuis ton PC :

```bash
nslookup katikati.cabinet-aclog.com
```

L'adresse renvoyée doit être **exactement** celle du VPS. Sinon, corrige le
DNS et attends la propagation : Let's Encrypt refusera le certificat tant que
ce n'est pas bon.

### 1.2 Pare-feu Hostinger
Dans hPanel → VPS → **Pare-feu** : si une règle existe, elle doit autoriser
les ports **22** (ou ton port SSH), **80** et **443** en entrée.

### 1.3 État actuel du serveur
Connecte-toi (`ssh kenny@IP_DU_VPS`), puis :

```bash
cat /etc/os-release | head -2
docker ps -a --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
sudo ss -ltnp '( sport = :80 or sport = :443 )'
free -h && df -h /
```

La 3ᵉ commande montre **qui occupe les ports 80/443**. Après l'étape 2, ce
doit être `caddy` (le Caddy commun) et rien d'autre.

---

## 2. Nettoyer la première tentative

La première tentative a laissé des conteneurs, dont un Caddy qui occupe les
ports 80/443. Elle a aussi pu laisser une base à moitié migrée.

```bash
cd /home/kenny/katikati
docker compose -f docker-compose.prod.yml down -v --remove-orphans
```

⚠️ `-v` **supprime les données** de la base, des photos et de Redis de
KatiKati. Ce n'est pas grave ici, puisqu'aucun vrai utilisateur ne s'est
encore inscrit. N'utilise plus jamais `-v` une fois le site en service.

Récupère ensuite la dernière version du code :

```bash
git status            # doit être propre ; sinon : git stash
git pull --ff-only
```

---

## 3. Préparer le serveur (root, relançable sans risque)

```bash
sudo bash /home/kenny/katikati/deploy/setup-server.sh
```

Le script :
- installe Docker, ajoute 2 Go de swap et active fail2ban ;
- installe le **Caddy commun** et crée `/etc/caddy/sites/` ;
- active le pare-feu `ufw` en autorisant automatiquement ton port SSH réel,
  ainsi que les ports 80 et 443.

S'il affiche « les ports 80/443 sont occupés », relance l'étape 2 puis
`sudo systemctl start caddy`.

> Si `kenny` vient d'être ajouté au groupe `docker`, déconnecte-toi puis
> reconnecte-toi pour que ce soit pris en compte.

---

## 4. Configurer l'environnement

```bash
cd /home/kenny/katikati
cp .env.production.example .env      # ou garde ton .env existant et compare
chmod 600 .env
nano .env
```

- Remplace chaque `__A_REMPLIR__`. Génère chaque secret avec
  `openssl rand -hex 32`, une valeur différente à chaque fois.
- Ces lignes doivent valoir **exactement** :
  ```
  WEB_APP_URL=https://katikati.cabinet-aclog.com
  NEXT_PUBLIC_API_URL=https://katikati.cabinet-aclog.com
  S3_PUBLIC_BASE_URL=https://katikati.cabinet-aclog.com/katikati-photos
  ```
  ⚠️ Si tu reprends ton ancien `.env`, corrige ces 3 lignes : elles
  pointaient vers `api.` et `media.`, qui n'existent plus. Supprime aussi
  `DOMAIN` et `ACME_EMAIL`, devenus inutiles.
- **SMS** : `SMS_PROVIDER=dexchange`, ta clé `DEXCHANGE_API_KEY` et
  `DEXCHANGE_SIGNATURE=DSMS SN`.
- **E-mail** : les identifiants SMTP d'une boîte de `cabinet-aclog.com`
  (cPanel o2switch → Comptes de messagerie → « Connect Devices » pour l'hôte
  et le port), puis `SMTP_FROM=KatiKati <adresse@cabinet-aclog.com>`.
- Si tu n'as pas encore la clé DEXCHANGE ou le SMTP, tu peux démarrer quand
  même : mets `SMS_PROVIDER=console`, `EMAIL_PROVIDER=console` et
  `ALLOW_CONSOLE_PROVIDERS=true`. Les codes s'affichent alors dans
  `docker compose -f docker-compose.prod.yml logs api`.

---

## 5. Brancher le site sur le Caddy commun (root)

```bash
cd /home/kenny/katikati
sudo cp deploy/katikati.caddy /etc/caddy/sites/katikati.caddy
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Caddy obtient alors le certificat HTTPS tout seul. Pour le vérifier :
`sudo journalctl -u caddy -n 30`. Les erreurs 502 sont normales tant que
l'étape 6 n'est pas faite.

---

## 6. Premier déploiement

```bash
cd /home/kenny/katikati
bash deploy/deploy.sh --first
```

Compte 10 à 20 min la première fois. Le script build l'API puis le site, l'un
après l'autre. Il démarre ensuite tout, attend que l'API ait appliqué les
migrations, puis charge les données de référence (catégories, zones, points
relais, paramètres, CGU). S'il s'arrête, il affiche les logs de l'API :
envoie-les-moi.

Vérifie ensuite :
- https://katikati.cabinet-aclog.com affiche le site avec le cadenas HTTPS ;
- https://katikati.cabinet-aclog.com/api/categories renvoie du JSON ;
- `docker compose -f docker-compose.prod.yml ps` : postgres, redis, minio, api
  et web sont `Up` (et `healthy` pour ceux qui ont un contrôle de santé).
  `minio-init` est `Exited (0)`, c'est normal.

### Créer le premier compte admin
Inscris-toi sur le site et vérifie ton e-mail, puis lance :

```bash
docker compose -f docker-compose.prod.yml exec postgres \
  psql -U katikati -d katikati -c "UPDATE \"User\" SET \"isAdmin\" = true WHERE email = 'ton@email.com';"
```

---

## 7. Mettre à jour le site

Sur ton PC : commit puis `git push`. Ensuite sur le VPS :

```bash
cd /home/kenny/katikati && bash deploy/deploy.sh
```

Si le script signale que la config Caddy a changé, il affiche aussi la
commande `sudo cp …` à lancer.

> Corrige le code sur ton PC plutôt que directement sur le serveur. Un
> fichier modifié sur le VPS bloque le `git pull` suivant.

Quand une mise à jour ajoute des **données de référence** (nouveaux textes
légaux, diapositives d'origine du carrousel…), relance aussi le seed. Il ne
remplace jamais ce que tu as modifié dans l'admin :

```bash
docker compose -f docker-compose.prod.yml --profile seed build seed
docker compose -f docker-compose.prod.yml --profile seed run --rm seed
```

---

## 8. Sauvegardes

Chaque soir à 2 h 30, le script sauvegarde la base et les photos dans
`~/backups` (3 jours conservés), puis en envoie une copie sur Google Drive si
c'est configuré (§ 8 bis).

```bash
mkdir -p ~/backups
crontab -e
# ajouter la ligne :
30 2 * * * bash /home/kenny/katikati/deploy/backup.sh >> /home/kenny/backups/backup.log 2>&1
```

Test immédiat : `bash deploy/backup.sh`. Le journal des sauvegardes de nuit
se lit avec `tail -20 ~/backups/backup.log`.

### 8 bis. Copie sur Google Drive (chiffrée)

La base contient des données personnelles (e-mails, téléphones, adresses). On
la **chiffre** avant l'envoi : sans le mot de passe de chiffrement, les
fichiers sur le Drive sont illisibles, même si le compte Google était piraté.

**1. Installer rclone sur le VPS (root)**
```bash
sudo -v && curl -fsSL https://rclone.org/install.sh | sudo bash
```

**2. Relier Google Drive.** Le VPS n'a pas de navigateur : l'autorisation
Google se fait depuis ton PC.
- Sur ton PC, télécharge rclone pour Windows (https://rclone.org/downloads/),
  dézippe-le et ouvre un terminal dans ce dossier.
- Sur le VPS, en tant que `kenny` : `rclone config`, puis réponds :
  - `n` (nouveau), nom : `gdrive`, type : `drive` (Google Drive) ;
  - `client_id` et `client_secret` : laisse vide (Entrée) ;
  - `scope` : choisis **`drive.file`** (rclone n'accède qu'aux fichiers qu'il
    crée lui-même, pas au reste de ton Drive) ;
  - `root_folder_id`, `service_account_file`, configuration avancée : Entrée,
    `n` ;
  - « Use web browser to automatically authenticate? » : **`n`**. rclone
    affiche une commande `rclone authorize "drive" "…"` : lance-la **sur ton
    PC**, connecte-toi à Google dans le navigateur qui s'ouvre, puis recopie
    sur le VPS le jeton affiché ;
  - « Configure this as a Shared Drive? » : `n`, puis `y` pour enregistrer.

**3. Ajouter le chiffrement.** Toujours `rclone config` :
- `n`, nom : `katikati-chiffre`, type : `crypt` ;
- remote : `gdrive:KatiKati-sauvegardes` (dossier créé sur ton Drive) ;
- `filename_encryption` : `standard`, `directory_name_encryption` : `true` ;
- mot de passe : `g` (générer), longueur `128`, puis `y` pour l'accepter ;
  second mot de passe (salt) : `g` aussi ;
- ⚠️ **Note ces deux mots de passe dans ton gestionnaire de mots de passe.**
  Sans eux, aucune sauvegarde ne pourra être restaurée (si le VPS disparaît,
  la configuration rclone disparaît avec lui).

**Retrouver les deux mots de passe plus tard** (rclone les garde masqués,
mais réversibles, dans sa configuration) :
```bash
rclone reveal "$(rclone config show katikati-chiffre | awk -F' = ' '/^password =/{print $2}')"; echo
rclone reveal "$(rclone config show katikati-chiffre | awk -F' = ' '/^password2 =/{print $2}')"; echo
```
La 1ʳᵉ ligne affiche le mot de passe, la 2ᵉ le « salt ». Copie-les dans ton
gestionnaire de mots de passe, puis efface l'écran (`clear`).

Vérifie la connexion : `rclone lsd gdrive:` (liste tes dossiers Drive).

**Plus tard : ton propre identifiant Google** (l'identifiant partagé de rclone
sera retiré courant 2026 ; une alerte le rappelle dans le message de
sauvegarde) :
1. Google Cloud, projet katikati → *API et services* → *Bibliothèque* →
   **Google Drive API** → Activer.
2. *Google Auth Platform* → **Clients** → Créer un client, type
   **Application de bureau** → note l'ID client et le code secret.
3. *Google Auth Platform* → **Audience** : l'application doit être **En
   production** (en mode Test, l'accès expire au bout de 7 jours).
4. Sur le VPS :
   ```bash
   rclone config update gdrive client_id TON_ID_CLIENT client_secret TON_CODE_SECRET
   rclone config reconnect gdrive:
   ```
   Réponds `n` au navigateur automatique, lance la commande
   `rclone authorize …` affichée sur ton PC, puis recolle le jeton.

**4. Activer l'envoi** : dans le `.env` du serveur, ajoute
```
BACKUP_RCLONE_REMOTE=katikati-chiffre:
BACKUP_REMOTE_KEEP_DAYS=3
```
puis teste : `bash deploy/backup.sh`. Le dossier `KatiKati-sauvegardes` doit
apparaître sur ton Drive, avec des noms de fichiers illisibles : c'est le
chiffrement. Pour lister les sauvegardes en clair : `rclone ls katikati-chiffre:`.

> Chaque soir, une archive complète des photos est envoyée. Avec le Drive
> gratuit (15 Go), surveille l'espace et baisse `BACKUP_REMOTE_KEEP_DAYS` si
> les photos deviennent volumineuses.

### 8 ter. Notifications des sauvegardes (e-mail et Telegram)

Chaque sauvegarde envoie un message :
- ✅ **réussite** : taille de la base et des photos, espace total des
  sauvegardes sur le VPS et sur le Drive, remplissage du disque ;
- 🧹 **suppression** des sauvegardes de plus de 3 jours : liste des fichiers
  supprimés sur le VPS et sur le Drive (seulement s'il y en a) ;
- ☁️ **copie sur le Drive en échec** : alerte dédiée avec la cause (jeton
  expiré, Drive plein…), la sauvegarde sur le VPS restant faite ;
- ❌ **échec de la sauvegarde** : l'étape qui a échoué (base, photos…).

Réglages dans le `.env` du serveur :
```
BACKUP_NOTIFY_EMAIL=ton@email.com
BACKUP_TELEGRAM_SCRIPT=/usr/local/bin/telegram-alert.sh
```
- **Telegram** utilise ton script `telegram-alert.sh` existant (token et chat
  id restent dans ce script, jamais dans le dépôt). Script absent : pas de
  message Telegram, la sauvegarde continue.
- **E-mail** utilise la commande `mail` (paquet `mailutils` et Postfix, déjà
  installés pour tes alertes de sécurité). Si les e-mails n'arrivent pas, c'est
  souvent que l'hébergeur bloque le port 25 en sortie : configure alors
  Postfix pour passer par le SMTP de `cabinet-aclog.com` (relais
  authentifié, port 587).

Test : `bash deploy/backup.sh`. Tu dois recevoir le message de réussite sur
les deux canaux.

**Récupérer une sauvegarde depuis le Drive** (sur le VPS ou un nouveau
serveur où `katikati-chiffre` est configuré avec les mêmes mots de passe) :
```bash
rclone copy katikati-chiffre:db_AAAA-MM-JJ_HHMM.dump ~/backups/
```

Pour restaurer la base :

```bash
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_restore -U katikati -d katikati --clean --if-exists < ~/backups/db_AAAA-MM-JJ_HHMM.dump
```

---

## 9. SMS et e-mail

| Canal | Sert à |
|---|---|
| **SMS DEXCHANGE** | Codes OTP uniquement : inscription par téléphone, changement de numéro, mot de passe oublié par numéro |
| **E-mail SMTP** | Lien de vérification, mot de passe oublié par e-mail, toutes les notifications |
| **Appli** | Toutes les notifications (cloche) |

L'e-mail est **obligatoire et vérifié** pour chaque compte. Un numéro ne
reçoit pas plus d'**1 SMS par minute et 5 par heure**.

Pour passer à **Brevo** sans toucher au code : garde `EMAIL_PROVIDER=smtp` et
mets `SMTP_HOST=smtp-relay.brevo.com`, avec les identifiants SMTP de Brevo.

---

## 9 bis. Assistante Katy

Katy répond aux visiteurs sur les articles du site, uniquement à partir du
catalogue et sans accès à Internet. On peut lui écrire ou lui parler : une
question écrite reçoit une réponse écrite, une question parlée une réponse lue
à voix haute.

1. Crée une clé API sur **https://platform.claude.com** (Settings → API keys).
   Dans Settings → Limits, fixe un **plafond de dépenses mensuel**.
2. Dans le `.env` du serveur : `ANTHROPIC_API_KEY=ta_clé`.
3. Relance `bash deploy/deploy.sh`.

Sans clé, le bouton Katy n'apparaît simplement pas. Chaque visiteur est limité
à 10 questions par minute.

- **La voix** passe par le navigateur du visiteur (Chrome, Edge, Safari,
  Android). Sur Firefox, le bouton micro est masqué et on peut seulement
  écrire.
- **Coût** : chaque question est facturée par Anthropic (quelques centimes
  d'euro). Pour réduire la facture, tu peux mettre
  `KATY_MODEL=claude-sonnet-5-5`, puis relancer le déploiement.

---

## 9 ter. Apparence du site et textes légaux

- **Admin → Apparence du site** : pour remplacer le logo et les visuels des
  pages de connexion et d'inscription, et pour gérer le carrousel de l'accueil
  (ajouter, modifier, masquer, réordonner ou supprimer une diapositive). Les
  changements apparaissent en moins d'une minute.
- **Admin → Paramètres système** :
  - **Téléphone** : un interrupteur active ou désactive l'inscription et la
    connexion par numéro (codes SMS). Désactivé, le site fonctionne en e-mail
    seul.
  - **Comptes Google maximum** (100 par défaut) : une fois le seuil atteint,
    le bouton « S'inscrire avec Google » disparaît et aucun nouveau compte
    Google n'est accepté. Les comptes Google existants peuvent toujours se
    connecter. Si l'application est passée « En production » dans Google Auth
    Platform → Audience, la limite de Google ne s'applique plus : augmente
    alors ce seuil.
- **Nom d'utilisateur** : obligatoire à l'inscription, unique, non modifiable.
  On se connecte avec l'e-mail ou le nom d'utilisateur. Les comptes Google
  reçoivent un nom généré à partir de leur e-mail.
- **Admin → CGU / CGV / Confidentialité** : pour modifier et publier les CGU,
  les CGV acheteur et vendeur, et la politique de confidentialité.
- ⚠️ **Avant l'ouverture au public**, remplace dans chacun de ces textes les
  passages `[À COMPLÉTER]` : raison sociale, NINEA, RCCM, adresse, e-mail de
  contact et numéro de déclaration à la CDP. Fais-les relire par un juriste.

---

## 10. Pour Steve : ajouter un site sur le même VPS

1. Faire tourner son application sur un port **local** libre, en évitant
   3100, 4100 et 9100 (KatiKati). Avec Docker : `"127.0.0.1:3200:3000"`.
2. Créer `/etc/caddy/sites/steve-monsite.caddy` :
   ```
   monsite.exemple.com {
   	reverse_proxy 127.0.0.1:3200
   }
   ```
3. `sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy`

Ne jamais publier de conteneur sur les ports 80/443 : ils appartiennent au
Caddy commun.

---

## 11. Dépannage

| Symptôme | Piste |
|---|---|
| Voir ce qui se passe | `docker compose -f docker-compose.prod.yml logs -f api web` et `sudo journalctl -u caddy -f` |
| `Cannot find module '/app/dist/main.js'` | Code pas à jour : `git pull`, puis relancer `deploy.sh` |
| `prisma: not found` ou Prisma télécharge une autre version | Idem, le CLI Prisma est maintenant inclus dans l'image |
| `P3009 migrate found failed migrations` | Base abîmée par un essai précédent : refaire l'étape 2 (`down -v`) |
| L'API redémarre en boucle | `logs api` : variable `.env` manquante (DEXCHANGE_*, SMTP_*…) ou provider `console` sans `ALLOW_CONSOLE_PROVIDERS=true` |
| Erreur 502 | Conteneur arrêté ou mauvais port : `docker compose … ps`, `curl -I http://127.0.0.1:3100` |
| Pas de HTTPS | DNS (étape 1.1), pare-feu Hostinger (1.2) ou ports 80/443 occupés (`sudo ss -ltnp`) |
| `pull access denied for minio/minio` | Code pas à jour (l'image est maintenant `coollabsio/minio`) |
| Le build est tué (`Killed`, code 137) | Manque de RAM : vérifier le swap (`swapon --show`), puis relancer |
| Photos cassées | `S3_PUBLIC_BASE_URL` doit valoir `https://katikati.cabinet-aclog.com/katikati-photos`, puis relancer `deploy.sh` (la valeur est figée dans le site au build) |
| SMS non reçus | `logs api \| grep -i dexchange` : 401 = clé invalide, 400 = solde insuffisant, 403 = signature non validée |
| E-mails non reçus | `docker compose -f docker-compose.prod.yml logs api \| grep -i smtp` : au démarrage, « Connexion SMTP OK » ou la cause de l'échec. `SMTP_FROM` doit utiliser **exactement** l'adresse de `SMTP_USER` |
| Comptes créés mais jamais activés | `bash deploy/delete-unverified-users.sh` (tous) ou `bash deploy/delete-unverified-users.sh adresse@email.com` (un seul), avec confirmation |
| E-mails en spam | `logs api` ; vérifier SPF/DKIM de `cabinet-aclog.com` dans cPanel (Email Deliverability) |
| `git pull` refuse | Un fichier a été modifié sur le serveur : `git stash`, puis relancer |
