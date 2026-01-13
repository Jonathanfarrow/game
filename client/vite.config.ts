import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 5173,
    fs: {
      // Allow serving files from outside the project root
      allow: ['..', '.']
    }
  },
  // Copy public directory contents, including any symlinks
  publicDir: 'public',
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development')
  }
})

