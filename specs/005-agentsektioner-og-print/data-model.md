# Data Model: Afsendelse per agent, print af tourplan og overtag tjek-up

## Migration `021_checkup_takeover.sql`

```sql
ALTER TABLE show_change ADD COLUMN checkup_by bigint NULL REFERENCES app_user(id) ON DELETE SET NULL;

INSERT INTO security_event_type (id, key) VALUES (38, 'checkup_taken_over');
```

## Afledte værdier

- **Klar til agenten** (uændret regel, nu ét fragment): artistens åbne ændringer i runden er alle godkendt af koordinatoren, og mindst én er ikke sendt.
- **Tjek-up'ens ansvarlige**: den, der overtog (`checkup_by` på en af de åbne, sendte ændringer, hvis aktiv), ellers artistens aktive agent, ellers ingen ("uden agent").
- **Overtaget i runden** (`checkupBy`): den, der overtog en af rundens sendte ændringer. Står også efter godkendelsen.
