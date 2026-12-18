'use strict'
// Vite escribe dist/simulacion.html. El servidor Express sirve /simulacion
// desde simulacion/index.html, con rutas de recursos absolutas (/assets/...).
const fs = require('node:fs')
const path = require('node:path')
const dist = path.join(__dirname, 'dist')
const source = path.join(dist, 'simulacion.html')
const target = path.join(dist, 'simulacion', 'index.html')
if (fs.existsSync(source)) {
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.copyFileSync(source, target)
  fs.rmSync(source)
  console.log('dist/simulacion/index.html listo')
} else {
  throw Error('Falta dist/simulacion.html tras vite build')
}
