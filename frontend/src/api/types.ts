// Все TypeScript интерфейсы API — RentFolio
// Строгая типизация. Никакого any.

// ── Общие ────────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  cursor?: string
  hasMore: boolean
}

export interface ApiError {
  error: string
  code?: string
}

// ── Users ─────────────────────────────────────────────────────────────────

export type UserRole = 'guest' | 'host' | 'admin'
export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected'

export interface User {
  id: string
  email: string
  role: UserRole
  name: string
  phone?: string
  avatar_url?: string
  verified: boolean
  guest_verification_status: VerificationStatus
  guest_rating?: number
  locale: string
  timezone: string
  push_subscription?: string
  created_at: string
  updated_at: string
}

export interface UserPublic {
  id: string
  name: string
  avatar_url?: string
  verified: boolean
  created_at: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  name: string
  role: 'guest' | 'host'
}

export interface AuthResponse {
  access_token: string
  user: User
}

// ── Properties ───────────────────────────────────────────────────────────

export type PropertyType = 'apartment' | 'villa' | 'hotel' | 'cottage' | 'hostel' | 'office'
export type PropertyStatus = 'active' | 'inactive' | 'deleted'
export type CancellationPolicy = 'flexible' | 'moderate' | 'strict'
export type PropertyVerification = 'none' | 'pending' | 'verified' | 'rejected'

export interface Amenity {
  id: string
  name: string
  icon: string
}

export interface PropertyRule {
  check_in_from?: string
  check_in_until?: string
  check_out?: string
  min_nights?: number
  max_nights?: number
  pets?: boolean
  smoking?: boolean
  parties?: boolean
  children?: boolean
}

export interface PropertyTranslation {
  title: string
  description: string
}

export interface Property {
  id: string
  host_id: string
  type: PropertyType
  title: string
  slug: string
  description: string
  price_per_night: number
  currency: string
  capacity: number
  bedrooms: number
  bathrooms: number
  area_sqm?: number
  lat: number
  lng: number
  city: string
  address: string
  country: string
  amenities: Amenity[]
  rules: PropertyRule
  cancellation_policy: CancellationPolicy
  instant_book: boolean
  verification_status: PropertyVerification
  status: PropertyStatus
  rating?: number
  review_count: number
  created_at: string
  updated_at: string
  translations?: Record<string, PropertyTranslation>
  photos?: PropertyPhoto[]
  host?: UserPublic
  tour?: VirtualTour
}

export interface PropertyFilters {
  q?: string
  city?: string
  type?: PropertyType
  price_min?: number
  price_max?: number
  check_in?: string
  check_out?: string
  capacity?: number
  amenities?: string[]
  bbox?: [number, number, number, number] // [minLng, minLat, maxLng, maxLat]
  sort?: 'price_asc' | 'price_desc' | 'rating' | 'newest'
  cursor?: string
  limit?: number
  instant_book?: boolean
  verified?: boolean
}

export interface PropertiesListResponse {
  data: Property[]
  cursor?: string
  has_more: boolean
}

export interface CreatePropertyRequest {
  type: PropertyType
  title: string
  description?: string
  price_per_night: number
  currency?: string
  capacity?: number
  bedrooms?: number
  bathrooms?: number
  area_sqm?: number
  lat: number
  lng: number
  city: string
  address: string
  country: string
  amenities?: Amenity[]
  rules?: PropertyRule
  cancellation_policy?: CancellationPolicy
  instant_book?: boolean
}

export interface AvailabilityDay {
  id: string
  property_id: string
  date: string
  is_blocked: boolean
  price_override?: number
  source: string
}

export interface AvailabilityResponse {
  blocked_dates: string[]
  availability: AvailabilityDay[]
}

// ── Photos ────────────────────────────────────────────────────────────────

export interface PropertyPhoto {
  id: string
  property_id: string
  url: string
  thumbnail_url: string
  webp_url: string
  blurhash: string
  sort_order: number
  is_cover: boolean
  caption?: string
  created_at: string
}

export interface PhotoReorderItem {
  id: string
  sort_order: number
}

// ── Virtual Tour ──────────────────────────────────────────────────────────

export interface TourHotspot {
  pitch: number
  yaw: number
  title: string
  text?: string
  icon?: string
}

export interface VirtualTour {
  id: string
  property_id: string
  photo_url: string
  hotspots: TourHotspot[]
  enabled: boolean
  created_at: string
  updated_at: string
}

// ── Pricing ───────────────────────────────────────────────────────────────

export type PricingRuleType = 'weekend' | 'season' | 'lastminute' | 'earlybird' | 'occupancy'

export interface PricingRule {
  id: string
  property_id: string
  type: PricingRuleType
  modifier_pct: number
  conditions: Record<string, unknown>
  active: boolean
  created_at: string
}

export interface PriceBreakdown {
  date: string
  base_price: number
  modifier_pct: number
  final_price: number
  applied_rules: string[]
}

export interface PriceCalculation {
  nights: number
  base_total: number
  discount_amount: number
  total: number
  currency: string
  breakdown: PriceBreakdown[]
}

// ── Bookings ──────────────────────────────────────────────────────────────

