import pg from 'pg'

const { Pool, types } = pg

// Toutes les colonnes du schéma sont en `timestamp` (sans fuseau), et la session Postgres est en
// UTC (`SHOW timezone` -> GMT) — le texte brut renvoyé représente donc bien un instant UTC. Mais
// le parseur par défaut de `pg` pour ce type (OID 1114) construit le Date en interprétant ces
// composants dans le fuseau LOCAL du processus Node plutôt qu'en UTC : sur une machine en
// Europe/Paris (UTC+2 l'été), chaque timestamp lu se retrouvait décalé de 2h dans le passé — bug
// resté invisible tant que rien n'affichait de date relative précise ("il y a 2 minutes"), révélé
// par les notifications. Forcer une interprétation UTC explicite corrige tous les timestamps de
// l'app d'un coup, sans toucher au schéma ni à aucune requête individuelle.
types.setTypeParser(1114, (value: string) => new Date(value.replace(' ', 'T') + 'Z'))

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required')
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
})

export default pool
