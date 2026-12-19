import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue(), {
    name: 'traza-simulacion',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/simulacion') req.url = '/simulacion.html'
        next()
      })
    }
  }],
  server: {
    fs: { allow: ['.', '../shared'] },
    host: '127.0.0.1',
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8786',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (out, req) => {
            if (req.headers.origin === 'http://127.0.0.1:5173' && req.headers.host === '127.0.0.1:5173')
              out.setHeader('origin', 'http://127.0.0.1:8786')
            else out.removeHeader('origin')
          })
        }
      }
    }
  },
  base: '/',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        simulacion: 'simulacion.html'
      }
    },
    outDir: 'dist'
  }
})
