ALTER TABLE "aid_records" ADD COLUMN "recibio_ayuda" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "aid_records" ADD COLUMN "entrega_misma" boolean;--> statement-breakpoint
ALTER TABLE "aid_records" ADD COLUMN "entrega_lat" double precision;--> statement-breakpoint
ALTER TABLE "aid_records" ADD COLUMN "entrega_lng" double precision;--> statement-breakpoint
ALTER TABLE "aid_records" ADD COLUMN "entrega_referencia" text;--> statement-breakpoint
ALTER TABLE "aid_records" ALTER COLUMN "organizacion" DROP NOT NULL;