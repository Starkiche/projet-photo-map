import pg from 'pg'
import dotenv from 'dotenv'
dotenv.config()
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await pool.query(`DELETE FROM follows WHERE follower_id = 140 AND followed_id = 141`)
console.log('DONE')
await pool.end()
