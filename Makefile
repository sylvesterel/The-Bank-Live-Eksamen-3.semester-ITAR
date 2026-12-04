.PHONY: up down reset logs migrate test lint

up:
	docker compose up -d --build --wait

down:
	docker compose down

reset:
	docker compose down -v

logs:
	docker compose logs -f

migrate:
	docker compose exec backend npm run migrate

test:
	docker compose exec backend npm test

lint:
	docker run --rm -v "$(CURDIR)":/app -w /app node:26-alpine sh -c "npm ci && npx eslint ."
