package models

import (
	"encoding/json"
	"time"
)

// ── Users ─────────────────────────────────────────────────────

type UserRole string

const (
	RoleGuest UserRole = "guest"
	RoleHost  UserRole = "host"
	RoleAdmin UserRole = "admin"
)

type User struct {
	ID                     string     `json:"id" db:"id"`
	Email                  string     `json:"email" db:"email"`
	PasswordHash           string     `json:"-" db:"password"`
	Role                   UserRole   `json:"role" db:"role"`
	Name                   string     `json:"name" db:"name"`
	Phone                  *string    `json:"phone,omitempty" db:"phone"`
	AvatarURL              *string    `json:"avatar_url,omitempty" db:"avatar_url"`
	Verified               bool       `json:"verified" db:"verified"`
	GuestVerificationStatus string    `json:"guest_verification_status" db:"guest_verification_status"`
	GuestRating            *float64   `json:"guest_rating,omitempty" db:"guest_rating"`
	Locale                 string     `json:"locale" db:"locale"`
	Timezone               string     `json:"timezone" db:"timezone"`
	PushSubscription       *string    `json:"push_subscription,omitempty" db:"push_subscription"`
	CreatedAt              time.Time  `json:"created_at" db:"created_at"`
	UpdatedAt              time.Time  `json:"updated_at" db:"updated_at"`
}

// ── Properties ────────────────────────────────────────────────

type PropertyType string

const (
	PropertyApartment PropertyType = "apartment"
	PropertyVilla     PropertyType = "villa"
	PropertyHotel     PropertyType = "hotel"
	PropertyCottage   PropertyType = "cottage"
	PropertyHostel    PropertyType = "hostel"
	PropertyOffice    PropertyType = "office"
)

type PropertyStatus string

const (
	PropertyActive   PropertyStatus = "active"
	PropertyInactive PropertyStatus = "inactive"
	PropertyDeleted  PropertyStatus = "deleted"
)

type CancellationPolicy string

const (
	PolicyFlexible CancellationPolicy = "flexible"
	PolicyModerate CancellationPolicy = "moderate"
	PolicyStrict   CancellationPolicy = "strict"
)

type VerificationStatus string

const (
	VerificationNone     VerificationStatus = "none"
	VerificationPending  VerificationStatus = "pending"
	VerificationVerified VerificationStatus = "verified"
	VerificationRejected VerificationStatus = "rejected"
)

// PropertyTranslation — перевод title/description объекта на один язык (хранится в JSONB).
type PropertyTranslation struct {
	Title       string `json:"title"`
	Description string `json:"description"`
}

type Property struct {
	ID                 string             `json:"id" db:"id"`
	HostID             string             `json:"host_id" db:"host_id"`
	Type               PropertyType       `json:"type" db:"type"`
	Title              string             `json:"title" db:"title"`
	Slug               string             `json:"slug" db:"slug"`
	Description        string             `json:"description" db:"description"`
	PricePerNight      float64            `json:"price_per_night" db:"price_per_night"`
	Currency           string             `json:"currency" db:"currency"`
	Capacity           int                `json:"capacity" db:"capacity"`
	Bedrooms           int                `json:"bedrooms" db:"bedrooms"`
	Bathrooms          int                `json:"bathrooms" db:"bathrooms"`
	AreaSqm            *float64           `json:"area_sqm,omitempty" db:"area_sqm"`
	Lat                float64            `json:"lat" db:"lat"`
	Lng                float64            `json:"lng" db:"lng"`
	City               string             `json:"city" db:"city"`
	Address            string             `json:"address" db:"address"`
	Country            string             `json:"country" db:"country"`
	Amenities          []byte             `json:"amenities" db:"amenities"` // JSONB
	Rules              []byte             `json:"rules" db:"rules"`         // JSONB
	CancellationPolicy CancellationPolicy `json:"cancellation_policy" db:"cancellation_policy"`
	InstantBook        bool               `json:"instant_book" db:"instant_book"`
	VerificationStatus VerificationStatus `json:"verification_status" db:"verification_status"`
	Status             PropertyStatus     `json:"status" db:"status"`
	Rating             *float64           `json:"rating,omitempty" db:"rating"`
	ReviewCount        int                `json:"review_count" db:"review_count"`
	CreatedAt          time.Time          `json:"created_at" db:"created_at"`
	UpdatedAt          time.Time          `json:"updated_at" db:"updated_at"`
	ArchivedAt         *time.Time         `json:"archived_at,omitempty" db:"archived_at"`
	Translations       json.RawMessage    `json:"translations" db:"translations"` // JSONB {"en":{...},"de":{...}}
	// Relations (не в БД напрямую, заполняются в сервисах)
	Photos *[]PropertyPhoto `json:"photos,omitempty" db:"-"`
	Host   *UserPublic      `json:"host,omitempty" db:"-"`
}

