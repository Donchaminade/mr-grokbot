import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Sert /api/* en développement avec les mêmes handlers que Vercel. */
function devApi(env: Record<string, string>): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      Object.assign(process.env, env)
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? ''
        if (!url.startsWith('/api/')) return next()
        const name = url.slice(5).split('?')[0]
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`)
          let raw = ''
          for await (const chunk of req) raw += chunk
          const r = req as typeof req & { body?: unknown }
          try { r.body = raw ? JSON.parse(raw) : undefined } catch { r.body = undefined }
          const out = res as typeof res & { status: (n: number) => typeof res; json: (b: unknown) => void }
          out.status = (n: number) => { res.statusCode = n; return res as never }
          out.json = (b: unknown) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)) }
          await mod.default(req, out)
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: String(e) }))
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss(), devApi({ ADMIN_PASSCODE: env.ADMIN_PASSCODE ?? '' })],
    build: { target: 'es2022', chunkSizeWarningLimit: 600 },
  }
})
