-- Rebranding SENFRIP -> KatiKati : renomme la valeur d'enum de commission.
--
-- Écrite à la main volontairement : `prisma migrate dev` voulait SUPPRIMER puis
-- recréer la valeur, ce qui aurait échoué (ou détruit des données) car des
-- lignes de `Transaction` l'utilisent déjà. `ALTER TYPE ... RENAME VALUE` est
-- atomique et conserve toutes les lignes existantes telles quelles.
ALTER TYPE "TransactionType" RENAME VALUE 'COMMISSION_SENFRIP' TO 'COMMISSION_KATIKATI';