// ── Host Public Profile ───────────────────────────────────────

type HostPublicProfile struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	AvatarURL    *string   `json:"avatar_url,omitempty"`
	Verified     bool      `json:"verified"`
	MemberSince  time.Time `json:"member_since"`
	AvgRating    float64   `json:"avg_rating"`
	ReviewCount  int       `json:"review_count"`
	ResponseRate float64   `json:"response_rate"`
	Properties   []Property `json:"properties"`
}

// UserPublic — публичная информация о пользователе (без sensitive данных).
type UserPublic struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	AvatarURL *string   `json:"avatar_url,omitempty"`
	Verified  bool      `json:"verified"`
	CreatedAt time.Time `json:"created_at"`
}

// ── Photos ────────────────────────────────────────────────────

type PropertyPhoto struct {
	ID           string    `json:"id" db:"id"`
	PropertyID   string    `json:"property_id" db:"property_id"`
	URL          string    `json:"url" db:"url"`
	ThumbnailURL string    `json:"thumbnail_url" db:"thumbnail_url"`
	WebpURL      string    `json:"webp_url" db:"webp_url"`
	Blurhash     string    `json:"blurhash" db:"blurhash"`
	SortOrder    int       `json:"sort_order" db:"sort_order"`
	IsCover      bool      `json:"is_cover" db:"is_cover"`
	Caption      *string   `json:"caption,omitempty" db:"caption"`
	CreatedAt    time.Time `json:"created_at" db:"created_at"`
}

// ── Virtual Tours ─────────────────────────────────────────────

type VirtualTour struct {
	ID         string    `json:"id" db:"id"`
	PropertyID string    `json:"property_id" db:"property_id"`
	PhotoURL   string    `json:"photo_url" db:"photo_url"`
	Hotspots   json.RawMessage `json:"hotspots" db:"hotspots"` // JSONB [{pitch,yaw,title,text,icon}]
	Enabled    bool      `json:"enabled" db:"enabled"`
	CreatedAt  time.Time `json:"created_at" db:"created_at"`
	UpdatedAt  time.Time `json:"updated_at" db:"updated_at"`
}

// TourHotspot — hotspot для 360° тура (сериализуется в JSONB).
type TourHotspot struct {
	Pitch float64 `json:"pitch"`
	Yaw   float64 `json:"yaw"`
	Title string  `json:"title"`
	Text  string  `json:"text,omitempty"`
	Icon  string  `json:"icon,omitempty"`
}

// ── Availability ──────────────────────────────────────────────

type AvailabilitySource string

const (
	SourceManual  AvailabilitySource = "manual"
	SourceICal    AvailabilitySource = "ical"
	SourceBooking AvailabilitySource = "booking"
)

type PropertyAvailability struct {
	ID            string             `json:"id" db:"id"`
	PropertyID    string             `json:"property_id" db:"property_id"`
	Date          time.Time          `json:"date" db:"date"`
	IsBlocked     bool               `json:"is_blocked" db:"is_blocked"`
	PriceOverride *float64           `json:"price_override,omitempty" db:"price_override"`
	Source        AvailabilitySource `json:"source" db:"source"`
}

// ── Pricing Rules ─────────────────────────────────────────────

type PricingRuleType string

const (
	RuleWeekend    PricingRuleType = "weekend"
	RuleSeason     PricingRuleType = "season"
	RuleLastMinute PricingRuleType = "lastminute"
	RuleEarlyBird  PricingRuleType = "earlybird"
	RuleOccupancy  PricingRuleType = "occupancy"
)

