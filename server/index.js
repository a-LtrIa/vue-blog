import express from 'express'
import cors from 'cors'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { existsSync, mkdirSync } from 'fs'

import authRoutes from './routes/auth.js'
import postsRoutes from './routes/posts.js'
import categoriesRoutes from './routes/categories.js'
import tagsRoutes from './routes/tags.js'
import settingsRoutes from './routes/settings.js'
import uploadRoutes from './routes/upload.js'
import backgroundRoutes, { ensureCache, startScheduler } from './routes/background.js'
import visitsRoutes from './routes/visits.js'
import toolsRoutes from './routes/tools.js'
import resourcesRoutes from './routes/resources.js'
import announcementsRoutes from './routes/announcements.js'
import friendLinksRoutes from './routes/friend-links.js'
import musicRoutes from './routes/music.js'
import feedbackRoutes from './routes/feedback.js'
import emailRoutes from './routes/email.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const dataDir = join(__dirname, 'data')
if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true })
}

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use('/uploads', express.static(join(__dirname, 'uploads')))
app.use('/cache/backgrounds', express.static(join(__dirname, 'cache', 'backgrounds')))

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.use('/api/auth', authRoutes)
app.use('/api/posts', postsRoutes)
app.use('/api/categories', categoriesRoutes)
app.use('/api/tags', tagsRoutes)
app.use('/api/settings', settingsRoutes)
app.use('/api/upload', uploadRoutes)
app.use('/api/background', backgroundRoutes)
app.use('/api/visits', visitsRoutes)
app.use('/api/tools', toolsRoutes)
app.use('/api/resources', resourcesRoutes)
app.use('/api/announcements', announcementsRoutes)
app.use('/api/friend-links', friendLinksRoutes)
app.use('/api/music', musicRoutes)
app.use('/api/feedback', feedbackRoutes)
app.use('/api/email', emailRoutes)

// 未匹配的 API 路由统一返回 JSON 404，避免返回 HTML
app.use('/api', (req, res) => {
  res.status(404).json({ error: '接口不存在' })
})

// 生产环境：如果已构建前端产物，可由服务端直接托管（含 History 路由回退）
const adminDist = join(__dirname, '..', 'admin', 'dist')
if (existsSync(join(adminDist, 'index.html'))) {
  app.use('/admin', express.static(adminDist))
  app.get(['/admin', '/admin/*'], (req, res) => {
    res.sendFile(join(adminDist, 'index.html'))
  })
}

const clientDist = join(__dirname, '..', 'client', 'dist')
if (existsSync(join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist))
  app.get('*', (req, res) => {
    res.sendFile(join(clientDist, 'index.html'))
  })
}

app.use((err, req, res, next) => {
  console.error('Error:', err)
  const status = err.status || err.statusCode || 500
  res.status(status).json({ error: status === 500 ? '服务器内部错误' : err.message })
})

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`)
  console.log(`📚 API available at http://localhost:${PORT}/api`)
  ensureCache().then(() => {
    console.log(`🖼️ Background images cached`)
    startScheduler()
  }).catch(err => {
    console.error('Failed to cache background images:', err.message)
    startScheduler()
  })
})
