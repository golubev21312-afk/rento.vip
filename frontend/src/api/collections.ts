import api from './axios'
import type { Collection, Property } from './types'

export interface CollectionsListResponse {
  data: Collection[]
  saved_property_ids: string[]
}

export interface SharedCollectionResponse {
  collection: Collection
  properties: Property[]
}

export const listCollections = (): Promise<CollectionsListResponse> =>
  api.get('/collections').then(r => r.data)

export const createCollection = (name: string, isPublic = false): Promise<{ collection: Collection }> =>
  api.post('/collections', { name, is_public: isPublic }).then(r => r.data)

export const updateCollection = (id: string, name: string, isPublic: boolean): Promise<{ collection: Collection }> =>
  api.patch(`/collections/${id}`, { name, is_public: isPublic }).then(r => r.data)

export const deleteCollection = (id: string): Promise<void> =>
  api.delete(`/collections/${id}`).then(() => undefined)

export const addItemToCollection = (collectionId: string, propertyId: string): Promise<void> =>
  api.post(`/collections/${collectionId}/items`, { property_id: propertyId }).then(() => undefined)

export const removeItemFromCollection = (collectionId: string, propertyId: string): Promise<void> =>
  api.delete(`/collections/${collectionId}/items/${propertyId}`).then(() => undefined)

export const getCollectionItems = (id: string): Promise<{ properties: Property[] }> =>
  api.get(`/collections/${id}/items`).then(r => r.data)

export const listPublicCollections = (offset = 0): Promise<CollectionsListResponse> =>
  api.get('/public-collections', { params: { offset } }).then(r => r.data)

export const checkPropertyCollections = (propertyId: string): Promise<{ collection_ids: string[] }> =>
  api.get('/collections/check', { params: { property_id: propertyId } }).then(r => r.data)

export const removeFromAllCollections = (propertyId: string): Promise<void> =>
  api.delete('/collections/unsave', { params: { property_id: propertyId } }).then(() => undefined)

export const getSharedCollection = (token: string): Promise<SharedCollectionResponse> =>
  api.get(`/collections/shared/${token}`).then(r => r.data)
