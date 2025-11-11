# RentFolio Backend Makefile
# Использование: make <target>

.PHONY: help dev build test lint migrate-up migrate-down migrate-status migrate-create seed-demo seed-reset clean

# ── Переменные ────────────────────────────────────────────────
BINARY=./bin/server
MIGRATION_DIR=./migrations
DB_URL=$(shell grep DB_URL .env 2>/dev/null | cut -d= -f2 || echo "postgres://rentfolio:secret@localhost:5432/rentfolio?sslmode=disable")

# ── Help ──────────────────────────────────────────────────────
help: ## Показать список команд
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# ── Development ───────────────────────────────────────────────
dev: ## Запустить с hot reload (air)
	air -c .air.toml

build: ## Собрать бинарник
	@mkdir -p bin
	go build -ldflags="-s -w" -o $(BINARY) ./cmd/server
	@echo "✓ Собрано: $(BINARY)"

# ── Tests ─────────────────────────────────────────────────────
test: ## Запустить тесты с race detector
	go test -race -cover ./...

test-verbose: ## Тесты с подробным выводом
	go test -race -v -cover ./...

# ── Lint ──────────────────────────────────────────────────────
lint: ## Запустить golangci-lint
	golangci-lint run ./...

vet: ## go vet
	go vet ./...

# ── Migrations ────────────────────────────────────────────────
# unset PGLOCALEDIR — убирает системную переменную PostgreSQL на Windows,
# которая вызывает panic в lib/pq (используется внутри golang-migrate)
migrate-up: ## Применить все миграции
	unset PGLOCALEDIR; cd scripts/migrate && go run main.go up

migrate-down: ## Откатить N миграций (make migrate-down N=1)
	unset PGLOCALEDIR; cd scripts/migrate && go run main.go down $(N)

migrate-status: ## Статус миграций
	unset PGLOCALEDIR; cd scripts/migrate && go run main.go status

migrate-create: ## Создать миграцию (make migrate-create NAME=add_index)
	unset PGLOCALEDIR; cd scripts/migrate && go run main.go create $(NAME)

# ── Deps ──────────────────────────────────────────────────────
deps: ## Скачать зависимости
	go mod download
	go mod tidy

# ── Clean ─────────────────────────────────────────────────────
clean: ## Удалить артефакты сборки
	rm -rf bin/ tmp/

# ── Seeds (демонстрационные данные) ───────────────────────────
seed-demo: ## Применить демо-данные (15 объектов, 7 юзеров)
	unset PGLOCALEDIR; psql "$(DB_URL)" -f seeds/demo.sql
	@echo "✓ Демо-данные загружены. Пароль для всех: password123"

seed-reset: ## Удалить демо-данные
	unset PGLOCALEDIR; psql "$(DB_URL)" -c "DELETE FROM pricing_rules WHERE id LIKE 'c0000001%'; DELETE FROM properties WHERE id LIKE 'b0000001%'; DELETE FROM users WHERE email LIKE '%@demo.rentfolio';"
	@echo "✓ Демо-данные удалены"

# ── VAPID ─────────────────────────────────────────────────────
vapid-keys: ## Сгенерировать VAPID ключи для Web Push
	go run ./pkg/vapid/cmd/main.go
