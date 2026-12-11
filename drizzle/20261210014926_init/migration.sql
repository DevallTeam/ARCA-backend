CREATE TABLE "aid_records" (
	"id" uuid PRIMARY KEY,
	"device_id" uuid NOT NULL,
	"registrador" text,
	"form_version" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"evento" text NOT NULL,
	"punto" text NOT NULL,
	"sitio" text,
	"canton" text NOT NULL,
	"parroquia" text NOT NULL,
	"comunidad" text NOT NULL,
	"dano_viv" text NOT NULL,
	"tenencia" text,
	"ubic" text NOT NULL,
	"bienes" text[] DEFAULT '{}'::text[] NOT NULL,
	"direccion" text,
	"medio" text NOT NULL,
	"af_mv" text NOT NULL,
	"perd" text[] DEFAULT '{}'::text[] NOT NULL,
	"nec" text[] NOT NULL,
	"obs" text,
	"organizacion" text NOT NULL,
	"ayuda_tipos" text[] NOT NULL,
	"ayuda_detalle" text,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"gps_accuracy" double precision,
	"gps_at" timestamp with time zone NOT NULL,
	"gps_mocked" boolean,
	"id_hogar" text NOT NULL,
	"clasif" text NOT NULL,
	"n_personas" integer NOT NULL,
	"n_m5" integer NOT NULL,
	"n_nna" integer NOT NULL,
	"n_am" integer NOT NULL,
	"n_emb" integer NOT NULL,
	"n_disc" integer NOT NULL,
	"n_mujeres" integer NOT NULL,
	"n_desap" integer NOT NULL,
	"n_fallec" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" uuid PRIMARY KEY,
	"registrador" text,
	"app_version" text,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "record_persons" (
	"id" serial PRIMARY KEY,
	"record_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"doc_tipo" text NOT NULL,
	"doc_num" text DEFAULT '' NOT NULL,
	"ced_ok" boolean,
	"nombres" text NOT NULL,
	"edad" integer NOT NULL,
	"grupo_edad" text NOT NULL,
	"sexo" text NOT NULL,
	"cond" text[] DEFAULT '{}'::text[] NOT NULL,
	"celular" text,
	"estado" text
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" text NOT NULL UNIQUE,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'admin' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "aid_records_device_idx" ON "aid_records" ("device_id","received_at");--> statement-breakpoint
CREATE INDEX "aid_records_created_idx" ON "aid_records" ("created_at");--> statement-breakpoint
CREATE INDEX "aid_records_canton_idx" ON "aid_records" ("canton");--> statement-breakpoint
CREATE INDEX "aid_records_org_idx" ON "aid_records" ("organizacion");--> statement-breakpoint
CREATE INDEX "record_persons_record_idx" ON "record_persons" ("record_id");--> statement-breakpoint
CREATE INDEX "record_persons_doc_idx" ON "record_persons" ("doc_num");--> statement-breakpoint
ALTER TABLE "aid_records" ADD CONSTRAINT "aid_records_device_id_devices_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id");--> statement-breakpoint
ALTER TABLE "record_persons" ADD CONSTRAINT "record_persons_record_id_aid_records_id_fkey" FOREIGN KEY ("record_id") REFERENCES "aid_records"("id") ON DELETE CASCADE;