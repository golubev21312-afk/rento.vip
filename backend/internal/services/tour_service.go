package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"

	"github.com/google/uuid"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// Ошибки сервиса туров.
var (
	ErrTourNotFound     = errors.New("тур не найден")
	ErrInvalidPanorama  = errors.New("изображение должно быть в формате equirectangular (соотношение 2:1)")
	ErrPanoramaTooSmall = errors.New("минимальная ширина панорамы — 2048 пикселей")
	ErrNoTour           = errors.New("у объекта нет тура")
)

// TourService — бизнес-логика 360° туров.
type TourService struct {
	tourRepo *repository.TourRepository
	propRepo *repository.PropertyRepository
	cfg      *config.Config
	log      *zap.Logger
}

func NewTourService(
	tourRepo *repository.TourRepository,
	propRepo *repository.PropertyRepository,
	cfg *config.Config,
	log *zap.Logger,
) *TourService {
	return &TourService{tourRepo: tourRepo, propRepo: propRepo, cfg: cfg, log: log}
}

// Get возвращает тур объекта (публичный).
func (s *TourService) Get(ctx context.Context, propertyID string) (*models.VirtualTour, error) {
	return s.tourRepo.GetByPropertyID(ctx, propertyID)
}

// Upload загружает equirectangular фото и создаёт/обновляет тур.
func (s *TourService) Upload(
	ctx context.Context,
	propertyID, hostID string,
	file multipart.File,
	header *multipart.FileHeader,
) (*models.VirtualTour, error) {
	// Проверяем ownership
	prop, err := s.propRepo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if prop.HostID != hostID {
		return nil, repository.ErrNotOwner
	}

	// Проверка размера
	if header.Size > s.cfg.Storage.MaxUploadSize {
		return nil, ErrFileTooLarge
	}

	// Формируем путь для сохранения — принимаем любой формат изображения
	ext := strings.ToLower(filepath.Ext(header.Filename))
	if ext == "" {
		ext = ".jpg"
	}
	fileName := uuid.New().String() + ext
	toursDir := filepath.Join(s.cfg.Storage.Path, "tours")
	if err := os.MkdirAll(toursDir, 0755); err != nil {
		return nil, fmt.Errorf("создание директории туров: %w", err)
	}
	destPath := filepath.Join(toursDir, fileName)

	// Сохраняем файл
	destFile, err := os.Create(destPath)
	if err != nil {
		return nil, fmt.Errorf("создание файла тура: %w", err)
	}
	defer destFile.Close()

	// Перемотать file обратно перед копированием
	if seeker, ok := file.(interface{ Seek(int64, int) (int64, error) }); ok {
		if _, err := seeker.Seek(0, 0); err != nil {
			return nil, fmt.Errorf("seek file: %w", err)
		}
	}

	buf := make([]byte, 32*1024)
	for {
		n, readErr := file.Read(buf)
		if n > 0 {
			if _, writeErr := destFile.Write(buf[:n]); writeErr != nil {
				return nil, fmt.Errorf("запись файла тура: %w", writeErr)
			}
		}
		if readErr != nil {
			break
		}
	}

	photoURL := "/uploads/tours/" + fileName
	return s.tourRepo.Upsert(ctx, propertyID, photoURL)
}

// UpdateHotspots обновляет hotspots тура.
func (s *TourService) UpdateHotspots(
	ctx context.Context,
	propertyID, hostID string,
	hotspots []models.TourHotspot,
) (*models.VirtualTour, error) {
	// Проверяем ownership
	prop, err := s.propRepo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if prop.HostID != hostID {
		return nil, repository.ErrNotOwner
	}

	// Сериализуем hotspots в JSON
	data, err := json.Marshal(hotspots)
	if err != nil {
		return nil, fmt.Errorf("marshal hotspots: %w", err)
	}

	tour, err := s.tourRepo.UpdateHotspots(ctx, propertyID, data)
	if err != nil {
		return nil, err
	}
	return tour, nil
}

// Toggle включает/выключает тур.
func (s *TourService) Toggle(ctx context.Context, propertyID, hostID string, enabled bool) (*models.VirtualTour, error) {
	// Проверяем ownership
	prop, err := s.propRepo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if prop.HostID != hostID {
		return nil, repository.ErrNotOwner
	}

	return s.tourRepo.Toggle(ctx, propertyID, enabled)
}

// Delete удаляет тур и файл.
func (s *TourService) Delete(ctx context.Context, propertyID, hostID string) error {
	// Проверяем ownership
	prop, err := s.propRepo.GetByID(ctx, propertyID)
	if err != nil {
		return err
	}
	if prop.HostID != hostID {
		return repository.ErrNotOwner
	}

	// Получаем тур для удаления файла
	tour, err := s.tourRepo.GetByPropertyID(ctx, propertyID)
	if err != nil {
		return err
	}
	if tour == nil {
		return ErrNoTour
	}

	// Удаляем запись из БД
	if err := s.tourRepo.Delete(ctx, propertyID); err != nil {
		return err
	}

	// Удаляем файл (не критично если не удалится)
	if tour.PhotoURL != "" {
		filePath := filepath.Join(s.cfg.Storage.Path, strings.TrimPrefix(tour.PhotoURL, "/uploads/"))
		_ = os.Remove(filePath)
	}

	return nil
}
