import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { chessArchive } from './server/archive'

export default defineConfig({ plugins: [react(), chessArchive] })
