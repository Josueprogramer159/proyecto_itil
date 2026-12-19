'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {createMySQLPool, checkMySQL} = require('../src/mysql.cjs')
const {controls, targets} = require('../src/domain.cjs')

const lectura = ['list','team','access','password']
const auditor = [...lectura,'create','plan','test','finding','file','report','close','activity','request']
const permisos = {
  Administrador: [...auditor,'verify','import','decision','accounts','add','update'],
  Auditor: auditor,
  Revisor: [...lectura,'verify'],
  Lector: lectura
}

async function catalogos(db) {
  // Conservar los permisos ya configurados si se vuelve a ejecutar.
  async function cargar(tabla, columnas, filas) {
    const [existentes] = await db.query('SELECT 1 FROM ?? LIMIT 1', [tabla])
    if (!existentes.length) await db.query('INSERT INTO ?? (??) VALUES ?', [tabla,columnas,filas])
  }
  await cargar('roles',['nombre'],Object.keys(permisos).map(nombre=>[nombre]))
  await cargar('permisos',['codigo'],permisos.Administrador.map(codigo=>[codigo]))
  await cargar('roles_permisos',['rol','permiso'],
    Object.entries(permisos).flatMap(([rol,lista])=>lista.map(codigo=>[rol,codigo])))
  await cargar('controles',['id','nombre','sistema','objetivo'],
    targets.slice(0,18).map((nombre,id)=>[id,nombre,controls[id]?null:nombre.split(' · ').at(-1),controls[id]?.[1]??null]))
  const [rows] = await db.query('SELECT id,nombre FROM controles ORDER BY id')
  if (rows.length<18 || rows.some(({id,nombre},i)=>id!==i || targets[i]!==nombre))
    throw Error('El catálogo de controles difiere del dominio. Revisa la migración.')
}

async function instalar(suffix='') {
  if(suffix==='_dev'){
    const admin=createMySQLPool()
    try{
      if((await checkMySQL(admin)).db!=='auditoria_itil')throw Error('Base de datos inesperada')
      await admin.query('CREATE DATABASE IF NOT EXISTS auditoria_itil_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_bin')
    }finally{await admin.end()}
  }
  const pool = createMySQLPool(suffix)
  if (!pool) throw Error('Configura backend/.env')
  try {
    const db = await pool.getConnection()
    try {
      const {db:nombre} = await checkMySQL(db)
      if (nombre !== 'auditoria_itil'+suffix) throw Error('Base de datos inesperada')
      const sql = fs.readFileSync(path.join(__dirname,'001_auditoria.sql'),'utf8')
      const tablas = [...sql.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map(m=>m[1])
      for (const sentencia of sql.split(';').map(s=>s.trim()).filter(Boolean))
        await db.query(sentencia)

      const [resumen] = await db.query(`
        SELECT constraint_type AS tipo, COUNT(*) AS cantidad
        FROM information_schema.table_constraints
        WHERE table_schema=DATABASE() AND table_name IN (?)
        GROUP BY constraint_type`,[tablas])
      const cantidad = tipo=>Number(resumen.find(r=>r.tipo===tipo)?.cantidad)
      if (cantidad('PRIMARY KEY')!==tablas.length || cantidad('FOREIGN KEY')!==sql.match(/FOREIGN KEY/g).length)
        throw Error('El esquema instalado no coincide con las claves esperadas.')
      await db.beginTransaction()
      try {
        await catalogos(db)
        await db.commit()
      } catch(error) {
        await db.rollback()
        throw error
      }
      await require('./upgrade.cjs').upgrade(db)
      const [[summary]]=await db.query('SELECT COUNT(*) AS total FROM information_schema.tables WHERE table_schema=DATABASE()')
      console.log(nombre, summary.total, 'tablas en la base. Restricciones de las',tablas.length,'tablas originales')
      console.table(resumen)
    } finally {
      db.release()
    }
  } finally {
    await pool.end()
  }
}

module.exports={instalar}
if(require.main===module) instalar(process.argv.includes('--dev')?'_dev':'').catch(error=>{
  console.error(error.code || '', error.message)
  process.exitCode=1
})
