import app from './app.js'
import { ensureCache, startScheduler } from './routes/background.js'

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`)
  console.log(`📚 API available at http://localhost:${PORT}/api`)
  if (process.env.DISABLE_BG_CACHE === '1') return
  ensureCache().then(() => {
    console.log(`🖼️ Background images cached`)
    startScheduler()
  }).catch(err => {
    console.error('Failed to cache background images:', err.message)
    startScheduler()
  })
})