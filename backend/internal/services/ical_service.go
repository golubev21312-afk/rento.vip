package services

import (
	"context"
	"fmt"
	"time"

	"github.com/rentfolio/backend/internal/ical"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// ICalService — бизнес-логика iCal экспорта и синхронизации.
type ICalService struct {
	icalRepo *repository.ICalRepository
	propRepo *repository.PropertyRepository
	log      *zap.Logger
}

func NewICalService(
	icalRepo *repository.ICalRepository,
	propRepo *repository.PropertyRepository,
	log *zap.Logger,
) *ICalService {
	return &ICalService{icalRepo: icalRepo, propRepo: propRepo, log: log}
}

// Export генерирует .ics файл для объекта.
func (s *ICalService) Export(ctx context.Context, propertyID string) ([]byte, error) {
	return ical.Export(ctx, propertyID, s.propRepo)
}

// AddSync добавляет URL синхронизации.
func (s *ICalService) AddSync(
	ctx context.Context,
	hostID, propertyID, name, url string,
	intervalHours int,
) (*models.ICalSync, error) {
	// Проверяем ownership
	prop, err := s.propRepo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if prop.HostID != hostID {
		return nil, repository.ErrNotOwner
	}

	if intervalHours <= 0 {
		intervalHours = 6
	}

	sync := &models.ICalSync{
		PropertyID:        propertyID,
		Name:              name,
		URL:               url,
		SyncIntervalHours: intervalHours,
		Enabled:           true,
	}

	created, err := s.icalRepo.CreateSync(ctx, sync)
	if err != nil {
		return nil, fmt.Errorf("ical svc: add sync: %w", err)
	}

	// Немедленно запускаем первичную синхронизацию
	go func() {
		bgCtx := context.Background()
		if err := s.runSync(bgCtx, created); err != nil {
			s.log.Error("ical initial sync", zap.String("sync_id", created.ID), zap.Error(err))
		}
	}()

	return created, nil
}

// ListSyncs возвращает синхронизации объекта (только для хозяина).
func (s *ICalService) ListSyncs(ctx context.Context, propertyID, hostID string) ([]*models.ICalSync, error) {
	prop, err := s.propRepo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if prop.HostID != hostID {
		return nil, repository.ErrNotOwner
	}

	syncs, err := s.icalRepo.ListSyncs(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if syncs == nil {
		syncs = []*models.ICalSync{}
	}
	return syncs, nil
}

// TriggerSync запускает синхронизацию вручную.
func (s *ICalService) TriggerSync(ctx context.Context, syncID, hostID string) error {
	sync, err := s.icalRepo.GetByID(ctx, syncID)
	if err != nil {
		return err
	}

	// Проверяем ownership
	prop, err := s.propRepo.GetByID(ctx, sync.PropertyID)
	if err != nil {
		return err
	}
	if prop.HostID != hostID {
		return repository.ErrNotOwner
	}

	return s.runSync(ctx, sync)
}

// DeleteSync удаляет синхронизацию.
func (s *ICalService) DeleteSync(ctx context.Context, id, hostID string) error {
	return s.icalRepo.DeleteSync(ctx, id, hostID)
}

// RunSyncCron запускает фоновую синхронизацию по расписанию.
func (s *ICalService) RunSyncCron(ctx context.Context, interval time.Duration) {
	s.log.Info("ical cron started", zap.Duration("interval", interval))
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			s.log.Info("ical cron stopped")
			return
		case <-ticker.C:
			s.runDueSyncs(ctx)
		}
	}
}

// runDueSyncs запускает все просроченные синхронизации.
func (s *ICalService) runDueSyncs(ctx context.Context) {
	syncs, err := s.icalRepo.GetDueSyncs(ctx)
	if err != nil {
		s.log.Error("ical cron: get due syncs", zap.Error(err))
		return
	}

	for _, sync := range syncs {
		if err := s.runSync(ctx, sync); err != nil {
			s.log.Error("ical cron: sync failed",
				zap.String("sync_id", sync.ID),
				zap.String("property_id", sync.PropertyID),
				zap.Error(err),
			)
		}
	}
}

// runSync выполняет одну синхронизацию.
func (s *ICalService) runSync(ctx context.Context, sync *models.ICalSync) error {
	s.log.Info("ical sync start",
		zap.String("sync_id", sync.ID),
		zap.String("url", sync.URL),
	)

	if err := ical.ImportURL(ctx, sync.PropertyID, sync.URL, s.icalRepo); err != nil {
		return fmt.Errorf("ical sync %s: %w", sync.ID, err)
	}

	if err := s.icalRepo.UpdateLastSynced(ctx, sync.ID); err != nil {
		s.log.Error("ical sync: update last synced", zap.Error(err))
	}

	s.log.Info("ical sync done", zap.String("sync_id", sync.ID))
	return nil
}
