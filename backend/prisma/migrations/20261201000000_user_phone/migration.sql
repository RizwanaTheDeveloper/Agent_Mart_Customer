-- AlterTable (idempotent: the column may already exist on databases updated by hand)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phone" VARCHAR(15);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "User_phone_key" ON "User"("phone");
