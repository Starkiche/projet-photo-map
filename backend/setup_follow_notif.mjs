import pg from 'pg'
import dotenv from 'dotenv'
dotenv.config()
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await pool.query(`INSERT INTO follows (follower_id, followed_id) VALUES (140, 141)`)
console.log('DONE')
await pool.end()
