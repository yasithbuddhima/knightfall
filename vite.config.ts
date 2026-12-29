import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { chessArchive } from './server/archive'

export default defineConfig({
  plugins: [react(), chessArchive],
  optimizeDeps: { include: ['h264-mp4-encoder'] },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core')) return 'three-core'
          if (id.includes('/three/build/three.module')) return 'three-renderer'
        },
      },
    },
  },
})
