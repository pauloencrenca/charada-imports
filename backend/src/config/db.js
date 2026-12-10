// Pool de conexões com o Postgres (Supabase): conexões são reaproveitadas entre requisições.
// Datas são gravadas/lidas em UTC (timestamptz); a conversão para o fuso do Brasil é feita só na exibição.
//
// O resto do código usa a mesma forma de antes:
//   const [rows] = await db.query('SELECT ... WHERE id = ?', [id]);
//   rows.affectedRows -> linhas alteradas por UPDATE/DELETE; INSERT ... RETURNING id devolve [{ id }].
// Os "?" viram $1, $2... aqui (fora de textos entre aspas simples). Sem parâmetros, o SQL vai como está
// (permite vários comandos de uma vez, como num arquivo de migração).
import pg from 'pg';
import { env, dbSsl } from './env.js';

// BIGINT (ids, COUNT, SUM) chega como número (o driver devolveria texto). Valores ficam bem abaixo de 2^53.
pg.types.setTypeParser(20, Number);

export const toPgPlaceholders = (sql) => {
  let n = 0;
  return sql.replace(/'(?:[^']|'')*'|\?/g, (m) => (m === '?' ? `$${++n}` : m));
};

async function run(client, sql, params) {
  const res = params ? await client.query(toPgPlaceholders(sql), params) : await client.query(sql);
  const rows = res.rows ?? [];
  rows.affectedRows = res.rowCount ?? 0;
  return [rows, res.fields];
}

// Conexão própria (para transações): beginTransaction/commit/rollback/release, como o resto do código espera.
function wrapClient(client) {
  return {
    query: (sql, params) => run(client, sql, params),
    beginTransaction: () => client.query('BEGIN'),
    commit: () => client.query('COMMIT'),
    rollback: () => client.query('ROLLBACK'),
    release: () => client.release(),
  };
}

// Conexão avulsa (scripts e seed): mesma interface, com end() para fechar.
export async function connectDb(config) {
  const client = new pg.Client(config);
  await client.connect();
  return { ...wrapClient(client), end: () => client.end() };
}

export function createDb(config) {
  const pool = new pg.Pool(config);
  pool.on('error', () => {}); // conexão ociosa caiu: o pool abre outra na próxima consulta
  return {
    query: (sql, params) => run(pool, sql, params),
    getConnection: async () => wrapClient(await pool.connect()),
    end: () => pool.end(),
  };
}

export const dbConfig = {
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  ssl: dbSsl,
};

export const db = createDb({ ...dbConfig, max: 10 });
