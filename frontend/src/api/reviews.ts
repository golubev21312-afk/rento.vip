import api from './axios'
import type { Review, CreateReviewRequest } from './types'

export interface ReviewsListResponse {
  data: Review[]
  cursor?: string
  has_more: boolean
}

export const createReview = (req: CreateReviewRequest): Promise<{ review: Review }> =>
  api.post('/reviews', req).then(r => r.data)

export const replyToReview = (reviewId: string, reply: string): Promise<{ review: Review }> =>
  api.patch(`/reviews/${reviewId}/reply`, { reply }).then(r => r.data)

export const listPropertyReviews = (
  propertyId: string,
  cursor?: string,
  limit = 10
): Promise<ReviewsListResponse> => {
  const params: Record<string, string | number> = { limit }
  if (cursor) params.cursor = cursor
  return api.get(`/property-reviews/${propertyId}`, { params }).then(r => r.data)
}

export const getBookingReview = (bookingId: string): Promise<{ review: Review | null }> =>
  api.get(`/bookings/${bookingId}/review`).then(r => r.data)
