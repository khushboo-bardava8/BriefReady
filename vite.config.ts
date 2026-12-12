import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function localApiReviewPlugin(): Plugin {
  return {
    name: 'local-api-review',
    configureServer(server) {
      server.middlewares.use('/api/review', async (req, res, next) => {
        try {
          // Load .env on the server side only; never exposed to browser code
          const env = loadEnv(server.config.mode, process.cwd(), '')
          process.env.GEMINI_API_KEY = env.GEMINI_API_KEY ?? ''

          const mod = await server.ssrLoadModule('/api/review.ts')
          await mod.default(req, res)
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), localApiReviewPlugin()],
})