export type BookingStatus =
  | 'pending_payment'
  | 'pending'
  | 'confirmed'
  | 'cancelled'
  | 'rejected'
  | 'auto_rejected'
  | 'completed'

export type PaymentStatus = 'unpaid' | 'processing' | 'paid' | 'refunded'

export interface Booking {
  id: string
  property_id: string
  guest_id: string
  host_id: string
  check_in: string
  check_out: string
  guests_count: number
  base_price: number
  discount_amount: number
  total_price: number
  currency: string
  promo_code?: string
  status: BookingStatus
  payment_intent_id?: string
  payment_status: PaymentStatus
  cancellation_reason?: string
  archived_at?: string
  created_at: string
  updated_at: string
  property?: Property
  guest?: UserPublic
}

export interface CreateBookingRequest {
  property_id: string
  check_in: string
  check_out: string
  guests_count: number
  promo_code?: string
}

export interface PromoValidation {
  valid: boolean
  discount_amount: number
  new_total: number
  error?: string
}

// ── Reviews ───────────────────────────────────────────────────────────────

export interface Review {
  id: string
  booking_id: string
  guest_id: string
  property_id: string
  rating: number
  cleanliness: number
  location_score: number
  value_score: number
  body: string
  host_reply?: string
  replied_at?: string
  created_at: string
  guest?: UserPublic
}

export interface CreateReviewRequest {
  booking_id: string
  rating: number
  cleanliness: number
  location_score: number
  value_score: number
  body: string
}

// ── Chat ──────────────────────────────────────────────────────────────────

export type MessageType = 'text' | 'system'

export interface Conversation {
  id: string
  property_id?: string
  booking_id?: string
  host_id: string
  guest_id: string
  last_message_at?: string
  created_at: string
  unread_count?: number
  last_message?: string
  other_user?: { id: string; name: string; avatar_url?: string }
  property_title?: string
  property?: Pick<Property, 'id' | 'title' | 'photos'>
}

export interface Message {
  id: string
  conversation_id: string
  sender_id: string
  body: string
  type: MessageType
  read_at?: string
  created_at: string
}

export interface WSMessage {
  type: 'message' | 'typing' | 'read' | 'online'
  payload: unknown
}

// ── Notifications ─────────────────────────────────────────────────────────

export interface Notification {
  id: string
  user_id: string
  type: string
  title: string
  body: string
  link?: string
  read_at?: string
  meta: Record<string, unknown>
  created_at: string
}

// ── Collections (Wishlist) ────────────────────────────────────────────────

export interface Collection {
  id: string
  user_id: string
  name: string
  is_public: boolean
  share_token: string
  created_at: string
  updated_at: string
  item_count?: number
  items?: Property[]
  owner_name?: string
}

// ── Analytics ─────────────────────────────────────────────────────────────

export interface HostAnalytics {
  occupancy_rate: number
  total_revenue: number
  avg_booking_value: number
  total_bookings: number
  completed_bookings: number
  conversion_rate: number
  avg_rating: number
  revenue_by_month: { month: string; revenue: number }[]
  occupancy_by_month: { month: string; rate: number }[]
  top_properties: { property_id: string; title: string; revenue: number; bookings: number }[]
}

// ── iCal ─────────────────────────────────────────────────────────────────

export interface ICalSync {
  id: string
  property_id: string
  name: string
  url: string
  last_synced_at?: string
  sync_interval_hours: number
  enabled: boolean
  created_at: string
}

// ── Currency ──────────────────────────────────────────────────────────────

export interface CurrencyInfo {
  code: string
  symbol: string
  rate: number // относительно USD
}

// ── iCal Request ──────────────────────────────────────────────────────────

export interface AddICalSyncRequest {
  name: string
  url: string
  interval_hours?: number
}

// ── Pricing Request ───────────────────────────────────────────────────────

export interface CreatePricingRuleRequest {
  property_id: string
  type: PricingRuleType
  modifier_pct: number
  conditions: Record<string, unknown>
}

// ── Currency Rates ────────────────────────────────────────────────────────

export interface CurrencyRatesResponse {
  base: string
  rates: Record<string, number>
}

// ── Promo Codes ───────────────────────────────────────────────────────────

export type PromoType = 'percent' | 'fixed'

export interface PromoCode {
  id: string
  host_id: string
  property_id?: string
  code: string
  type: PromoType
  value: number
  max_uses?: number
  uses_count: number
  valid_from: string
  valid_until: string
  min_nights: number
  created_at: string
  stats?: {
    uses: number
    discount_total: number
  }
}

export interface CreatePromoRequest {
  code: string
  type: PromoType
  value: number
  max_uses?: number
  valid_from?: string
  valid_until?: string
  min_nights?: number
  property_id?: string
}

// ── Host Public Profile ────────────────────────────────────────────────────

export interface HostPublicProfile {
  id: string
  name: string
  avatar_url?: string
  verified: boolean
  member_since: string
  avg_rating: number
  review_count: number
  response_rate: number
  properties: Property[]
}

// ── Search ────────────────────────────────────────────────────────────────

export interface SearchResponse {
  data: Property[]
}
