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

// Coupures réseau (changement de Wi-Fi / partage de connexion en local, Neon qui ferme une connexion
// inactive en prod) : sans réglage, une connexion morte pouvait bloquer une requête sans fin, et
// l'erreur d'une connexion inactive (« Unexpected error on idle client ») faisait planter le serveur.
//  - keepAlive : la coupure est détectée au lieu d'attendre indéfiniment ;
//  - connectionTimeoutMillis : une nouvelle connexion qui n'aboutit pas échoue au bout de 10 s
//    (erreur renvoyée à l'appli) au lieu de tout bloquer ;
//  - idleTimeoutMillis : les connexions inactives sont fermées tôt, avant d'avoir le temps de mourir.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  keepAlive: true,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000
})

// Connexion inactive coupée : le pool la retire et en ouvre une neuve à la prochaine requête. Sans
// cet écouteur, l'événement « error » non écouté arrêtait tout le processus Node.
pool.on('error', (error) => {
  console.error('[DB] Connexion à la base perdue (elle sera rouverte) :', error.message)
})

export default pool
