/**
 * Types d'interfaces pour Cloudinary
 */

export interface CloudinaryUploadResponse {
  publicId: string
  url: string
  secureUrl: string
  width: number
  height: number
  size: number
  format?: string
  originalFilename?: string
  createdAt?: string
}

export interface CloudinaryDeleteResponse {
  result: 'ok' | 'not found'
  public_id?: string
}

export interface CloudinarySignature {
  signature: string
  timestamp: number
  apiKey: string
}

export type TransformationType = 'thumbnail' | 'medium' | 'large' | 'fullSize'

export interface CloudinaryTransformParams {
  width?: number
  height?: number
  crop?: 'fill' | 'fit' | 'crop' | 'limit' | 'thumb' | 'scale'
  gravity?: 'auto' | 'face' | 'faces' | 'center' | 'north' | 'south' | 'east' | 'west'
  quality?: 'auto' | 'best' | 'default' | number
  format?: string
  opacity?: number
  radius?: number | string
  angle?: number
  background?: string
  fetch_format?: 'auto' | string
  flags?: string
  page?: number
  delay?: number
  density?: number
  fetch?: string
}

export interface CloudinaryImageProps {
  publicId: string
  alt?: string
  transformation?: TransformationType
  className?: string
  width?: number
  height?: number
  lazy?: boolean
  placeholder?: 'blur' | 'empty'
  onError?: (error: Error) => void
  onLoad?: () => void
}

export interface CloudinaryUploadProps {
  multiple?: boolean
  folder?: string
  buttonText?: string
  tags?: string[]
  maxFileSize?: number // en MB
  allowedFormats?: string[]
  onUploaded?: (files: CloudinaryUploadResponse[]) => void
  onError?: (error: Error) => void
  onProgress?: (progress: number) => void
}

export interface CloudinaryConfig {
  cloudName: string
  uploadPreset: string
  apiKey?: string
  transformations: Record<TransformationType, CloudinaryTransformParams>
}

export interface CloudinaryPhotoData {
  id: number
  title: string
  thumbCloudinaryId: string // ID public Cloudinary pour le thumb
  fullCloudinaryId: string // ID public Cloudinary pour l'image complète
  type: 'image' | 'video'
  latitude: number
  longitude: number
  size: number
  date: string
  time?: string
  isDisplayedOnHomePage: boolean
  cameraModel: string
  width: number
  height: number
  duration?: number
}
