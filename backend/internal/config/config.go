package config

import (
	"fmt"
	"strings"
	"time"

	"github.com/spf13/viper"
)

type Config struct {
	App      AppConfig
	DB       DBConfig
	JWT      JWTConfig
	Storage  StorageConfig
	VAPID    VAPIDConfig
	SMTP     SMTPConfig
	Fixer    FixerConfig
	Stripe   StripeConfig
	Frontend string
}

type AppConfig struct {
	Env     string
	Port    string
	BaseURL string
}

type DBConfig struct {
	Host     string
	Port     string
	User     string
	Password string
	Name     string
	SSLMode  string
	PoolMax  int
	PoolMin  int
}

func (c DBConfig) DSN() string {
	return fmt.Sprintf(
		"host=%s port=%s user=%s password=%s dbname=%s sslmode=%s pool_max_conns=%d pool_min_conns=%d",
		c.Host, c.Port, c.User, c.Password, c.Name, c.SSLMode, c.PoolMax, c.PoolMin,
	)
}

type JWTConfig struct {
	Secret     string
	AccessTTL  time.Duration
	RefreshTTL time.Duration
}

type StorageConfig struct {
	Path          string
	MaxUploadSize int64
}

type VAPIDConfig struct {
	PublicKey  string
	PrivateKey string
	Subject    string
}

type SMTPConfig struct {
	Host     string
	Port     int
	User     string
	Password string
	From     string
	FromName string
}

type FixerConfig struct {
	APIKey       string
	BaseCurrency string
}

type StripeConfig struct {
	SecretKey     string
	WebhookSecret string
}

// Load читает .env и env переменные через viper.
// Ищет .env в текущей папке, затем в родительской (монорепо: backend/ запускается из backend/).
func Load() (*Config, error) {
	v := viper.New()
	v.SetConfigType("env")
	v.AutomaticEnv()
	v.SetEnvKeyReplacer(strings.NewReplacer(".", "_"))

	// Пробуем найти .env: сначала рядом с бинарём, потом на уровень выше (корень монорепо)
	envPaths := []string{".env", "../.env"}
	var readErr error
	for _, p := range envPaths {
		v.SetConfigFile(p)
		if err := v.ReadInConfig(); err == nil {
			readErr = nil
			break
		} else {
			readErr = err
		}
	}
	if readErr != nil {
		// В production переменные могут прийти из окружения — не фатально
		// Но если нет ни файла ни env переменных — упадём ниже на required check
		_ = readErr
	}

	// Обязательные переменные
	required := []string{"DB_HOST", "DB_USER", "DB_PASSWORD", "DB_NAME", "JWT_SECRET"}
	for _, key := range required {
		if v.GetString(key) == "" {
			return nil, fmt.Errorf("config: обязательная переменная %s не задана", key)
		}
	}

	accessTTL, err := time.ParseDuration(v.GetString("JWT_ACCESS_TTL"))
	if err != nil {
		accessTTL = 15 * time.Minute
	}
	refreshTTL, err := time.ParseDuration(v.GetString("JWT_REFRESH_TTL"))
	if err != nil {
		refreshTTL = 720 * time.Hour
	}

	cfg := &Config{
		App: AppConfig{
			Env:     v.GetString("APP_ENV"),
			Port:    v.GetString("APP_PORT"),
			BaseURL: v.GetString("APP_BASE_URL"),
		},
		DB: DBConfig{
			Host:     v.GetString("DB_HOST"),
			Port:     v.GetString("DB_PORT"),
			User:     v.GetString("DB_USER"),
			Password: v.GetString("DB_PASSWORD"),
			Name:     v.GetString("DB_NAME"),
			SSLMode:  v.GetString("DB_SSL_MODE"),
			PoolMax:  v.GetInt("DB_POOL_MAX"),
			PoolMin:  v.GetInt("DB_POOL_MIN"),
		},
		JWT: JWTConfig{
			Secret:     v.GetString("JWT_SECRET"),
			AccessTTL:  accessTTL,
			RefreshTTL: refreshTTL,
		},
		Storage: StorageConfig{
			Path:          v.GetString("STORAGE_PATH"),
			MaxUploadSize: v.GetInt64("MAX_UPLOAD_SIZE"),
		},
		VAPID: VAPIDConfig{
			PublicKey:  v.GetString("VAPID_PUBLIC_KEY"),
			PrivateKey: v.GetString("VAPID_PRIVATE_KEY"),
			Subject:    v.GetString("VAPID_SUBJECT"),
		},
		SMTP: SMTPConfig{
			Host:     v.GetString("SMTP_HOST"),
			Port:     v.GetInt("SMTP_PORT"),
			User:     v.GetString("SMTP_USER"),
			Password: v.GetString("SMTP_PASSWORD"),
			From:     v.GetString("SMTP_FROM"),
			FromName: v.GetString("SMTP_FROM_NAME"),
		},
		Fixer: FixerConfig{
			APIKey:       v.GetString("FIXER_API_KEY"),
			BaseCurrency: v.GetString("FIXER_BASE_CURRENCY"),
		},
		Stripe: StripeConfig{
			SecretKey:     v.GetString("STRIPE_SECRET_KEY"),
			WebhookSecret: v.GetString("STRIPE_WEBHOOK_SECRET"),
		},
		Frontend: v.GetString("FRONTEND_URL"),
	}

	// Дефолты
	if cfg.App.Port == "" {
		cfg.App.Port = "8080"
	}
	if cfg.DB.PoolMax == 0 {
		cfg.DB.PoolMax = 20
	}
	if cfg.DB.PoolMin == 0 {
		cfg.DB.PoolMin = 2
	}
	if cfg.Storage.Path == "" {
		cfg.Storage.Path = "./storage/uploads"
	}
	if cfg.Storage.MaxUploadSize == 0 {
		cfg.Storage.MaxUploadSize = 10 * 1024 * 1024 // 10MB
	}

	return cfg, nil
}
