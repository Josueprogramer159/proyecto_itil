'use strict'
const {createHash}=require('node:crypto')
const {createMySQLPool,checkMySQL}=require('../src/mysql.cjs')
const {instalar}=require('./install.cjs')
const {validate}=require('../src/domain.cjs')
const {reconstruct}=require('../src/repository.cjs')
const assert=require('node:assert/strict')
const tables=['usuarios','auditorias','cronogramas','actividades','reprogramaciones','pruebas','hallazgos','evidencias','informes','eventos','antecedentes_importados']
async function fingerprint(pool){
  const result={}
  for(const table of tables){
    const [rows]=await pool.query('SELECT * FROM ??',[table])
    const hashes=rows.map(r=>createHash('sha256').update(JSON.stringify(r)).digest('hex')).sort()
    result[table]={count:rows.length,digest:createHash('sha256').update(hashes.join('')).digest('hex')}
  }
  return result
}
async function run(suffix){
  const p=createMySQLPool(suffix)
  try{
    assert.equal((await checkMySQL(p)).db,'auditoria_itil'+suffix)
    const before=await fingerprint(p)
    await instalar(suffix)
    assert.deepEqual(await fingerprint(p),before)
    for(const {id} of (await p.query('SELECT id FROM auditorias'))[0])validate(await reconstruct(p,id))
    const [stats]=await p.query(`SELECT categoria,COUNT(*) AS n FROM practicas GROUP BY categoria ORDER BY categoria`)
    assert.deepEqual(stats.map(s=>Number(s.n)),[14,17,3])
    for(const [table,size] of Object.entries({svc:6,principios:7,dimensiones:4,controles:46})){
      const [[r]]=await p.query('SELECT COUNT(*) AS n FROM ??',[table])
      assert.equal(Number(r.n),size)
    }
    console.log('OK · filas originales y expedientes verificados',Object.fromEntries(tables.map(t=>[t,before[t].count])))
  }finally{await p.end()}
}
run(process.argv.includes('--dev')?'_dev':'').catch(e=>{console.error(e.code||e.message);process.exitCode=1})
