CREATE TYPE "SubscriptionProvider" AS ENUM ('STRIPE', 'APP_STORE', 'PLAY_STORE', 'TEST_STORE');

ALTER TABLE "User" ADD COLUMN "subscriptionProvider" "SubscriptionProvider";

UPDATE "User"
SET "subscriptionProvider" = 'STRIPE'
WHERE "stripeSubscriptionId" IS NOT NULL;
