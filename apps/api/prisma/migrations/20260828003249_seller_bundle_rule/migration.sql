-- CreateTable
CREATE TABLE "SellerBundleRule" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "minItems" INTEGER NOT NULL DEFAULT 2,
    "discountPercent" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerBundleRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SellerBundleRule_sellerId_key" ON "SellerBundleRule"("sellerId");

-- AddForeignKey
ALTER TABLE "SellerBundleRule" ADD CONSTRAINT "SellerBundleRule_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
