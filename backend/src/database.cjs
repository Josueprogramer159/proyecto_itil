'use strict'

async function transaction(pool,operation) {
  const db=await pool.getConnection()
  try {
    await db.beginTransaction()
    const result=await operation(db)
    await db.commit()
    return result
  } catch(error) {
    await db.rollback()
    throw error
  } finally { db.release() }
}

async function rows(db,sql,...args) {
  const [result]=await db.execute(sql,args)
  return result
}

// Solo los repositorios definen nombres de tablas y columnas.
async function write(db,table,fields,keys=null) {
  const names=Object.keys(fields)
  const values=Object.values(fields).map(v=>v??null)
  const update=keys && names.filter(n=>!keys.includes(n)).map(n=>n+'=VALUES('+n+')')
  const sql='INSERT INTO '+table+' ('+names.join(',')+') VALUES ('+names.map(()=>'?').join(',')+')'
  return rows(db,sql+(update?' ON DUPLICATE KEY UPDATE '+update.join(','):''),...values)
}

const sqlDate=iso=>iso.slice(0,23).replace('T',' ')
const isoDate=value=>new Date(value.replace(' ','T')+'Z').toISOString()
module.exports={transaction,rows,write,sqlDate,isoDate}
