-- Ejecutar en olimpo-db antes de publicar el nuevo endpoint. No toca el ranking.
CREATE TABLE IF NOT EXISTS invasion_profile_runs (
 player_hash TEXT NOT NULL CHECK(length(player_hash)=64),
 run_hash TEXT NOT NULL CHECK(length(run_hash)=64),
 character TEXT NOT NULL CHECK(character IN ('Aster','Nerea')),
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 7810),
 phase INTEGER NOT NULL CHECK(phase BETWEEN 1 AND 5),
 phases INTEGER NOT NULL CHECK(phases BETWEEN 0 AND 5),
 soldiers INTEGER NOT NULL CHECK(soldiers BETWEEN 0 AND 220),
 bronze INTEGER NOT NULL CHECK(bronze BETWEEN 0 AND 220),
 silver INTEGER NOT NULL CHECK(silver BETWEEN 0 AND 220),
 bosses INTEGER NOT NULL CHECK(bosses BETWEEN 0 AND 5),
 victory INTEGER NOT NULL CHECK(victory IN (0,1)),
 revived INTEGER NOT NULL CHECK(revived IN (0,1)),
 health INTEGER NOT NULL CHECK(health BETWEEN 0 AND 100),
 xp INTEGER NOT NULL CHECK(xp BETWEEN 0 AND 1000),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(player_hash,run_hash)
);
CREATE TABLE IF NOT EXISTS invasion_profiles (
 player_hash TEXT PRIMARY KEY CHECK(length(player_hash)=64),
 xp INTEGER NOT NULL DEFAULT 0,
 runs INTEGER NOT NULL DEFAULT 0,
 victories INTEGER NOT NULL DEFAULT 0,
 phases INTEGER NOT NULL DEFAULT 0,
 soldiers INTEGER NOT NULL DEFAULT 0,
 bronze INTEGER NOT NULL DEFAULT 0,
 silver INTEGER NOT NULL DEFAULT 0,
 bosses INTEGER NOT NULL DEFAULT 0,
 best_score INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Accumulate only on a NEW run. Duplicate retries do not fire the trigger.
CREATE TRIGGER IF NOT EXISTS invasion_profile_accumulate
AFTER INSERT ON invasion_profile_runs BEGIN
 INSERT INTO invasion_profiles(player_hash,xp,runs,victories,phases,soldiers,bronze,silver,bosses,best_score)
 VALUES(NEW.player_hash,NEW.xp,1,NEW.victory,NEW.phases,NEW.soldiers,NEW.bronze,NEW.silver,NEW.bosses,NEW.score)
 ON CONFLICT(player_hash) DO UPDATE SET xp=xp+excluded.xp,runs=runs+1,
 victories=victories+excluded.victories,phases=phases+excluded.phases,
 soldiers=soldiers+excluded.soldiers,bronze=bronze+excluded.bronze,silver=silver+excluded.silver,
 bosses=bosses+excluded.bosses,best_score=MAX(best_score,excluded.best_score),updated_at=CURRENT_TIMESTAMP;
END;
