'use strict'
const fs=require('node:fs')
const path=require('node:path')
async function upgrade(db){
  for(const file of ['002_equipos.sql','003_catalogo.sql','004_registros.sql','005_referencias.sql','006_permisos.sql']){
    const sql=fs.readFileSync(path.join(__dirname,file),'utf8')
    for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean)) await db.query(statement)
    await db.beginTransaction()
    try{
      const [done]=await db.execute('SELECT 1 FROM versiones_traza WHERE version_id=? FOR UPDATE',[file])
      if(!done.length){
        if(file==='003_catalogo.sql')await require('../src/catalog.cjs').installCatalog(db)
        if(file==='004_registros.sql'){
          await db.execute("INSERT INTO permisos(codigo) VALUES ('record')")
          await db.execute("INSERT INTO roles_permisos(rol,permiso) SELECT nombre,'record' FROM roles WHERE nombre IN ('Administrador','Auditor','Revisor')")
        }
        await db.execute('INSERT INTO versiones_traza(version_id) VALUES (?)',[file])
      }
      await db.commit()
    }catch(err){await db.rollback();throw err}
  }
}
module.exports={upgrade}
