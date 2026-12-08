CREATE TABLE "cg_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"endpoint" text NOT NULL,
	"status" text NOT NULL,
	"body" jsonb,
	"fetched_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "cg_cache_status_check" CHECK ("cg_cache"."status" in ('ok', 'missing', 'not_tracked', 'not_found'))
);
--> statement-breakpoint
CREATE TABLE "cg_usage" (
	"window" text PRIMARY KEY NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	"key_usage" integer,
	"key_checked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mint" text NOT NULL,
	"answer" text NOT NULL,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	"source" text NOT NULL,
	"main_pool" text,
	"token_name" text,
	"token_symbol" text,
	"label" text,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"confidence" text NOT NULL,
	"signals" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"evidence" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"coverage" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"methodology_version" text NOT NULL,
	"state" text NOT NULL,
	CONSTRAINT "checks_answer_check" CHECK ("checks"."answer" in ('activity', 'exit')),
	CONSTRAINT "checks_source_check" CHECK ("checks"."source" in ('visitor', 'tape', 'wallet')),
	CONSTRAINT "checks_label_check" CHECK ("checks"."label" is null or "checks"."label" in ('few_wallets', 'mixed', 'spread', 'thin', 'tight', 'deep')),
	CONSTRAINT "checks_confidence_check" CHECK ("checks"."confidence" in ('high', 'medium', 'low')),
	CONSTRAINT "checks_state_check" CHECK ("checks"."state" in ('complete', 'partial'))
);
--> statement-breakpoint
CREATE TABLE "tape_days" (
	"day" date PRIMARY KEY NOT NULL,
	"state" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"entries" integer DEFAULT 0 NOT NULL,
	"checked" integer DEFAULT 0 NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "tape_days_state_check" CHECK ("tape_days"."state" in ('running', 'done', 'partial', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "tape_entries" (
	"day" date NOT NULL,
	"mint" text NOT NULL,
	"trending_rank" integer NOT NULL,
	"pool" text NOT NULL,
	"activity_check" uuid,
	"exit_check" uuid,
	"state" text DEFAULT 'pending' NOT NULL,
	CONSTRAINT "tape_entries_day_mint_pk" PRIMARY KEY("day","mint"),
	CONSTRAINT "tape_entries_state_check" CHECK ("tape_entries"."state" in ('pending', 'checked', 'skipped'))
);
--> statement-breakpoint
CREATE TABLE "usage_counters" (
	"day" date NOT NULL,
	"key" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "usage_counters_day_key_pk" PRIMARY KEY("day","key")
);
--> statement-breakpoint
ALTER TABLE "tape_entries" ADD CONSTRAINT "tape_entries_day_tape_days_day_fk" FOREIGN KEY ("day") REFERENCES "public"."tape_days"("day") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tape_entries" ADD CONSTRAINT "tape_entries_activity_check_checks_id_fk" FOREIGN KEY ("activity_check") REFERENCES "public"."checks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tape_entries" ADD CONSTRAINT "tape_entries_exit_check_checks_id_fk" FOREIGN KEY ("exit_check") REFERENCES "public"."checks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cg_cache_expires_at_idx" ON "cg_cache" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "checks_mint_answer_made_at_idx" ON "checks" USING btree ("mint","answer","made_at");