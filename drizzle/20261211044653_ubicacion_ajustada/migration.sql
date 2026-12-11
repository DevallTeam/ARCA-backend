ALTER TABLE "aid_records" ADD COLUMN "ubicacion_ajustada" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "aid_records" ADD COLUMN "gps_lat_original" double precision;--> statement-breakpoint
ALTER TABLE "aid_records" ADD COLUMN "gps_lng_original" double precision;