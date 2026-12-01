# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

# --- Dependencies (couche mise en cache tant que les manifests ne changent pas) ---
FROM base AS deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

# --- Build ---
FROM base AS build
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /repo/packages/shared/node_modules ./packages/shared/node_modules
COPY . .
ARG NEXT_PUBLIC_API_URL
ARG S3_PUBLIC_BASE_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV S3_PUBLIC_BASE_URL=$S3_PUBLIC_BASE_URL
ENV NODE_ENV=production
RUN pnpm --filter @katikati/shared build
RUN pnpm --filter @katikati/web build

# --- Runtime : image finale minimale (sortie "standalone" de Next.js) ---
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Utilisateur non-root : limite l'impact d'une éventuelle compromission du
# processus applicatif (pas de droits d'écriture hors de ce qui est copié).
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Monorepo : server.js tourne depuis apps/web/ et y cherche public/ (pas à la
# racine /app), comme .next/static ci-dessous.
COPY --from=build /repo/apps/web/public ./apps/web/public
COPY --from=build --chown=nextjs:nodejs /repo/apps/web/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /repo/apps/web/.next/static ./apps/web/.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "apps/web/server.js"]
