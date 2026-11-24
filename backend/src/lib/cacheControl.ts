// Cache d'un fichier qui ne change jamais sous son nom (miniatures : nom unique, une nouvelle version
// = un nouveau fichier) : le navigateur et Cloudflare le gardent un an sans redemander.
export const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable'
