package db

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/rentfolio/backend/internal/config"
)

// Pool — глобальный пул соединений PostgreSQL.
type Pool struct {
	*pgxpool.Pool
}

// New создаёт pgxpool с retry-логикой и проверкой ping.
func New(ctx context.Context, cfg config.DBConfig) (*Pool, error) {
	poolCfg, err := pgxpool.ParseConfig(cfg.DSN())
	if err != nil {
		return nil, fmt.Errorf("db: parse config: %w", err)
	}

	poolCfg.MaxConns = int32(cfg.PoolMax)
	poolCfg.MinConns = int32(cfg.PoolMin)
	poolCfg.MaxConnLifetime = time.Hour
	poolCfg.MaxConnIdleTime = 30 * time.Minute
	poolCfg.HealthCheckPeriod = time.Minute

	// Retry при старте (PostgreSQL может ещё не быть готов)
	var pool *pgxpool.Pool
	for attempt := 1; attempt <= 5; attempt++ {
		pool, err = pgxpool.NewWithConfig(ctx, poolCfg)
		if err == nil {
			if pingErr := pool.Ping(ctx); pingErr == nil {
				break
			} else {
				pool.Close()
				err = pingErr
			}
		}
		if attempt < 5 {
			time.Sleep(time.Duration(attempt) * 2 * time.Second)
		}
	}
	if err != nil {
		return nil, fmt.Errorf("db: connect after retries: %w", err)
	}

	return &Pool{pool}, nil
}

// WithTx выполняет fn внутри транзакции. Rollback при ошибке или панике.
func (p *Pool) WithTx(ctx context.Context, fn func(tx pgx.Tx) error) error {
	tx, err := p.Begin(ctx)
	if err != nil {
		return fmt.Errorf("db: begin tx: %w", err)
	}

	defer func() {
		if r := recover(); r != nil {
			_ = tx.Rollback(ctx)
			panic(r)
		}
	}()

	if err := fn(tx); err != nil {
		_ = tx.Rollback(ctx)
		return err
	}

	return tx.Commit(ctx)
}

// QueryRows выполняет SELECT и возвращает pgx.Rows. Caller обязан вызвать rows.Close().
func (p *Pool) QueryRows(ctx context.Context, sql string, args ...any) (pgx.Rows, error) {
	rows, err := p.Query(ctx, sql, args...)
	if err != nil {
		return nil, fmt.Errorf("db: query: %w", err)
	}
	return rows, nil
}

// QueryRow выполняет SELECT и возвращает pgx.Row.
func (p *Pool) QueryRow(ctx context.Context, sql string, args ...any) pgx.Row {
	return p.Pool.QueryRow(ctx, sql, args...)
}

// Blacklist добавляет JWT JTI в таблицу jwt_blacklist до его истечения.
// Вызывается при logout и при refresh-rotation для отзыва старого access-токена.
func (p *Pool) Blacklist(ctx context.Context, jti string, expiresAt time.Time) error {
	_, err := p.Exec(ctx,
		`INSERT INTO jwt_blacklist (jti, expires_at) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
		jti, expiresAt,
	)
	return err
}

// IsBlacklisted проверяет, находится ли JTI в blacklist и ещё не истёк.
// При ошибке БД возвращает false — безопасный дефолт для availability.
func (p *Pool) IsBlacklisted(ctx context.Context, jti string) bool {
	var exists bool
	_ = p.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM jwt_blacklist WHERE jti = $1 AND expires_at > NOW())`,
		jti,
	).Scan(&exists)
	return exists
}