type PricingRule struct {
	ID          string          `json:"id" db:"id"`
	PropertyID  string          `json:"property_id" db:"property_id"`
	Type        PricingRuleType `json:"type" db:"type"`
	ModifierPct float64         `json:"modifier_pct" db:"modifier_pct"`
	Conditions  json.RawMessage `json:"conditions" db:"conditions"` // JSONB
	Active      bool            `json:"active" db:"active"`
	CreatedAt   time.Time       `json:"created_at" db:"created_at"`
}

// ── Bookings ──────────────────────────────────────────────────

type BookingStatus string

const (
	BookingPendingPayment BookingStatus = "pending_payment"
	BookingPending        BookingStatus = "pending"
	BookingConfirmed      BookingStatus = "confirmed"
	BookingCancelled      BookingStatus = "cancelled"
	BookingRejected       BookingStatus = "rejected"
	BookingAutoRejected   BookingStatus = "auto_rejected"
	BookingCompleted      BookingStatus = "completed"
)

type Booking struct {
	ID                 string        `json:"id" db:"id"`
	PropertyID         string        `json:"property_id" db:"property_id"`
	GuestID            string        `json:"guest_id" db:"guest_id"`
	HostID             string        `json:"host_id" db:"host_id"`
	CheckIn            time.Time     `json:"check_in" db:"check_in"`
	CheckOut           time.Time     `json:"check_out" db:"check_out"`
	GuestsCount        int           `json:"guests_count" db:"guests_count"`
	BasePrice          float64       `json:"base_price" db:"base_price"`
	DiscountAmount     float64       `json:"discount_amount" db:"discount_amount"`
	TotalPrice         float64       `json:"total_price" db:"total_price"`
	Currency           string        `json:"currency" db:"currency"`
	PromoCode          *string       `json:"promo_code,omitempty" db:"promo_code"`
	Status             BookingStatus `json:"status" db:"status"`
	PaymentIntentID    *string       `json:"payment_intent_id,omitempty" db:"payment_intent_id"`
	PaymentStatus      string        `json:"payment_status" db:"payment_status"`
	CancellationReason *string       `json:"cancellation_reason,omitempty" db:"cancellation_reason"`
	ArchivedAt         *time.Time    `json:"archived_at,omitempty" db:"archived_at"`
	CreatedAt          time.Time     `json:"created_at" db:"created_at"`
	UpdatedAt          time.Time     `json:"updated_at" db:"updated_at"`
}

// ── Conversations & Messages ───────────────────────────────────

type MessageType string

const (
	MessageText   MessageType = "text"
	MessageSystem MessageType = "system"
)

type Conversation struct {
	ID            string     `json:"id" db:"id"`
	PropertyID    *string    `json:"property_id,omitempty" db:"property_id"`
	BookingID     *string    `json:"booking_id,omitempty" db:"booking_id"`
	HostID        string     `json:"host_id" db:"host_id"`
	GuestID       string     `json:"guest_id" db:"guest_id"`
	LastMessageAt *time.Time `json:"last_message_at,omitempty" db:"last_message_at"`
	CreatedAt     time.Time  `json:"created_at" db:"created_at"`
}

type Message struct {
	ID             string      `json:"id" db:"id"`
	ConversationID string      `json:"conversation_id" db:"conversation_id"`
	SenderID       string      `json:"sender_id" db:"sender_id"`
	Body           string      `json:"body" db:"body"`
	Type           MessageType `json:"type" db:"type"`
	ReadAt         *time.Time  `json:"read_at,omitempty" db:"read_at"`
	CreatedAt      time.Time   `json:"created_at" db:"created_at"`
}

// ── Reviews ───────────────────────────────────────────────────

type Review struct {
	ID             string     `json:"id" db:"id"`
	BookingID      string     `json:"booking_id" db:"booking_id"`
	GuestID        string     `json:"guest_id" db:"guest_id"`
	PropertyID     string     `json:"property_id" db:"property_id"`
	Rating         int        `json:"rating" db:"rating"`
	Cleanliness    int        `json:"cleanliness" db:"cleanliness"`
	LocationScore  int        `json:"location_score" db:"location_score"`
	ValueScore     int        `json:"value_score" db:"value_score"`
	Body           string     `json:"body" db:"body"`
	HostReply      *string    `json:"host_reply,omitempty" db:"host_reply"`
	RepliedAt      *time.Time `json:"replied_at,omitempty" db:"replied_at"`
	CreatedAt      time.Time  `json:"created_at" db:"created_at"`
	// Relation
	Guest *UserPublic `json:"guest,omitempty" db:"-"`
}

