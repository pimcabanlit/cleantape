ALTER TABLE "checks" ADD COLUMN "gaps" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "checks" ADD COLUMN "context" jsonb DEFAULT '{}'::jsonb NOT NULL;