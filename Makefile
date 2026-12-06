.PHONY: up down reset clear-db logs migrate test lint

up:
	docker compose up -d --build --wait

down:
	docker compose down

reset:
	docker compose down -v

clear-db:
	docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"' < db/clear.sql

logs:
	docker compose logs -f

migrate:
	docker compose exec backend npm run migrate

test:
	docker compose exec backend npm test

lint:
	docker run --rm -v "$(CURDIR)":/app -w /app node:26-alpine sh -c "npm ci && npx eslint ."
