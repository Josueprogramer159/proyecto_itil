'use strict'
const fs = require('node:fs')
const path = require('node:path')
const mysql = require('mysql2/promise')

function createMySQLPool(suffix = '') {
  const file = path.resolve(__dirname, '../.env')
  if (fs.existsSync(file)) process.loadEnvFile(file)
  const env = process.env
  if (!env.MYSQL_DATABASE && !env.MYSQL_USER && !env.MYSQL_PASSWORD) return null
  const port = Number(env.MYSQL_PORT || 3306)
  if (!Number.isInteger(port) || port < 1 || port > 65535 ||
      !env.MYSQL_DATABASE || !env.MYSQL_USER || !env.MYSQL_PASSWORD) {
    throw new Error('Revisa la configuración MySQL de backend/.env.')
  }
  if (!/^(?:_dev|_test_[0-9a-f]{16})?$/.test(suffix)) throw Error('Entorno inválido')
  return mysql.createPool({
    dateStrings: true,
    timezone: 'Z',
    host: env.MYSQL_HOST || '127.0.0.1',
    port,
    database: env.MYSQL_DATABASE + suffix,
    user: env.MYSQL_USER,
    password: env.MYSQL_PASSWORD,
    charset: 'utf8mb4',
    connectionLimit: 5,
    connectTimeout: 5000,
    queueLimit: 50
  })
}

async function checkMySQL(pool) {
  if (!pool) throw new Error('Falta configurar MySQL en backend/.env.')
  const [rows] = await pool.query('SELECT DATABASE() AS db, @@port AS port, CURRENT_USER() AS account')
  return rows[0]
}

module.exports = {createMySQLPool, checkMySQL}

if (require.main === module) {
  const pool = createMySQLPool()
  checkMySQL(pool)
    .then(({db, port, account}) => console.log('Conexión confirmada ·', db, port, account))
    .catch(error => {
      console.error('No se pudo comprobar MySQL ·', error.code || error.message)
      process.exitCode = 1
    })
    .finally(() => pool?.end())
}
