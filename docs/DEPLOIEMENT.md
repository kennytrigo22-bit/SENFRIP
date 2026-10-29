# Déploiement en production — VPS OVH (VPS-1)

Cible : **OVH VPS-1** (2 vCores, 4 Go RAM, 40 Go NVMe), **Ubuntu 24.04**.
Toute la stack tourne avec `docker-compose.prod.yml` :

```
Internet ──443──► Caddy (HTTPS auto)
                   ├─ katikati.sn        → web   (Next.js :3000)
                   ├─ api.katikati.sn    → api   (NestJS :4000, Socket.io)
                   └─ media.katikati.sn  → minio (photos, lecture seule)
                  api ──► postgres, redis, minio   (réseau interne, non exposé)
```

Remplacer `katikati.sn` par ton vrai domaine partout dans ce guide.

---

## 1. Avant de commencer (sur ton PC)

### 1.1 Pousser le code sur GitHub
Le dépôt `kennytrigo22-bit/SENFRIP` ne contient qu'un README « Initial commit »,
sans lien avec l'historique local. Une seule fois :

```bash
git remote add origin https://github.com/kennytrigo22-bit/SENFRIP.git
git push -u origin main --force
```

`--force` remplace ce README par l'historique du projet. Si le dépôt est
**privé**, le VPS aura besoin d'une *deploy key* (voir §7).

### 1.2 Commander le VPS
Dans l'espace client OVH, choisis l'image **Ubuntu 24.04** et ajoute ta clé
SSH publique (`ssh-keygen -t ed25519` si tu n'en as pas, puis colle le contenu
de `~/.ssh/id_ed25519.pub`). Note l'**adresse IPv4** du VPS.

### 1.3 DNS
Chez ton registrar (OVH, etc.), crée 4 enregistrements **A** vers l'IP du VPS :

| Nom | Type | Valeur |
|---|---|---|
| `@` (katikati.sn) | A | IP du VPS |
| `www` | A | IP du VPS |
| `api` | A | IP du VPS |
| `media` | A | IP du VPS |

Attends qu'ils soient propagés (`nslookup api.katikati.sn` renvoie l'IP)
**avant** le premier démarrage : sinon Let's Encrypt refuse les certificats.

---

## 2. Préparer le serveur (une seule fois)

```bash
ssh ubuntu@IP_DU_VPS
curl -fsSL https://raw.githubusercontent.com/kennytrigo22-bit/SENFRIP/main/deploy/setup-server.sh -o setup.sh
sudo bash setup.sh
```

Le script : met à jour le système, ajoute 2 Go de swap (indispensable pour le
build Next.js), installe Docker, crée l'utilisateur `deploy`, active le
pare-feu (22/80/443), fail2ban, les mises à jour de sécurité automatiques, et
clone le dépôt dans `/home/deploy/katikati`.

Ensuite, vérifie que tu peux te connecter directement en `deploy` :
`ssh deploy@IP_DU_VPS`.

---

## 3. Configurer l'environnement

```bash
ssh deploy@IP_DU_VPS
cd katikati
cp .env.production.example .env
nano .env
```

- Remplace **toutes** les valeurs `__A_REMPLIR__` (le script de déploiement
  refuse de continuer s'il en reste).
- Génère chaque secret avec `openssl rand -hex 32`, une valeur différente à
  chaque fois.
- `chmod 600 .env` pour que seul `deploy` puisse le lire.

### SMS / e-mail : à lire absolument
Le code ne contient encore que des providers `console` (les codes OTP sont
écrits dans les logs au lieu d'être envoyés). En production l'API refuse de
démarrer avec eux, sauf si `ALLOW_CONSOLE_PROVIDERS=true`, réglage du modèle
par défaut pour une **bêta fermée**. Les codes se lisent alors avec :

```bash
docker compose -f docker-compose.prod.yml logs api | grep -i code
```

Avant d'ouvrir au public, il faut brancher un vrai provider (SMTP / Twilio ou
un fournisseur SMS sénégalais) et repasser `ALLOW_CONSOLE_PROVIDERS=false`.

---

## 4. Premier déploiement

```bash
bash deploy/deploy.sh --first
```

Durée : 10 à 20 min la première fois (build des images). Le script build l'API
puis le web (l'un après l'autre pour tenir dans 4 Go), démarre tout, laisse
l'API appliquer les migrations, puis charge les données de référence
(catégories, zones, points relais, paramètres système, CGU).

Vérifie ensuite :
- `https://katikati.sn` affiche le site, avec le cadenas HTTPS ;
- `https://api.katikati.sn/api` répond (JSON, même une 404 prouve que l'API tourne) ;
- `docker compose -f docker-compose.prod.yml ps` : tous les services sont `Up`/`healthy`.

### Créer le premier compte admin
Inscris-toi normalement sur le site, puis :

```bash
docker compose -f docker-compose.prod.yml exec postgres \
  psql -U katikati -d katikati -c "UPDATE \"User\" SET \"isAdmin\" = true WHERE email = 'ton@email.com';"
```

(remplace `email = '...'` par `phone = '+221...'` si tu t'es inscrit par téléphone).

---

## 5. Mettre à jour le site

Sur ton PC : commit puis `git push`. Ensuite sur le VPS :

```bash
ssh deploy@IP_DU_VPS
cd katikati && bash deploy/deploy.sh
```

Les nouvelles migrations Prisma s'appliquent toutes seules au redémarrage de
l'API. Prévois 1 à 2 minutes de coupure pendant le redémarrage.

---

## 6. Sauvegardes

La sauvegarde OVH ne conserve que **les dernières 24 h**. Mets en place le
script quotidien (dump de la base + archive des photos, 14 jours gardés) :

```bash
mkdir -p ~/backups
crontab -e
# ajouter la ligne :
30 3 * * * bash /home/deploy/katikati/deploy/backup.sh >> /home/deploy/backups/backup.log 2>&1
```

Copie régulièrement `~/backups` **hors du VPS**, par exemple depuis ton PC :

```bash
scp -r deploy@IP_DU_VPS:backups ./backups-katikati
```

Restaurer la base depuis un dump :

```bash
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_restore -U katikati -d katikati --clean --if-exists < ~/backups/db_AAAA-MM-JJ_HHMM.dump
```

---

## 7. Dépannage

| Symptôme | Commande / piste |
|---|---|
| Voir ce qui se passe | `docker compose -f docker-compose.prod.yml logs -f api web caddy` |
| L'API redémarre en boucle | `logs api` : variable `.env` manquante ou provider console sans `ALLOW_CONSOLE_PROVIDERS=true` |
| Pas de HTTPS / erreur certificat | DNS pas encore propagé ; `logs caddy`, puis `restart caddy` |
| Le build est tué (« Killed », exit 137) | Manque de RAM : vérifier le swap (`swapon --show`), relancer `deploy.sh` |
| Photos introuvables | `S3_PUBLIC_BASE_URL` doit valoir `https://media.<domaine>/<S3_BUCKET>` |
| Disque plein | `docker system df`, puis `docker builder prune -f` |
| Dépôt GitHub privé | Sur le VPS : `ssh-keygen -t ed25519`, ajouter `~/.ssh/id_ed25519.pub` dans GitHub → Settings → Deploy keys, puis `git remote set-url origin git@github.com:kennytrigo22-bit/SENFRIP.git` |

`NEXT_PUBLIC_API_URL` et `S3_PUBLIC_BASE_URL` sont figées dans le site au
moment du build : après les avoir modifiées, relance `deploy.sh`.
