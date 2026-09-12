-- AlterTable
ALTER TABLE "Grade" ADD COLUMN     "categoryId" TEXT;

-- CreateIndex
CREATE INDEX "Grade_categoryId_idx" ON "Grade"("categoryId");

-- AddForeignKey
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
