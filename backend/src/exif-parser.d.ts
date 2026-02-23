/**
 * Déclaration de types pour exif-parser
 * Type declaration for exif-parser module
 */

declare module 'exif-parser' {
  interface ExifTags {
    [key: string]: any
    ImageWidth?: number
    ImageHeight?: number
    Model?: string
    GPSLatitude?: number
    GPSLongitude?: number
    GPSLatitudeRef?: 'N' | 'S'
    GPSLongitudeRef?: 'E' | 'W'
  }

  interface ExifResult {
    tags: ExifTags
    [key: string]: any
  }

  interface ExifParser {
    parse(): ExifResult
  }

  function create(buffer: Buffer): ExifParser

  export = { create }
}
