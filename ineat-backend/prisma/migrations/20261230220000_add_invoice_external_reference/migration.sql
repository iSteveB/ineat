ALTER TABLE "Invoice" ADD COLUMN "externalReference" TEXT;

CREATE UNIQUE INDEX "Invoice_userId_externalReference_key" ON "Invoice"("userId", "externalReference");
