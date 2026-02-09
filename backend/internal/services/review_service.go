package services

import (
	"context"
	"errors"
	"fmt"

	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// ReviewService — бизнес-логика отзывов.
type ReviewService struct {
	reviewRepo  *repository.ReviewRepository
	bookingRepo *repository.BookingRepository
	log         *zap.Logger
}

func NewReviewService(
	reviewRepo *repository.ReviewRepository,
	bookingRepo *repository.BookingRepository,
	log *zap.Logger,
) *ReviewService {
	return &ReviewService{
		reviewRepo:  reviewRepo,
		bookingRepo: bookingRepo,
		log:         log,
	}
}

// CreateReviewRequest — входные данные для создания отзыва.
type CreateReviewRequest struct {
	BookingID     string `json:"booking_id"`
	Rating        int    `json:"rating"`
	Cleanliness   int    `json:"cleanliness"`
	LocationScore int    `json:"location_score"`
	ValueScore    int    `json:"value_score"`
	Body          string `json:"body"`
}

// Create создаёт отзыв после проверки статуса брони и отсутствия дубля.
func (s *ReviewService) Create(ctx context.Context, guestID string, req *CreateReviewRequest) (*models.Review, error) {
	// Проверяем бронирование
	booking, err := s.bookingRepo.GetByID(ctx, req.BookingID)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return nil, fmt.Errorf("бронирование не найдено")
		}
		return nil, fmt.Errorf("review_svc: get booking: %w", err)
	}

	// Только гость может оставить отзыв
	if booking.GuestID != guestID {
		return nil, repository.ErrNotOwner
	}

	// Только после completed
	if booking.Status != models.BookingCompleted {
		return nil, repository.ErrBookingNotCompleted
	}

	// Проверяем дубль
	existing, err := s.reviewRepo.GetByBooking(ctx, req.BookingID)
	if err != nil {
		return nil, fmt.Errorf("review_svc: check existing: %w", err)
	}
	if existing != nil {
		return nil, repository.ErrReviewExists
	}

	rev := &models.Review{
		BookingID:     req.BookingID,
		GuestID:       guestID,
		PropertyID:    booking.PropertyID,
		Rating:        req.Rating,
		Cleanliness:   req.Cleanliness,
		LocationScore: req.LocationScore,
		ValueScore:    req.ValueScore,
		Body:          req.Body,
	}

	created, err := s.reviewRepo.Create(ctx, rev)
	if err != nil {
		return nil, fmt.Errorf("review_svc: create: %w", err)
	}

	// Пересчитываем рейтинг объекта
	if err := s.reviewRepo.UpdatePropertyRating(ctx, booking.PropertyID); err != nil {
		s.log.Warn("review_svc: update property rating", zap.Error(err))
	}

	return created, nil
}

// AddReply добавляет ответ хозяина на отзыв.
func (s *ReviewService) AddReply(ctx context.Context, hostID, reviewID, reply string) (*models.Review, error) {
	rev, err := s.reviewRepo.AddReply(ctx, reviewID, hostID, reply)
	if err != nil {
		return nil, fmt.Errorf("review_svc: reply: %w", err)
	}
	return rev, nil
}

// ListByProperty возвращает отзывы объекта с cursor-пагинацией.
func (s *ReviewService) ListByProperty(
	ctx context.Context,
	propertyID, cursor string,
	limit int,
) ([]*models.Review, string, error) {
	if limit <= 0 || limit > 50 {
		limit = 10
	}
	return s.reviewRepo.GetByProperty(ctx, propertyID, cursor, limit)
}

// GetByBooking возвращает отзыв для бронирования (nil если нет).
func (s *ReviewService) GetByBooking(ctx context.Context, bookingID string) (*models.Review, error) {
	return s.reviewRepo.GetByBooking(ctx, bookingID)
}
