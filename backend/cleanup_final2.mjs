import pg from 'pg'
import dotenv from 'dotenv'
dotenv.config()
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await pool.query(`DELETE FROM notifications WHERE user_id IN (140, 141) OR from_user_id IN (140, 141)`).catch(() => {})
await pool.query(`DELETE FROM voyages WHERE user_id IN (140, 141)`)
await pool.query(`DELETE FROM follows WHERE follower_id IN (140, 141) OR followed_id IN (140, 141)`)
await pool.query(`DELETE FROM invites WHERE code IN ('PWF2A902426', 'PWF2B902426')`)
await pool.query(`DELETE FROM users WHERE id IN (140, 141)`)
console.log('CLEANUP_DONE')
await pool.end()
