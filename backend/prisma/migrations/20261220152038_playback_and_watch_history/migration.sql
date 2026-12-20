-- CreateEnum
CREATE TYPE "PlaybackSessionStatus" AS ENUM ('ACTIVE', 'ENDED', 'REVOKED');

-- CreateTable
CREATE TABLE "playback_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "device_id" UUID,
    "content_id" UUID NOT NULL,
    "episode_id" UUID,
    "video_asset_id" UUID NOT NULL,
    "status" "PlaybackSessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_position_seconds" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_heartbeat_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ(6),

    CONSTRAINT "playback_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watch_history" (
    "id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "content_id" UUID NOT NULL,
    "episode_id" UUID,
    "last_position_seconds" INTEGER NOT NULL DEFAULT 0,
    "duration_seconds" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "last_watched_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "watch_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "playback_sessions_user_id_status_idx" ON "playback_sessions"("user_id", "status");

-- CreateIndex
CREATE INDEX "playback_sessions_profile_id_idx" ON "playback_sessions"("profile_id");

-- CreateIndex
CREATE INDEX "watch_history_profile_id_last_watched_at_idx" ON "watch_history"("profile_id", "last_watched_at");

-- CreateIndex
CREATE UNIQUE INDEX "watch_history_profile_id_content_id_episode_id_key" ON "watch_history"("profile_id", "content_id", "episode_id");
