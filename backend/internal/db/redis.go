package db

import (
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"time"
)

// ErrCacheMiss возвращается когда ключ не найден в кэше или истёк.
var ErrCacheMiss = fmt.Errorf("cache: miss")

// cacheEntry — запись кэша с временем истечения.
type cacheEntry struct {
	data      []byte
	expiresAt time.Time
}

// Cache — потокобезопасный in-memory кэш с TTL.
// Заменяет Redis для временных данных (каталог, курсы валют и т.п.)
// Данные живут только в памяти процесса и сбрасываются при перезапуске.
type Cache struct {
	mu    sync.RWMutex
	items map[string]cacheEntry
}

// NewCache создаёт Cache и запускает фоновую горутину очистки устаревших записей.
func NewCache() *Cache {
	c := &Cache{items: make(map[string]cacheEntry)}
	go c.cleanup()
	return c
}

// SetJSON сериализует value в JSON и сохраняет с TTL.
func (c *Cache) SetJSON(key string, value any, ttl time.Duration) error {
	data, err := json.Marshal(value)
	if err != nil {
		return fmt.Errorf("cache: marshal: %w", err)
	}
	c.mu.Lock()
	c.items[key] = cacheEntry{data: data, expiresAt: time.Now().Add(ttl)}
	c.mu.Unlock()
	return nil
}

// GetJSON читает значение из кэша и десериализует в dest.
// Возвращает ErrCacheMiss если ключ не найден или истёк.
func (c *Cache) GetJSON(key string, dest any) error {
	c.mu.RLock()
	entry, ok := c.items[key]
	c.mu.RUnlock()
	if !ok || time.Now().After(entry.expiresAt) {
		return ErrCacheMiss
	}
	return json.Unmarshal(entry.data, dest)
}

// Delete удаляет ключи по точному совпадению или по префиксу (pattern "prefix:*").
func (c *Cache) Delete(pattern string) {
	prefix := strings.TrimSuffix(pattern, "*")
	c.mu.Lock()
	defer c.mu.Unlock()
	if prefix == pattern {
		// Точное совпадение
		delete(c.items, pattern)
		return
	}
	// По префиксу
	for k := range c.items {
		if strings.HasPrefix(k, prefix) {
			delete(c.items, k)
		}
	}
}

// cleanup периодически удаляет устаревшие записи (каждые 5 минут).
func (c *Cache) cleanup() {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()
	for range ticker.C {
		now := time.Now()
		c.mu.Lock()
		for k, v := range c.items {
			if now.After(v.expiresAt) {
				delete(c.items, k)
			}
		}
		c.mu.Unlock()
	}
}
