ALTER TABLE "frostbite"."game_admin_steps" ADD COLUMN "missing_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "frostbite"."game_milestone_claims" ADD COLUMN "missing_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "frostbite"."referral_payout_batches" ADD COLUMN "missing_since" timestamp with time zone;