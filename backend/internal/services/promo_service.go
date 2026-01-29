package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// PromoService — CRUD промокодов для хоста.
type PromoService struct {
	repo *repository.PromoRepository
	log  *zap.Logger
}

func NewPromoService(repo *repository.PromoRepository, log *zap.Logger) *PromoService {
	return &PromoService{repo: repo, log: log}
}

// CreatePromoRequest — данные для создания промокода.
type CreatePromoRequest struct {
	Code       string           `json:"code"`
	Type       models.PromoType `json:"type"`
	Value      float64          `json:"value"`
	MaxUses    *int             `json:"max_uses"`
	ValidFrom  string           `json:"valid_from"`
	ValidUntil string           `json:"valid_until"`
	MinNights  int              `json:"min_nights"`
	PropertyID *string          `json:"property_id"`
}

// PromoWithStats — промокод со статистикой.
type PromoWithStats struct {
	*models.PromoCode
	Stats *repository.PromoStats `json:"stats"`
}

// Create создаёт промокод для хоста.
func (s *PromoService) Create(ctx context.Context, hostID string, req *CreatePromoRequest) (*models.PromoCode, error) {
	if req.Code == "" || req.Value <= 0 {
		return nil, fmt.Errorf("code и value обязательны")
	}
	if req.Type != models.PromoPercent && req.Type != models.PromoFixed {
		return nil, fmt.Errorf("неверный тип промокода")
	}

	validFrom := time.Now()
	validUntil := time.Now().AddDate(1, 0, 0) // +1 год по умолчанию

	if req.ValidFrom != "" {
		if t, err := time.Parse("2006-01-02", req.ValidFrom); err == nil {
			validFrom = t
		}
	}
	if req.ValidUntil != "" {
		if t, err := time.Parse("2006-01-02", req.ValidUntil); err == nil {
			validUntil = t
		}
	}

	p := &models.PromoCode{
		HostID:     hostID,
		PropertyID: req.PropertyID,
		Code:       strings.ToUpper(req.Code),
		Type:       req.Type,
		Value:      req.Value,
		MaxUses:    req.MaxUses,
		ValidFrom:  validFrom,
		ValidUntil: validUntil,
		MinNights:  req.MinNights,
	}

	return s.repo.Create(ctx, p)
}

// ListWithStats возвращает промокоды хоста со статистикой.
func (s *PromoService) ListWithStats(ctx context.Context, hostID string) ([]*PromoWithStats, error) {
	promos, err := s.repo.ListByHost(ctx, hostID)
	if err != nil {
		return nil, err
	}

	result := make([]*PromoWithStats, 0, len(promos))
	for _, p := range promos {
		stats, err := s.repo.GetStats(ctx, p.Code, hostID)
		if err != nil {
			s.log.Warn("promo_svc: stats", zap.String("code", p.Code), zap.Error(err))
			stats = &repository.PromoStats{}
		}
		result = append(result, &PromoWithStats{PromoCode: p, Stats: stats})
	}
	return result, nil
}

// Delete удаляет промокод (только создатель).
func (s *PromoService) Delete(ctx context.Context, id, hostID string) error {
	return s.repo.Delete(ctx, id, hostID)
}
