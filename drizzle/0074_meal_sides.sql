ALTER TABLE "meal_plan_entries" ADD COLUMN IF NOT EXISTS "parent_entry_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "meal_plan_entries" ADD CONSTRAINT "meal_plan_entries_parent_entry_id_meal_plan_entries_id_fk" FOREIGN KEY ("parent_entry_id") REFERENCES "public"."meal_plan_entries"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meal_plan_parent_idx" ON "meal_plan_entries" USING btree ("parent_entry_id");
