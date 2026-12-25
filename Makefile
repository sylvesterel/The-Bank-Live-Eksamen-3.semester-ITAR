.PHONY: up down reset clear-db baseline forsvar logs migrate test lint

# Lokale udviklingsværdier, skrives kun hvis .env mangler, så en klon starter med `make up` alene
.env:
	@printf '%s\n' \
	  'POSTGRES_USER=backoffice' \
	  'POSTGRES_PASSWORD=backoffice' \
	  'POSTGRES_DB=backoffice' \
	  "LOGIN_CODE_SECRET=$$(openssl rand -hex 32)" \
	  'INITIAL_ADMIN_EMAIL=admin@thebackoffice.local' \
	  'INITIAL_ADMIN_NAME=Admin' > $@
	@echo "Skrev .env med lokale udviklingsværdier"

up: .env
	docker compose up -d --build --wait

down:
	docker compose down

reset:
	docker compose down -v

clear-db:
	docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"' < db/clear.sql

# Showcase: last week's round run through with the test data in backend/baseline, so this week starts fresh
baseline: clear-db
	docker compose run --rm --no-deps -v "$(CURDIR)/backend/baseline:/app/baseline:ro" backend node baseline/seed.js

# Forsvaret: baseline, det falske SystemOne sat tilbage til samme data, og den automatiske drift slået til
forsvar: baseline
	docker compose restart systemone
	docker compose exec -T backend node baseline/automatic.js

logs:
	docker compose logs -f

migrate:
	docker compose exec backend npm run migrate

test:
	docker compose exec backend npm test

lint:
	docker run --rm -v "$(CURDIR)":/app -w /app node:26-alpine sh -c "npm ci && npx eslint ."
