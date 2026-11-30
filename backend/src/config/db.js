// Pool de conexões com o MySQL: conexões são reaproveitadas entre requisições.
// Datas são gravadas/lidas em UTC ('Z'); a conversão para o fuso do Brasil é feita só na exibição.
import mysql from 'mysql2/promise';
import { env } from './env.js';

export const db = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  connectionLimit: 10,
  timezone: 'Z',
});
