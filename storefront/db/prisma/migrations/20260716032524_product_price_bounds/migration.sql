-- AlterTable
ALTER TABLE "product" ADD COLUMN     "maxPriceCents" INTEGER,
ADD COLUMN     "minPriceCents" INTEGER;

-- CreateIndex
CREATE INDEX "product_minPriceCents_idx" ON "product"("minPriceCents");
