CREATE TABLE "members" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"origin" text DEFAULT '' NOT NULL,
	"quote" text DEFAULT '' NOT NULL,
	"instagram" text DEFAULT '' NOT NULL,
	"photo" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "memories" (
	"id" text PRIMARY KEY,
	"title" text NOT NULL,
	"story" text DEFAULT '' NOT NULL,
	"author_name" text DEFAULT '' NOT NULL,
	"origin" text DEFAULT 'XI.A' NOT NULL,
	"photo" text,
	"photo_pos" text DEFAULT '50% 50%' NOT NULL,
	"placement" text DEFAULT 'reel' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "memories_created_at_idx" ON "memories" ("created_at");