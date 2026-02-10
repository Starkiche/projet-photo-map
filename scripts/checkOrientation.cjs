const ExifParser = require('exif-parser')
const fs = require('fs')
const path = require('path')

const folder = 'D:\\Martin\\projet-photo\\photoMap-photos\\2025-11-besancon'
const files = fs.readdirSync(folder).filter((f) => ['.jpg', '.JPG'].includes(path.extname(f)))

console.log('Orientation EXIF des photos:\n')
files.slice(0, 5).forEach((file) => {
  try {
    const buffer = fs.readFileSync(path.join(folder, file))
    const parser = ExifParser.create(buffer)
    const result = parser.parse()
    const tags = result.tags
    console.log(`${file}: w=${tags.ImageWidth} h=${tags.ImageHeight} orientation=${tags.Orientation}`)
  } catch (e) {
    console.log(`${file}: Erreur`)
  }
})
