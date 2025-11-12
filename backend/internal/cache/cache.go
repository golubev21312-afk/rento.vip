package cache

import (
	"strings"
	"sync"
	"time"
)

// entry — запись кэша с временем истечения.
type entry struct {
	value     any
	expiresAt time.Time
}

// Cache — потокобезопасный in-memory TTL-кэш.
// Заменяет Redis для кэширования каталога объектов и результатов.
type Cache struct {
	mu   sync.RWMutex
	data map[string]entry
}

// New создаёт новый кэш.
func New() *Cache {
	return &Cache{data: make(map[string]entry)}
}

// Set сохраняет значение с TTL.
func (c *Cache) Set(key string, value any, ttl time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.data[key] = entry{value: value, expiresAt: time.Now().Add(ttl)}
}

// Get возвращает значение, если оно существует и не истекло.
func (c *Cache) Get(key string) (any, bool) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	e, ok := c.data[key]
	if !ok || time.Now().After(e.expiresAt) {
		return nil, false
	}
	return e.value, true
}

// Delete удаляет запись по ключу. Вызывается при мутациях (create/patch/delete).
func (c *Cache) Delete(key string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.data, key)
}

// DeleteByPrefix удаляет все записи с данным префиксом ключа.
// Используется для инвалидации всего каталога при любой мутации.
func (c *Cache) DeleteByPrefix(prefix string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	for k := range c.data {
		if strings.HasPrefix(k, prefix) {
			delete(c.data, k)
		}
	}
}

// StartCleanup запускает фоновую горутину, которая удаляет истёкшие записи.
func (c *Cache) StartCleanup(interval time.Duration) {
	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		for range ticker.C {
			c.cleanup()
		}
	}()
}

// cleanup удаляет все истёкшие записи.
func (c *Cache) cleanup() {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := time.Now()
	for k, e := range c.data {
		if now.After(e.expiresAt) {
			delete(c.data, k)
		}
	}
}
