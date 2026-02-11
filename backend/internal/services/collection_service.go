package services

import (
	"context"
	"fmt"

	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// CollectionService — бизнес-логика wishlist-коллекций.
type CollectionService struct {
	repo *repository.CollectionRepository
	log  *zap.Logger
}

func NewCollectionService(repo *repository.CollectionRepository, log *zap.Logger) *CollectionService {
	return &CollectionService{repo: repo, log: log}
}

// List возвращает коллекции пользователя.
func (s *CollectionService) List(ctx context.Context, userID string) ([]*models.Collection, error) {
	return s.repo.ListByUser(ctx, userID)
}

// ListPublic возвращает публичные коллекции всех пользователей.
func (s *CollectionService) ListPublic(ctx context.Context, excludeUserID string, limit, offset int) ([]*models.Collection, error) {
	return s.repo.ListPublic(ctx, excludeUserID, limit, offset)
}

// RemoveFromAllCollections удаляет объект из всех коллекций пользователя.
func (s *CollectionService) RemoveFromAllCollections(ctx context.Context, userID, propertyID string) error {
	return s.repo.RemoveFromAllCollections(ctx, userID, propertyID)
}

// GetCollectionIDsForProperty возвращает id коллекций пользователя, содержащих объект.
func (s *CollectionService) GetCollectionIDsForProperty(ctx context.Context, userID, propertyID string) ([]string, error) {
	return s.repo.GetCollectionIDsForProperty(ctx, userID, propertyID)
}

// GetSavedPropertyIDs возвращает все property_id сохранённые пользователем.
func (s *CollectionService) GetSavedPropertyIDs(ctx context.Context, userID string) ([]string, error) {
	return s.repo.GetAllSavedPropertyIDs(ctx, userID)
}

// Create создаёт новую коллекцию.
func (s *CollectionService) Create(ctx context.Context, userID, name string, isPublic bool) (*models.Collection, error) {
	c := &models.Collection{
		UserID:   userID,
		Name:     name,
		IsPublic: isPublic,
	}
	return s.repo.Create(ctx, c)
}

// Update обновляет коллекцию (только владелец).
func (s *CollectionService) Update(ctx context.Context, id, userID, name string, isPublic bool) (*models.Collection, error) {
	return s.repo.Update(ctx, id, userID, name, isPublic)
}

// Delete удаляет коллекцию (только владелец).
func (s *CollectionService) Delete(ctx context.Context, id, userID string) error {
	return s.repo.Delete(ctx, id, userID)
}

// AddItem добавляет объект в коллекцию.
func (s *CollectionService) AddItem(ctx context.Context, collectionID, userID, propertyID string) error {
	if err := s.repo.AddItem(ctx, collectionID, userID, propertyID); err != nil {
		return fmt.Errorf("coll_svc: add item: %w", err)
	}
	return nil
}

// RemoveItem удаляет объект из коллекции.
func (s *CollectionService) RemoveItem(ctx context.Context, collectionID, userID, propertyID string) error {
	return s.repo.RemoveItem(ctx, collectionID, userID, propertyID)
}

// GetShared возвращает публичную коллекцию с объектами.
func (s *CollectionService) GetShared(ctx context.Context, token string) (*models.Collection, []*models.Property, error) {
	c, err := s.repo.GetByShareToken(ctx, token)
	if err != nil {
		return nil, nil, err
	}
	props, err := s.repo.GetItemsWithProperties(ctx, c.ID)
	if err != nil {
		s.log.Warn("coll_svc: shared items", zap.Error(err))
	}
	return c, props, nil
}

// GetWithItems возвращает коллекцию с объектами (только владелец).
func (s *CollectionService) GetWithItems(ctx context.Context, id, userID string) (*models.Collection, []*models.Property, error) {
	c, err := s.repo.GetByID(ctx, id, userID)
	if err != nil {
		return nil, nil, err
	}
	props, err := s.repo.GetItemsWithProperties(ctx, c.ID)
	if err != nil {
		s.log.Warn("coll_svc: items", zap.Error(err))
	}
	return c, props, nil
}
