-- OPTIONAL ADMINISTRATIVE migration, ONLY after verifying ownership.
-- 1) Inspect historical record and target identity. No private UUID is needed.
SELECT id, player, character, score, level
FROM scores WHERE game = 'invasion' ORDER BY score DESC, id ASC;
SELECT id, player, character, score, level,
       upper(substr(player_hash, 1, 12)) AS publicId
FROM invasion_records ORDER BY score DESC, id ASC;
-- 2) Do not execute before confirming the new identity and the old record ID.
-- Replace VERIFIED_OLD_ID (integer) and VERIFIED_PUBLIC_TAG (12 hex characters)
-- in all occurrences below. The old table is never modified.
-- The update is limited to a unique public tag and a historical better score.
UPDATE invasion_records AS r
SET (character, score, level) =
    (SELECT s.character, s.score, s.level FROM scores s
     WHERE s.id = VERIFIED_OLD_ID AND s.game = 'invasion'),
    updated_at = CURRENT_TIMESTAMP
WHERE upper(substr(r.player_hash,1,12)) = 'VERIFIED_PUBLIC_TAG'
 AND (SELECT count(*) FROM invasion_records
      WHERE upper(substr(player_hash,1,12)) = 'VERIFIED_PUBLIC_TAG') = 1
 AND EXISTS (SELECT 1 FROM scores s
    WHERE s.id = VERIFIED_OLD_ID AND s.game = 'invasion'
    AND s.character IN ('Aster','Nerea') AND s.score BETWEEN 0 AND 1000000
    AND s.level BETWEEN 1 AND 5
    AND (s.score > r.score OR (s.score = r.score AND s.level > r.level)));
-- 3) Re-run the SELECT from step 1 to confirm the new best.
