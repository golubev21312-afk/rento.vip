package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/rentfolio/backend/internal/cache"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// CreatePricingRuleInput — входные данные для создания правила.
type CreatePricingRuleInput struct {
	PropertyID  string                 `json:"property_id"`
	Type        models.PricingRuleType `json:"type"`
	ModifierPct float64                `json:"modifier_pct"`
	Conditions  map[string]interface{} `json:"conditions"`
}

// PricingService — бизнес-логика pricing rules.
type PricingService struct {
	repo     *repository.PricingRepository
	propRepo *repository.PropertyRepository
	cache    *cache.Cache
	cfg      *config.Config
	log      *zap.Logger
}

func NewPricingService(
	repo *repository.PricingRepository,
	propRepo *repository.PropertyRepository,
	c *cache.Cache,
	cfg *config.Config,
	log *zap.Logger,
) *PricingService {
	return &PricingService{repo: repo, propRepo: propRepo, cache: c, cfg: cfg, log: log}
}

// CreateRule создаёт правило с проверкой ownership.
func (s *PricingService) CreateRule(ctx context.Context, hostID string, input CreatePricingRuleInput) (*models.PricingRule, error) {
	// Проверяем ownership объекта
	prop, err := s.propRepo.GetByID(ctx, input.PropertyID)
	if err != nil {
		return nil, err
	}
	if prop.HostID != hostID {
		return nil, repository.ErrNotOwner
	}

	// Сериализуем условия
	condJSON, err := json.Marshal(input.Conditions)
	if err != nil {
		return nil, fmt.Errorf("marshal conditions: %w", err)
	}
	if len(condJSON) == 0 {
		condJSON = []byte("{}")
	}

	rule := &models.PricingRule{
		PropertyID:  input.PropertyID,
		Type:        input.Type,
		ModifierPct: input.ModifierPct,
		Conditions:  condJSON,
	}

	created, err := s.repo.Create(ctx, rule)
	if err != nil {
		return nil, err
	}

	// Инвалидируем кэш каталога (цены зависят от правил)
	s.cache.DeleteByPrefix(catalogCachePrefix)

	return created, nil
}

// ListRules возвращает правила объекта (только для хозяина).
func (s *PricingService) ListRules(ctx context.Context, propertyID, hostID string) ([]*models.PricingRule, error) {
	// Проверяем ownership объекта
	prop, err := s.propRepo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if prop.HostID != hostID {
		return nil, repository.ErrNotOwner
	}

	rules, err := s.repo.ListByProperty(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if rules == nil {
		rules = []*models.PricingRule{}
	}
	return rules, nil
}

// DeleteRule удаляет правило с проверкой ownership через JOIN.
func (s *PricingService) DeleteRule(ctx context.Context, id, hostID string) error {
	if err := s.repo.Delete(ctx, id, hostID); err != nil {
		if errors.Is(err, repository.ErrNotOwner) {
			return repository.ErrNotOwner
		}
		return err
	}
	s.cache.DeleteByPrefix(catalogCachePrefix)
	return nil
}
