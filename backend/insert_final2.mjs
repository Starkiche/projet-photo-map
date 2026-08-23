import pg from 'pg'
import dotenv from 'dotenv'
dotenv.config()
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await pool.query(
  `INSERT INTO voyages (folder, title, user_id, resume, countries, "startDate", "endDate") VALUES ($1, $2, $3, $4, $5, $6, $7)`,
  ['f2_test_album', 'B Album', 141, 'resume', JSON.stringify(['France']), '01-01-2026', '02-01-2026']
)
console.log('DONE')
await pool.end()
