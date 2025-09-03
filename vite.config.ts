import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),tailwindcss()],
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: {
          'leaflet': ['leaflet'],
          'react-leaflet': ['react-leaflet'],
          'topojson': ['topojson-client']
        }
      }
    }
  },
  optimizeDeps: {
    include: ['leaflet', 'react-leaflet', 'topojson-client'],
    exclude: ['/public/maps/*.topojson']
  },
  server: {
    fs: {
      strict: false
    }
  }
})
