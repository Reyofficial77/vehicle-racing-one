CREATE TYPE "VehicleCategory" AS ENUM ('MOTORCYCLE', 'CAR', 'BAJAJ');
CREATE TYPE "RaceMode" AS ENUM ('CIRCUIT', 'TIME_TRIAL');
CREATE TYPE "RaceStatus" AS ENUM ('PENDING', 'VALID', 'INVALID', 'DISCONNECTED');
CREATE TYPE "ChallengeType" AS ENUM ('FINISH_RACES', 'WIN_RACES', 'USE_VEHICLE', 'BEST_LAP');
CREATE TYPE "LedgerType" AS ENUM ('RACE_REWARD', 'VEHICLE_UNLOCK', 'COSMETIC_UNLOCK', 'CHALLENGE_REWARD', 'ACHIEVEMENT_REWARD', 'ADMIN_ADJUSTMENT');

CREATE TABLE "Player" (
  "id" TEXT NOT NULL,
  "guestId" TEXT NOT NULL,
  "guestTokenHash" TEXT NOT NULL,
  "username" VARCHAR(18) NOT NULL DEFAULT 'Racer',
  "avatar" TEXT NOT NULL DEFAULT 'default',
  "level" INTEGER NOT NULL DEFAULT 1,
  "xp" INTEGER NOT NULL DEFAULT 0,
  "racingCredits" INTEGER NOT NULL DEFAULT 0,
  "selectedSkinId" TEXT,
  "multiplayerRR" INTEGER NOT NULL DEFAULT 0,
  "totalRaces" INTEGER NOT NULL DEFAULT 0,
  "totalWins" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Player_guestId_key" ON "Player"("guestId");
CREATE UNIQUE INDEX "Player_guestTokenHash_key" ON "Player"("guestTokenHash");
CREATE INDEX "Player_selectedSkinId_idx" ON "Player"("selectedSkinId");
CREATE INDEX "Player_level_xp_idx" ON "Player"("level", "xp");

CREATE TABLE "PlayerSettings" (
  "id" TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "graphics" TEXT NOT NULL DEFAULT 'medium',
  "masterVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
  "engineVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
  "effectsVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
  "musicVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.45,
  "controlBindings" JSONB,
  "cameraDistance" DOUBLE PRECISION NOT NULL DEFAULT 7,
  "cameraSensitivity" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "language" TEXT NOT NULL DEFAULT 'en',
  "soundEnabled" BOOLEAN NOT NULL DEFAULT true,
  "touchLayout" JSONB,
  CONSTRAINT "PlayerSettings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlayerSettings_playerId_key" ON "PlayerSettings"("playerId");

CREATE TABLE "Vehicle" (
  "id" TEXT NOT NULL,
  "category" "VehicleCategory" NOT NULL,
  "displayName" TEXT NOT NULL,
  "wheelCount" INTEGER NOT NULL,
  "baseConfig" JSONB NOT NULL,
  CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VehicleSkin" (
  "id" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "tier" INTEGER NOT NULL,
  "unlockPrice" INTEGER NOT NULL DEFAULT 0,
  "cosmeticOnly" BOOLEAN NOT NULL DEFAULT true,
  "config" JSONB,
  CONSTRAINT "VehicleSkin_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "VehicleSkin_vehicleId_tier_idx" ON "VehicleSkin"("vehicleId", "tier");

CREATE TABLE "PlayerUnlock" (
  "id" TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "skinId" TEXT NOT NULL,
  "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlayerUnlock_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlayerUnlock_playerId_skinId_key" ON "PlayerUnlock"("playerId", "skinId");

CREATE TABLE "RaceResult" (
  "id" TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "mode" "RaceMode" NOT NULL,
  "status" "RaceStatus" NOT NULL DEFAULT 'VALID',
  "mapId" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "vehicleSkinId" TEXT,
  "laps" INTEGER NOT NULL,
  "finishTimeMs" INTEGER,
  "idempotencyKey" TEXT NOT NULL,
  "weather" TEXT NOT NULL DEFAULT 'clear',
  "gameVersion" TEXT NOT NULL DEFAULT '0.2.0',
  "bestLapMs" INTEGER,
  "position" INTEGER,
  "aiCount" INTEGER NOT NULL DEFAULT 0,
  "difficulty" TEXT,
  "weatherSeed" BIGINT,
  "collisionCount" INTEGER NOT NULL DEFAULT 0,
  "rewardXp" INTEGER NOT NULL DEFAULT 0,
  "rewardRc" INTEGER NOT NULL DEFAULT 0,
  "validation" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RaceResult_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RaceResult_idempotencyKey_key" ON "RaceResult"("idempotencyKey");
CREATE INDEX "RaceResult_playerId_createdAt_idx" ON "RaceResult"("playerId", "createdAt");
CREATE INDEX "RaceResult_mapId_vehicleId_bestLapMs_idx" ON "RaceResult"("mapId", "vehicleId", "bestLapMs");

CREATE TABLE "RcLedger" (
  "id" TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "type" "LedgerType" NOT NULL,
  "amount" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "referenceId" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RcLedger_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RcLedger_idempotencyKey_key" ON "RcLedger"("idempotencyKey");
CREATE INDEX "RcLedger_playerId_createdAt_idx" ON "RcLedger"("playerId", "createdAt");

CREATE TABLE "LeaderboardEntry" (
  "id" TEXT NOT NULL,
  "boardType" TEXT NOT NULL,
  "period" TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "metric" DOUBLE PRECISION NOT NULL,
  "mapId" TEXT,
  "vehicleId" TEXT,
  "configHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeaderboardEntry_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LeaderboardEntry_boardType_period_playerId_mapId_vehicleId_configHash_key" ON "LeaderboardEntry"("boardType", "period", "playerId", "mapId", "vehicleId", "configHash");
CREATE INDEX "LeaderboardEntry_boardType_period_metric_idx" ON "LeaderboardEntry"("boardType", "period", "metric");

CREATE TABLE "Achievement" (
  "id" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "rewardXp" INTEGER NOT NULL DEFAULT 0,
  "rewardRc" INTEGER NOT NULL DEFAULT 0,
  "rewardTitle" TEXT,
  CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlayerAchievement" (
  "id" TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "achievementId" TEXT NOT NULL,
  "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlayerAchievement_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlayerAchievement_playerId_achievementId_key" ON "PlayerAchievement"("playerId", "achievementId");

CREATE TABLE "DailyChallenge" (
  "id" TEXT NOT NULL,
  "challengeKey" TEXT NOT NULL,
  "type" "ChallengeType" NOT NULL,
  "target" INTEGER NOT NULL,
  "rewardXp" INTEGER NOT NULL DEFAULT 0,
  "rewardRc" INTEGER NOT NULL DEFAULT 0,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DailyChallenge_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DailyChallenge_challengeKey_key" ON "DailyChallenge"("challengeKey");

CREATE TABLE "PlayerChallengeProgress" (
  "id" TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "challengeId" TEXT NOT NULL,
  "progress" INTEGER NOT NULL DEFAULT 0,
  "claimedAt" TIMESTAMP(3),
  CONSTRAINT "PlayerChallengeProgress_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlayerChallengeProgress_playerId_challengeId_key" ON "PlayerChallengeProgress"("playerId", "challengeId");

CREATE TABLE "MultiplayerRatingHistory" (
  "id" TEXT NOT NULL,
  "playerId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "delta" INTEGER NOT NULL,
  "matchId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MultiplayerRatingHistory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MultiplayerRatingHistory_playerId_matchId_key" ON "MultiplayerRatingHistory"("playerId", "matchId");
CREATE INDEX "MultiplayerRatingHistory_playerId_createdAt_idx" ON "MultiplayerRatingHistory"("playerId", "createdAt");

ALTER TABLE "Player" ADD CONSTRAINT "Player_selectedSkinId_fkey" FOREIGN KEY ("selectedSkinId") REFERENCES "VehicleSkin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PlayerSettings" ADD CONSTRAINT "PlayerSettings_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VehicleSkin" ADD CONSTRAINT "VehicleSkin_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerUnlock" ADD CONSTRAINT "PlayerUnlock_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerUnlock" ADD CONSTRAINT "PlayerUnlock_skinId_fkey" FOREIGN KEY ("skinId") REFERENCES "VehicleSkin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RaceResult" ADD CONSTRAINT "RaceResult_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RaceResult" ADD CONSTRAINT "RaceResult_vehicleSkinId_fkey" FOREIGN KEY ("vehicleSkinId") REFERENCES "VehicleSkin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RcLedger" ADD CONSTRAINT "RcLedger_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaderboardEntry" ADD CONSTRAINT "LeaderboardEntry_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "Achievement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerChallengeProgress" ADD CONSTRAINT "PlayerChallengeProgress_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerChallengeProgress" ADD CONSTRAINT "PlayerChallengeProgress_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "DailyChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MultiplayerRatingHistory" ADD CONSTRAINT "MultiplayerRatingHistory_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Database-level integrity guards for economy and race summaries.
ALTER TABLE "Player"
  ADD CONSTRAINT "Player_progression_nonnegative_check"
  CHECK ("level" >= 1 AND "xp" >= 0 AND "racingCredits" >= 0 AND "multiplayerRR" >= 0 AND "totalRaces" >= 0 AND "totalWins" >= 0 AND "totalWins" <= "totalRaces");
ALTER TABLE "PlayerSettings"
  ADD CONSTRAINT "PlayerSettings_volume_range_check"
  CHECK ("masterVolume" BETWEEN 0 AND 1 AND "engineVolume" BETWEEN 0 AND 1 AND "effectsVolume" BETWEEN 0 AND 1 AND "musicVolume" BETWEEN 0 AND 1);
ALTER TABLE "Vehicle"
  ADD CONSTRAINT "Vehicle_category_wheels_check"
  CHECK (("category" = 'MOTORCYCLE' AND "wheelCount" = 2) OR ("category" = 'CAR' AND "wheelCount" = 4) OR ("category" = 'BAJAJ' AND "wheelCount" = 3));
ALTER TABLE "VehicleSkin"
  ADD CONSTRAINT "VehicleSkin_tier_price_check"
  CHECK ("tier" BETWEEN 1 AND 5 AND "unlockPrice" BETWEEN 0 AND 1000000);
ALTER TABLE "RaceResult"
  ADD CONSTRAINT "RaceResult_summary_bounds_check"
  CHECK ("laps" IN (1, 3, 5, 10) AND ("finishTimeMs" IS NULL OR "finishTimeMs" BETWEEN 5000 AND 3600000) AND ("bestLapMs" IS NULL OR "bestLapMs" BETWEEN 5000 AND 900000) AND "aiCount" BETWEEN 0 AND 11 AND ("position" IS NULL OR "position" BETWEEN 1 AND "aiCount" + 1) AND ("weatherSeed" IS NULL OR "weatherSeed" BETWEEN 0 AND 4294967295) AND "collisionCount" BETWEEN 0 AND 500 AND "rewardXp" >= 0 AND "rewardRc" >= 0),
  ADD CONSTRAINT "RaceResult_time_trial_rules_check"
  CHECK ("mode" <> 'TIME_TRIAL' OR ("aiCount" = 0 AND ("position" IS NULL OR "position" = 1))),
  ADD CONSTRAINT "RaceResult_pending_no_reward_check"
  CHECK ("status" <> 'PENDING' OR ("rewardXp" = 0 AND "rewardRc" = 0));
ALTER TABLE "RcLedger"
  ADD CONSTRAINT "RcLedger_nonnegative_balance_check"
  CHECK ("balanceAfter" >= 0);
ALTER TABLE "DailyChallenge"
  ADD CONSTRAINT "DailyChallenge_valid_window_check"
  CHECK ("target" > 0 AND "startsAt" < "endsAt" AND "rewardXp" >= 0 AND "rewardRc" >= 0);
