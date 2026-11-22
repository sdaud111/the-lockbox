CREATE TYPE "public"."audit_action" AS ENUM('AUTH_SIGN_IN', 'AUTH_SIGN_IN_FAILED', 'AUTH_SIGN_OUT', 'AUTH_SIGN_UP', 'FILE_UPLOAD', 'FILE_UPLOAD_REJECTED', 'FILE_DOWNLOAD', 'FILE_PREVIEW', 'FILE_DELETE', 'SHARE_CREATE', 'SHARE_UPDATE', 'SHARE_REVOKE', 'LINK_CREATE', 'LINK_ACCESS', 'LINK_REVOKE', 'INTEGRITY_FAILURE', 'ACCESS_DENIED', 'ADMIN_ROLE_CHANGE', 'ADMIN_BAN_USER');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" text,
	"action" "audit_action" NOT NULL,
	"resource_type" text,
	"resource_id" text,
	"success" boolean DEFAULT true NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"details" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_actorUserId_createdAt_idx" ON "audit_logs" USING btree ("actor_user_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action");