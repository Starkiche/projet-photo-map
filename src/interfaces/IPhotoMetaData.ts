export interface IPhotoMetadata {
  file: {
    name: string
    size: number
    sizeFormatted: string
    type: string
    format: string
    lastModified: string
  }
  dimensions: {
    width: number
    height: number
    aspectRatio: string
    megapixels: string
    orientation: string
  }
  exif: {
    Compression: number
    JPEGInterchangeFormat: number
    JPEGInterchangeFormatLength: number
    ImageHeight: number
    Make: string
    Orientation: number
    DateTime: string
    GPSInfoIFDPointer: number
    YResolution: number
    XResolution: number
    ImageWidth: number
    Model: string
    Software: string
    YCbCrPositioning: number
    ExifIFDPointer: number
    ResolutionUnit: number
    ApertureValue: number
    ExifVersion: string
    ExposureBias: number
    ExposureProgram: string
    ColorSpace: number
    ImageUniqueID: string
    MaxApertureValue: number
    PixelYDimension: number
    BrightnessValue: number
    DateTimeOriginal: string
    FlashpixVersion: string
    SubsecTimeOriginal: string
    WhiteBalance: string
    ExposureMode: number
    ExposureTime: number
    undefined?: string
    Flash: string
    SubsecTime: string
    FNumber: number
    ISOSpeedRatings: number
    PixelXDimension: number
    FocalLengthIn35mmFilm: number
    SubsecTimeDigitized: string
    DigitalZoomRation: number
    DateTimeDigitized: string
    ShutterSpeedValue: number
    FocalLength: number
    MeteringMode: string
    SceneCaptureType: string
    LightSource: string
    GPSLatitude: [number, number, number]
    GPSAltitude: number
    GPSLatitudeRef: string
    GPSAltitudeRef: number
    GPSLongitudeRef: string
    GPSLongitude: [number, number, number]
    thumbnail: Record<string, unknown> // vide ou objet générique
  }
}
