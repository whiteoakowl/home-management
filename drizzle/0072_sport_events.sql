ALTER TABLE "sport_games" ADD COLUMN IF NOT EXISTS "end_date" date;--> statement-breakpoint
ALTER TABLE "sport_games" ADD COLUMN IF NOT EXISTS "end_time" time;