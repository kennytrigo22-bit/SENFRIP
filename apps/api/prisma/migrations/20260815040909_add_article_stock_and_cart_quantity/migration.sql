-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "quantityAvailable" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "quantitySold" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "quantity" INTEGER NOT NULL DEFAULT 1;
