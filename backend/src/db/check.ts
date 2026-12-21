import 'dotenv/config';
import { initDb, pool } from './db.js';

await initDb();
const { rows } = await pool.query(
  "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
);
console.log('tables:', rows.map((r) => r.table_name));
await pool.end();