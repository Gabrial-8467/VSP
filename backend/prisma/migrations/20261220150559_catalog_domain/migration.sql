-- CreateEnum
CREATE TYPE "ContentType" AS ENUM ('MOVIE', 'SERIES');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "MaturityRating" AS ENUM ('G', 'PG', 'PG_13', 'R', 'NC_17');

-- CreateTable
CREATE TABLE "contents" (
    "id" UUID NOT NULL,
    "type" "ContentType" NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(255) NOT NULL,
    "synopsis" TEXT NOT NULL,
    "release_year" INTEGER NOT NULL,
    "maturity_rating" "MaturityRating" NOT NULL DEFAULT 'PG_13',
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "poster_url" VARCHAR(512),
    "backdrop_url" VARCHAR(512),
    "trailer_url" VARCHAR(512),
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "contents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movies" (
    "content_id" UUID NOT NULL,
    "duration_seconds" INTEGER NOT NULL,

    CONSTRAINT "movies_pkey" PRIMARY KEY ("content_id")
);

-- CreateTable
CREATE TABLE "series" (
    "content_id" UUID NOT NULL,

    CONSTRAINT "series_pkey" PRIMARY KEY ("content_id")
);

-- CreateTable
CREATE TABLE "seasons" (
    "id" UUID NOT NULL,
    "series_id" UUID NOT NULL,
    "season_number" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "synopsis" TEXT,
    "release_year" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "episodes" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "episode_number" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "synopsis" TEXT,
    "duration_seconds" INTEGER NOT NULL,
    "release_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "episodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "genres" (
    "id" UUID NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "slug" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "genres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_genres" (
    "content_id" UUID NOT NULL,
    "genre_id" UUID NOT NULL,

    CONSTRAINT "content_genres_pkey" PRIMARY KEY ("content_id","genre_id")
);

-- CreateTable
CREATE TABLE "people" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "bio" TEXT,
    "photo_url" VARCHAR(512),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_cast" (
    "id" UUID NOT NULL,
    "content_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "character_name" VARCHAR(120),
    "billing_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "content_cast_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_crew" (
    "id" UUID NOT NULL,
    "content_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "role" VARCHAR(64) NOT NULL,

    CONSTRAINT "content_crew_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_languages" (
    "content_id" UUID NOT NULL,
    "language_code" VARCHAR(16) NOT NULL,
    "is_audio" BOOLEAN NOT NULL DEFAULT true,
    "is_subtitle" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "content_languages_pkey" PRIMARY KEY ("content_id","language_code")
);

-- CreateTable
CREATE TABLE "content_availability" (
    "id" UUID NOT NULL,
    "content_id" UUID NOT NULL,
    "region_code" VARCHAR(8) NOT NULL,
    "available_from" TIMESTAMPTZ(6),
    "available_until" TIMESTAMPTZ(6),

    CONSTRAINT "content_availability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contents_slug_key" ON "contents"("slug");

-- CreateIndex
CREATE INDEX "contents_type_status_idx" ON "contents"("type", "status");

-- CreateIndex
CREATE INDEX "contents_release_year_idx" ON "contents"("release_year");

-- CreateIndex
CREATE UNIQUE INDEX "seasons_series_id_season_number_key" ON "seasons"("series_id", "season_number");

-- CreateIndex
CREATE UNIQUE INDEX "episodes_season_id_episode_number_key" ON "episodes"("season_id", "episode_number");

-- CreateIndex
CREATE UNIQUE INDEX "genres_name_key" ON "genres"("name");

-- CreateIndex
CREATE UNIQUE INDEX "genres_slug_key" ON "genres"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "people_slug_key" ON "people"("slug");

-- CreateIndex
CREATE INDEX "people_name_idx" ON "people"("name");

-- CreateIndex
CREATE UNIQUE INDEX "content_cast_content_id_person_id_character_name_key" ON "content_cast"("content_id", "person_id", "character_name");

-- CreateIndex
CREATE UNIQUE INDEX "content_crew_content_id_person_id_role_key" ON "content_crew"("content_id", "person_id", "role");

-- CreateIndex
CREATE UNIQUE INDEX "content_availability_content_id_region_code_key" ON "content_availability"("content_id", "region_code");

-- AddForeignKey
ALTER TABLE "movies" ADD CONSTRAINT "movies_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("content_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "episodes" ADD CONSTRAINT "episodes_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_genres" ADD CONSTRAINT "content_genres_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_genres" ADD CONSTRAINT "content_genres_genre_id_fkey" FOREIGN KEY ("genre_id") REFERENCES "genres"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_cast" ADD CONSTRAINT "content_cast_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_cast" ADD CONSTRAINT "content_cast_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_crew" ADD CONSTRAINT "content_crew_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_crew" ADD CONSTRAINT "content_crew_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_languages" ADD CONSTRAINT "content_languages_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_availability" ADD CONSTRAINT "content_availability_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
