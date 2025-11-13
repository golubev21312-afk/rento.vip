package main

import (
	"fmt"
	"os"
	"strconv"

	"github.com/golang-migrate/migrate/v4"
	_ "github.com/golang-migrate/migrate/v4/database/postgres"
	_ "github.com/golang-migrate/migrate/v4/source/file"
	"github.com/spf13/viper"
)

func main() {
	if len(os.Args) < 2 {
		usage()
		os.Exit(1)
	}

	// Загружаем .env
	viper.SetConfigFile("../../.env")
	viper.SetConfigType("env")
	viper.AutomaticEnv()
	_ = viper.ReadInConfig()

	dbURL := buildDBURL()
	m, err := migrate.New("file://../../migrations", dbURL)
	if err != nil {
		fmt.Printf("migrate: init error: %v\n", err)
		os.Exit(1)
	}
	defer m.Close()

	cmd := os.Args[1]
	switch cmd {
	case "up":
		if err := m.Up(); err != nil && err != migrate.ErrNoChange {
			fmt.Printf("migrate up: %v\n", err)
			os.Exit(1)
		}
		fmt.Println("✓ Миграции применены")

	case "down":
		n := 1
		if len(os.Args) > 2 {
			n, _ = strconv.Atoi(os.Args[2])
		}
		if err := m.Steps(-n); err != nil && err != migrate.ErrNoChange {
			fmt.Printf("migrate down: %v\n", err)
			os.Exit(1)
		}
		fmt.Printf("✓ Откатано %d миграций\n", n)

	case "status":
		version, dirty, err := m.Version()
		if err != nil && err != migrate.ErrNilVersion {
			fmt.Printf("migrate status: %v\n", err)
			os.Exit(1)
		}
		fmt.Printf("Версия: %d | Dirty: %v\n", version, dirty)

	case "create":
		if len(os.Args) < 3 {
			fmt.Println("Использование: migrate create <name>")
			os.Exit(1)
		}
		name := os.Args[2]
		// Определяем следующий номер
		files, _ := os.ReadDir("../../migrations")
		next := len(files)/2 + 1
		for _, f := range []string{
			fmt.Sprintf("../../migrations/%03d_%s.up.sql", next, name),
			fmt.Sprintf("../../migrations/%03d_%s.down.sql", next, name),
		} {
			if err := os.WriteFile(f, []byte("-- TODO\n"), 0644); err != nil {
				fmt.Printf("create: %v\n", err)
				os.Exit(1)
			}
			fmt.Printf("✓ Создан: %s\n", f)
		}

	default:
		usage()
		os.Exit(1)
	}
}

func buildDBURL() string {
	return fmt.Sprintf(
		"postgres://%s:%s@%s:%s/%s?sslmode=%s",
		viper.GetString("DB_USER"),
		viper.GetString("DB_PASSWORD"),
		viper.GetString("DB_HOST"),
		viper.GetString("DB_PORT"),
		viper.GetString("DB_NAME"),
		viper.GetString("DB_SSL_MODE"),
	)
}

func usage() {
	fmt.Println("Использование: migrate <up|down [N]|status|create <name>>")
}
