-- CreateEnum
CREATE TYPE "VideoProcessingStatus" AS ENUM ('UPLOADING', 'UPLOADED', 'QUEUED', 'PROCESSING', 'READY', 'FAILED', 'DELETED');

-- CreateEnum
CREATE TYPE "UploadSessionStatus" AS ENUM ('PENDING', 'COMPLETED', 'EXPIRED', 'FAILED');

-- CreateTable
CREATE TABLE "video_assets" (
    "id" UUID NOT NULL,
    "content_id" UUID,
    "episode_id" UUID,
    "status" "VideoProcessingStatus" NOT NULL DEFAULT 'UPLOADING',
    "source_key" VARCHAR(512) NOT NULL,
    "master_playlist_key" VARCHAR(512),
    "thumbnail_key" VARCHAR(512),
    "duration_seconds" INTEGER,
    "codec" VARCHAR(64),
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "video_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_renditions" (
    "id" UUID NOT NULL,
    "video_asset_id" UUID NOT NULL,
    "resolution" VARCHAR(16) NOT NULL,
    "bitrate_kbps" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "playlist_key" VARCHAR(512) NOT NULL,

    CONSTRAINT "video_renditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_audio_tracks" (
    "id" UUID NOT NULL,
    "video_asset_id" UUID NOT NULL,
    "language_code" VARCHAR(16) NOT NULL,
    "label" VARCHAR(64) NOT NULL,
    "codec" VARCHAR(32) NOT NULL,
    "playlist_key" VARCHAR(512) NOT NULL,

    CONSTRAINT "video_audio_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_subtitle_tracks" (
    "id" UUID NOT NULL,
    "video_asset_id" UUID NOT NULL,
    "language_code" VARCHAR(16) NOT NULL,
    "label" VARCHAR(64) NOT NULL,
    "format" VARCHAR(16) NOT NULL DEFAULT 'vtt',
    "storage_key" VARCHAR(512) NOT NULL,

    CONSTRAINT "video_subtitle_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_processing_jobs" (
    "id" UUID NOT NULL,
    "video_asset_id" UUID NOT NULL,
    "bullmq_job_id" VARCHAR(128),
    "status" VARCHAR(32) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_processing_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_upload_sessions" (
    "id" UUID NOT NULL,
    "video_asset_id" UUID NOT NULL,
    "uploaded_by_user_id" UUID NOT NULL,
    "storage_key" VARCHAR(512) NOT NULL,
    "expected_size_bytes" BIGINT NOT NULL,
    "mime_type" VARCHAR(128) NOT NULL,
    "status" "UploadSessionStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_upload_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "video_assets_status_idx" ON "video_assets"("status");

-- CreateIndex
CREATE INDEX "video_assets_content_id_idx" ON "video_assets"("content_id");

-- CreateIndex
CREATE INDEX "video_assets_episode_id_idx" ON "video_assets"("episode_id");

-- CreateIndex
CREATE UNIQUE INDEX "video_renditions_video_asset_id_resolution_key" ON "video_renditions"("video_asset_id", "resolution");

-- CreateIndex
CREATE INDEX "video_processing_jobs_video_asset_id_idx" ON "video_processing_jobs"("video_asset_id");

-- CreateIndex
CREATE INDEX "video_upload_sessions_video_asset_id_idx" ON "video_upload_sessions"("video_asset_id");

-- AddForeignKey
ALTER TABLE "video_renditions" ADD CONSTRAINT "video_renditions_video_asset_id_fkey" FOREIGN KEY ("video_asset_id") REFERENCES "video_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_audio_tracks" ADD CONSTRAINT "video_audio_tracks_video_asset_id_fkey" FOREIGN KEY ("video_asset_id") REFERENCES "video_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_subtitle_tracks" ADD CONSTRAINT "video_subtitle_tracks_video_asset_id_fkey" FOREIGN KEY ("video_asset_id") REFERENCES "video_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_processing_jobs" ADD CONSTRAINT "video_processing_jobs_video_asset_id_fkey" FOREIGN KEY ("video_asset_id") REFERENCES "video_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_upload_sessions" ADD CONSTRAINT "video_upload_sessions_video_asset_id_fkey" FOREIGN KEY ("video_asset_id") REFERENCES "video_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
