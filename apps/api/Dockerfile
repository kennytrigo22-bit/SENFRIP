# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
# OpenSSL : requis par le moteur Prisma (absent de l'image alpine de base).
RUN apk add --no-cache openssl
RUN corepack enable
WORKDIR /repo

# --- Dependencies ---
FROM base AS deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

# --- Build ---
FROM base AS build
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /repo/packages/shared/node_modules ./packages/shared/node_modules
COPY . .
RUN pnpm --filter @katikati/shared build
RUN pnpm --filter @katikati/api exec prisma generate
RUN pnpm --filter @katikati/api build
# Seed compilé séparément (dist-seed/seed.js), lancé par le service `seed`.
RUN pnpm --filter @katikati/api exec tsc -p tsconfig.seed.json
# Ne conserve que les dépendances de production dans node_modules pour
# l'image finale (évite d'embarquer devDependencies : jest, eslint, etc.)
RUN pnpm --filter @katikati/api --prod deploy --legacy /repo/prod-api
# `pnpm deploy` laisse @katikati/shared sous forme de LIEN vers
# /repo/packages/shared, absent de l'image finale (« Cannot find module
# '@katikati/shared' »). On le remplace par une vraie copie du paquet compilé
# (il n'a aucune dépendance d'exécution).
RUN rm -rf /repo/prod-api/node_modules/@katikati/shared \
 && mkdir -p /repo/prod-api/node_modules/@katikati/shared \
 && cp -r packages/shared/package.json packages/shared/dist /repo/prod-api/node_modules/@katikati/shared/
# Le client Prisma généré plus haut l'a été dans node_modules du monorepo, pas
# dans celui de prod-api (« Cannot find module '.prisma/client/default' »).
# Le schéma de prod-api est utilisé pour que le client soit généré à côté.
RUN cd /repo/prod-api && node_modules/.bin/prisma generate --schema=prisma/schema.prisma

# --- Runtime ---
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nestjs

COPY --from=build --chown=nestjs:nodejs /repo/prod-api/node_modules ./node_modules
COPY --from=build --chown=nestjs:nodejs /repo/apps/api/dist ./dist
COPY --from=build --chown=nestjs:nodejs /repo/apps/api/prisma ./prisma
COPY --from=build --chown=nestjs:nodejs /repo/apps/api/package.json ./package.json

USER nestjs
EXPOSE 4000
ENV API_PORT=4000
# Applique les migrations en attente puis démarre l'API — la base doit être
# joignable au démarrage du conteneur (dépendance déclarée dans compose).
# Le CLI prisma est une dépendance de production (pas `npx`, qui télécharge
# une autre version que celle du client).
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/main.js"]
