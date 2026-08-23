import pg from 'pg'
import dotenv from 'dotenv'
dotenv.config()
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
const codeA = 'PWF2A' + Date.now().toString().slice(-6)
const codeB = 'PWF2B' + Date.now().toString().slice(-6)
await pool.query(`INSERT INTO invites (code, created_by, expires_at) VALUES ($1, 1, NOW() + INTERVAL '1 day')`, [codeA])
await pool.query(`INSERT INTO invites (code, created_by, expires_at) VALUES ($1, 1, NOW() + INTERVAL '1 day')`, [codeB])
console.log('CODE_A=' + codeA)
console.log('CODE_B=' + codeB)
await pool.end()
