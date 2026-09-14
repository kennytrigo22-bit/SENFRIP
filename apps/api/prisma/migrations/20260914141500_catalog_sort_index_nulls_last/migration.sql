-- Recrée l'index de tri par défaut du catalogue avec NULLS LAST.
--
-- Écrite à la main : le DSL Prisma sait exprimer `sort: Desc` mais pas
-- l'ordre des NULL. Or Postgres classe DESC en NULLS FIRST par défaut, alors
-- que la requête du catalogue demande NULLS LAST (un article jamais boosté
-- ne doit pas remonter avant un article boosté). Sans cette correspondance
-- exacte, le planificateur lit bien l'index mais doit RETRIER derrière —
-- vérifié à l'EXPLAIN : le noeud `Sort` disparaît seulement avec NULLS LAST.
DROP INDEX IF EXISTS "Article_status_boostedUntil_lastBumpedAt_createdAt_idx";

CREATE INDEX "Article_status_boostedUntil_lastBumpedAt_createdAt_idx"
  ON "Article"("status", "boostedUntil" DESC NULLS LAST, "lastBumpedAt" DESC NULLS LAST, "createdAt" DESC);
