-- AlterTable
ALTER TABLE "SubOrder" ADD COLUMN "depositCode" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "SubOrder_depositCode_key" ON "SubOrder"("depositCode");
