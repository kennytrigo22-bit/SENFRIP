-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('GESTIONNAIRE', 'SUPER_ADMIN');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "adminRole" "AdminRole";
