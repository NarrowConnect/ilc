import { createDb } from './client.js';
import { seedDefaults } from './seed-settings.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL não definida');
const { db, pool } = createDb(url, { max: 1 });
const r = await seedDefaults(db);
console.log(`Parâmetros novos: ${r.settings}; flags novas: ${r.flags}.`);
await pool.end();
