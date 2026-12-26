-- 1. Rows written before 2026-06-16 stored the phone in readable or partly readable
-- formats. An erasure looks for the 64-character keyed hash, so it missed them.
-- Data only: the schema does not change.

-- Keep the event and its date; drop the number and the free text.
UPDATE "AuditLog"
SET "targetPhone" = 'legacy',
    "metadata" = CASE
      WHEN jsonb_typeof("metadata") = 'object'
        THEN "metadata" - 'name' - 'displayName' - 'note' - 'reason'
      ELSE NULL
    END
WHERE length("targetPhone") <> 64 AND "targetPhone" <> 'anonymous';

-- 2. Until December 2026 an erasure left names in the earlier rows of the same
-- phone. Finish it for the people who already asked.
UPDATE "AuditLog" AS entry
SET "metadata" = entry."metadata" - 'name' - 'displayName' - 'note' - 'reason'
WHERE jsonb_typeof(entry."metadata") = 'object'
  AND entry."targetPhone" NOT IN ('legacy', 'anonymous')
  AND EXISTS (
    SELECT 1 FROM "AuditLog" AS erasure
    WHERE erasure."targetPhone" = entry."targetPhone"
      AND erasure."action" IN ('user_reset_soft', 'user_reset_full', 'profile_erased')
      AND erasure."createdAt" >= entry."createdAt"
  );

-- 3. Undelivered replies hold message text and are only kept for debugging.
DELETE FROM "FailedMessage" WHERE length("phoneNumber") <> 64;