// ── Notifications ─────────────────────────────────────────────

type Notification struct {
	ID        string     `json:"id" db:"id"`
	UserID    string     `json:"user_id" db:"user_id"`
	Type      string     `json:"type" db:"type"`
	Title     string     `json:"title" db:"title"`
	Body      string     `json:"body" db:"body"`
	Link      *string    `json:"link,omitempty" db:"link"`
	ReadAt    *time.Time `json:"read_at,omitempty" db:"read_at"`
	Meta      []byte     `json:"meta,omitempty" db:"meta"` // JSONB
	CreatedAt time.Time  `json:"created_at" db:"created_at"`
}

// ── Collections (Wishlist) ────────────────────────────────────

type Collection struct {
	ID          string    `json:"id" db:"id"`
	UserID      string    `json:"user_id" db:"user_id"`
	Name        string    `json:"name" db:"name"`
	IsPublic    bool      `json:"is_public" db:"is_public"`
	ShareToken  string    `json:"share_token" db:"share_token"`
	CreatedAt   time.Time `json:"created_at" db:"created_at"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"`
	ItemCount   int       `json:"item_count,omitempty" db:"-"`
	OwnerName   string    `json:"owner_name,omitempty" db:"-"`
}

type CollectionItem struct {
	ID           string    `json:"id" db:"id"`
	CollectionID string    `json:"collection_id" db:"collection_id"`
	PropertyID   string    `json:"property_id" db:"property_id"`
	SortOrder    int       `json:"sort_order" db:"sort_order"`
	CreatedAt    time.Time `json:"created_at" db:"created_at"`
}

// ── Promo Codes ───────────────────────────────────────────────

type PromoType string

const (
	PromoPercent PromoType = "percent"
	PromoFixed   PromoType = "fixed"
)

type PromoCode struct {
	ID         string    `json:"id" db:"id"`
	HostID     string    `json:"host_id" db:"host_id"`
	PropertyID *string   `json:"property_id,omitempty" db:"property_id"`
	Code       string    `json:"code" db:"code"`
	Type       PromoType `json:"type" db:"type"`
	Value      float64   `json:"value" db:"value"`
	MaxUses    *int      `json:"max_uses,omitempty" db:"max_uses"`
	UsesCount  int       `json:"uses_count" db:"uses_count"`
	ValidFrom  time.Time `json:"valid_from" db:"valid_from"`
	ValidUntil time.Time `json:"valid_until" db:"valid_until"`
	MinNights  int       `json:"min_nights" db:"min_nights"`
	CreatedAt  time.Time `json:"created_at" db:"created_at"`
}

// ── iCal Sync ─────────────────────────────────────────────────

type ICalSync struct {
	ID                string     `json:"id" db:"id"`
	PropertyID        string     `json:"property_id" db:"property_id"`
	Name              string     `json:"name" db:"name"`
	URL               string     `json:"url" db:"url"`
	LastSyncedAt      *time.Time `json:"last_synced_at,omitempty" db:"last_synced_at"`
	SyncIntervalHours int        `json:"sync_interval_hours" db:"sync_interval_hours"`
	Enabled           bool       `json:"enabled" db:"enabled"`
	CreatedAt         time.Time  `json:"created_at" db:"created_at"`
}

// ── Job Queue ─────────────────────────────────────────────────

type JobStatus string

const (
	JobPending    JobStatus = "pending"
	JobProcessing JobStatus = "processing"
	JobDone       JobStatus = "done"
	JobFailed     JobStatus = "failed"
)

type Job struct {
	ID           string     `json:"id" db:"id"`
	Type         string     `json:"type" db:"type"`
	Payload      []byte     `json:"payload" db:"payload"` // JSONB
	Status       JobStatus  `json:"status" db:"status"`
	Attempts     int        `json:"attempts" db:"attempts"`
	MaxAttempts  int        `json:"max_attempts" db:"max_attempts"`
	RunAt        time.Time  `json:"run_at" db:"run_at"`
	LockedAt     *time.Time `json:"locked_at,omitempty" db:"locked_at"`
	ErrorMessage *string    `json:"error_message,omitempty" db:"error_message"`
	CreatedAt    time.Time  `json:"created_at" db:"created_at"`
}
