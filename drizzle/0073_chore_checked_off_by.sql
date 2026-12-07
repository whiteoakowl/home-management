ALTER TABLE "chore_occurrence_items" ADD COLUMN IF NOT EXISTS "checked_off_by_member_id" uuid;--> statement-breakpoint
ALTER TABLE "chore_occurrences" ADD COLUMN IF NOT EXISTS "checked_off_by_member_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "chore_occurrence_items" ADD CONSTRAINT "chore_occurrence_items_checked_off_by_member_id_family_members_id_fk" FOREIGN KEY ("checked_off_by_member_id") REFERENCES "public"."family_members"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "chore_occurrences" ADD CONSTRAINT "chore_occurrences_checked_off_by_member_id_family_members_id_fk" FOREIGN KEY ("checked_off_by_member_id") REFERENCES "public"."family_members"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
