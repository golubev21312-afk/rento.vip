package db

import (
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/golang-migrate/migrate/v4"
	_ "github.com/golang-migrate/migrate/v4/database/postgres"
	"github.com/golang-migrate/migrate/v4/source/iofs"
	migrations "github.com/rentfolio/backend/migrations"
)

// RunMigrations применяет все pending миграции при старте сервера.
// Использует embedded SQL файлы — не требует внешней папки migrations/.
//
// Обрабатывает три сценария:
//  1. Свежая БД — применяет все миграции (001→016)
//  2. БД уже актуальна — ErrNoChange, всё ок
//  3. БД настроена вручную (таблицы есть, трекер = 0) —
//     синхронизирует трекер до последней версии без повторного SQL
func RunMigrations(dbURL string) error {
	// Windows: PGLOCALEDIR вызывает panic в lib/pq (внутри golang-migrate)
	os.Unsetenv("PGLOCALEDIR")

	src, err := iofs.New(migrations.FS, ".")
	if err != nil {
		return fmt.Errorf("migrate: iofs source: %w", err)
	}

	m, err := migrate.NewWithSourceInstance("iofs", src, dbURL)
	if err != nil {
		return fmt.Errorf("migrate: init: %w", err)
	}
	defer m.Close()

	// Читаем текущее состояние ДО запуска миграций.
	// Это позволяет определить нужна ли принудительная синхронизация.
	v, dirty, vErr := m.Version()
	isNilVersion := errors.Is(vErr, migrate.ErrNilVersion)
	isFreshDB := isNilVersion || v == 0

	// Исправляем dirty state перед запуском (предыдущий запуск упал на полпути).
	// wasDirty запоминаем: если Up() снова упадёт — скорее всего таблицы уже существуют.
	wasDirty := !isNilVersion && dirty
	if wasDirty {
		if forceErr := m.Force(int(v) - 1); forceErr != nil {
			return fmt.Errorf("migrate: fix dirty state at v%d: %w", v, forceErr)
		}
	}

	// Запускаем миграции
	if err := m.Up(); err != nil {
		if errors.Is(err, migrate.ErrNoChange) {
			return nil // БД уже актуальна
		}

		// Два сценария когда Up() падает, но это не ошибка:
		//  1. isFreshDB  — трекер=0, но таблицы созданы вручную
		//  2. wasDirty   — dirty state исправлен, но миграция всё равно падает
		//                  (значит объекты уже существуют из ручного создания)
		// В обоих случаях синхронизируем трекер до последней версии.
		if isFreshDB || wasDirty {
			latest, countErr := latestVersion()
			if countErr != nil {
				return fmt.Errorf("migrate: count versions: %w", countErr)
			}
			// Force записывает latest в schema_migrations без выполнения SQL
			if forceErr := m.Force(latest); forceErr != nil {
				return fmt.Errorf("migrate: sync tracker to v%d: %w", latest, forceErr)
			}
			return nil
		}

		return fmt.Errorf("migrate: up: %w", err)
	}

	return nil
}

// MigrateURL строит postgres URL для golang-migrate из отдельных параметров.
// Формат отличается от pgx DSN — golang-migrate использует lib/pq внутри.
func MigrateURL(host, port, user, password, dbName, sslMode string) string {
	return fmt.Sprintf(
		"postgres://%s:%s@%s:%s/%s?sslmode=%s",
		user, password, host, port, dbName, sslMode,
	)
}

// latestVersion возвращает номер последней миграции по embedded FS.
// Считает файлы вида NNN_name.up.sql и берёт максимальный номер.
func latestVersion() (int, error) {
	entries, err := migrations.FS.ReadDir(".")
	if err != nil {
		return 0, fmt.Errorf("migrate: read embedded FS: %w", err)
	}
	var max int
	for _, e := range entries {
		if strings.HasSuffix(e.Name(), ".up.sql") {
			var n int
			fmt.Sscanf(e.Name(), "%d", &n)
			if n > max {
				max = n
			}
		}
	}
	return max, nil
}
