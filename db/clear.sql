-- Tømmer alle tabeller undtagen brugere, sessioner og opslagsdata.
-- Nye tabeller ryddes automatisk; tilføj dem her, hvis de skal overleve.
-- Uden CASCADE: peger en bevaret tabel på en ryddet, fejler det i stedet for at slette brugere.
DO $$
BEGIN
  EXECUTE (
    SELECT 'TRUNCATE ' || string_agg(format('%I', tablename), ', ') || ' RESTART IDENTITY'
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN (
        'app_user', 'employee', 'freelancer', 'session', 'login_code', 'security_event',
        'role', 'security_event_type', 'show_field', 'app_setting', 'schema_migrations'
      )
  );
END $$;
