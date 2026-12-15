import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    'process.env': JSON.stringify({ NODE_ENV: 'production' }),
  },
  build: {
    outDir: 'dist-answerer-question-incentive',
    emptyOutDir: true,
    lib: {
      entry: 'src/answererQuestionIncentiveStandalone.jsx',
      name: 'AnswererQuestionIncentiveStandalone',
      formats: ['iife'],
      fileName: () => 'app.js',
      cssFileName: 'app',
    },
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => (
          assetInfo.name === 'style.css' || assetInfo.name === 'app.css'
            ? 'app.css'
            : '[name].[ext]'
        ),
      },
    },
  },
})
