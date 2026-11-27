import mysql from 'mysql2/promise';
import { config } from '../config.js';

export const pool = mysql.createPool({ ...config.database, connectionLimit: 12, queueLimit: 50 });

export async function query(sql, params = [], connection = pool) {
  const [rows] = await connection.execute(sql, params);
  return rows;
}

export async function transaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export function insert(table, data, connection) {
  const keys = Object.keys(data);
  return query(`INSERT INTO ${table} (${keys.map(key => `\`${key}\``).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
    Object.values(data), connection);
}

export function update(table, data, where, params, connection) {
  const keys = Object.keys(data);
  return query(`UPDATE ${table} SET ${keys.map(key => `\`${key}\` = ?`).join(', ')} WHERE ${where}`,
    [...Object.values(data), ...params], connection);
}
