'use strict'
const assert = require('node:assert/strict')
const {randomUUID} = require('node:crypto')
const {createMySQLPool,checkMySQL} = require('../src/mysql.cjs')

async function test() {
  const pool = createMySQLPool()
  try {
    const db = await pool.getConnection()
    const login = 'test_' + randomUUID().slice(0,8)
    const a = randomUUID(), b = randomUUID()
    const query = (sql,...params)=>db.query(sql,params)
    const invalido = async (numero,sql,...args)=>
      assert.rejects(query(sql,...args),e=>[numero].flat().includes(e.errno))
    try {
      assert.equal((await checkMySQL(db)).db,'auditoria_itil')
      const [tablas] = await query('SELECT table_name FROM information_schema.tables WHERE table_schema=DATABASE() AND engine=\'InnoDB\'')
      assert.ok(tablas.length>=15)
      await db.beginTransaction()
      await query("INSERT INTO usuarios VALUES (?, 'Prueba Local','Auditor',0,REPEAT('0',64),REPEAT('0',128))",login)
      for (const id of [a,b]) {
        await query(`INSERT INTO auditorias
          (id,modo,organizacion,servicio,auditor,autorizacion,alcance,muestreo,periodo_inicio,periodo_fin,creada_por)
          VALUES (?,'Profesional','Empresa','Red','Prueba Local','Ref','Alcance local','Muestreo local',CURRENT_DATE,CURRENT_DATE,?)`,id,login)
        await query('INSERT INTO cronogramas VALUES (?,CURRENT_DATE,CURRENT_DATE,?)',id,login)
      }
      const prueba = `INSERT INTO pruebas (auditoria_id,control_id,muestra,criterio,resultado,justificacion,dictamen)
        VALUES (?,?,'ABC','Criterio','Resultado','Incumplido','Parcial')`
      await invalido([4025,3819],prueba,a,3)
      await query(prueba,a,0)
      await query(`INSERT INTO hallazgos VALUES (?,1,0,'Equipo TI','Condición','Criterio','Causa raíz',
        'Efecto real','Recomendación','Seguimiento',2,3,CURRENT_DATE,'Abierto')`,a)
      const evidencia = `INSERT INTO evidencias
        (auditoria_id,numero,control_id,archivo,contenido,sha256,fuente,descripcion,fecha,hallazgo_corregido)
        VALUES (?,?,?,'test.txt',?,UNHEX(SHA2(?,256)),'Prueba Local','Descripción',CURRENT_DATE,?)`
      await query(evidencia,a,1,0,'original','original',null)
      await invalido(1452,evidencia,a,2,1,'nuevo','nuevo',1)
      await query(evidencia,a,2,0,'nuevo','nuevo',1)
      await invalido(1062,evidencia,a,3,0,'otro','otro',1)
      await query("INSERT INTO actividades (auditoria_id,codigo) VALUES (?,'P')",a)
      const manual = `INSERT INTO actividades
        (auditoria_id,codigo,responsable,inicio_base,fin_base,inicio,fin,titulo,fase,prioridad,avance_manual,predecesora)
        VALUES (?,'M1',?,CURRENT_DATE,CURRENT_DATE,CURRENT_DATE,CURRENT_DATE,'Prueba','Seguimiento','Media',50,'P')`
      await invalido(1452,manual,b,login)
      await query(manual,a,login)
      const solicitud = `INSERT INTO reprogramaciones
        (auditoria_id,numero,actividad,inicio_anterior,fin_anterior,inicio_propuesto,fin_propuesto,motivo,solicitante,fecha_solicitud)
        VALUES (?,?,'M1',CURRENT_DATE,CURRENT_DATE,CURRENT_DATE,CURRENT_DATE+INTERVAL 1 DAY,'Más tiempo',?,CURRENT_DATE)`
      await query(solicitud,a,1,login)
      await invalido(1062,solicitud,a,2,login)
    } finally {
      await db.rollback()
      db.release()
    }
    const [rows] = await pool.query('SELECT 1 FROM usuarios WHERE login=?',[login])
    assert.equal(rows.length,0)
    console.log('Integridad relacional comprobada. Transacción revertida.')
  } finally {
    await pool.end()
  }
}
test().catch(e=>{console.error(e.message);process.exitCode=1})
