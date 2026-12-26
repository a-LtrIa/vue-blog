import express from 'express'
import { authMiddleware, optionalAuth } from '../middleware/auth.js'
import db from '../config/database.js'
import { normalizeDates, normalizeDatesArray } from '../utils/date.js'

const router = express.Router()

const attachTags = (post) => {
  const tags = db.prepare(`
    SELECT t.id, t.name, t.slug
    FROM tags t
    JOIN post_tags pt ON t.id = pt.tag_id
    WHERE pt.post_id = ?
  `).all(post.id)
  return { ...post, tags }
}

router.get('/', optionalAuth, (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1)
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 200)
  const offset = (page - 1) * limit

  const status = req.user ? req.query.status : 'published'
  const categoryId = req.query.category_id
  const keyword = (req.query.q || '').trim()

  const conditions = []
  const params = []

  if (status) {
    conditions.push('p.status = ?')
    params.push(status)
  }

  if (categoryId) {
    conditions.push('p.category_id = ?')
    params.push(categoryId)
  }

  if (keyword) {
    conditions.push('(p.title LIKE ? OR p.excerpt LIKE ? OR p.content LIKE ?)')
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`)
  }

  const whereSql = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : ''

  const posts = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM posts p
    LEFT JOIN categories c ON p.category_id = c.id
    ${whereSql}
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset)

  const { total } = db.prepare(`
    SELECT COUNT(*) as total FROM posts p ${whereSql}
  `).get(...params)

  const postsWithTags = posts.map(attachTags)

  res.json({
    posts: normalizeDatesArray(postsWithTags),
    pagination: {
      page,
      limit,
      total
    }
  })
})

// 公开的站点文章概览（只统计已发布文章）
router.get('/overview', (req, res) => {
  const row = db.prepare(`
    SELECT COUNT(*) as postCount, COALESCE(SUM(view_count), 0) as totalViews
    FROM posts
    WHERE status = 'published'
  `).get()

  res.json({
    postCount: row.postCount,
    totalViews: row.totalViews
  })
})

router.get('/stats', authMiddleware, (req, res) => {
  const totalViewsRow = db.prepare('SELECT COALESCE(SUM(view_count), 0) as total FROM posts').get()
  const totalPostsRow = db.prepare('SELECT COUNT(*) as total FROM posts').get()
  const publishedRow = db.prepare("SELECT COUNT(*) as total FROM posts WHERE status = 'published'").get()
  const draftRow = db.prepare("SELECT COUNT(*) as total FROM posts WHERE status = 'draft'").get()

  const topPosts = db.prepare(`
    SELECT id, title, slug, view_count, status
    FROM posts
    ORDER BY view_count DESC
    LIMIT 5
  `).all()

  res.json({
    totalViews: totalViewsRow.total,
    totalPosts: totalPostsRow.total,
    publishedPosts: publishedRow.total,
    draftPosts: draftRow.total,
    topPosts: normalizeDatesArray(topPosts)
  })
})

router.get('/slug/:slug', optionalAuth, (req, res) => {
  const post = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM posts p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.slug = ?
  `).get(req.params.slug)

  if (!post || (post.status !== 'published' && !req.user)) {
    return res.status(404).json({ error: '文章不存在' })
  }

  // 只有已发布文章才计入浏览量
  if (post.status === 'published') {
    db.prepare('UPDATE posts SET view_count = view_count + 1 WHERE id = ?').run(post.id)
    post.view_count += 1
  }

  res.json(normalizeDates(attachTags(post)))
})

router.get('/:id', optionalAuth, (req, res) => {
  const post = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM posts p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.id = ?
  `).get(req.params.id)

  if (!post || (post.status !== 'published' && !req.user)) {
    return res.status(404).json({ error: '文章不存在' })
  }

  res.json(normalizeDates(attachTags(post)))
})

const syncTags = (postId, tags) => {
  db.prepare('DELETE FROM post_tags WHERE post_id = ?').run(postId)
  if (Array.isArray(tags) && tags.length > 0) {
    const insertTag = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)')
    for (const tagId of tags) {
      insertTag.run(postId, tagId)
    }
  }
}

router.post('/', authMiddleware, (req, res) => {
  const { title, slug, content, excerpt, cover_image, category_id, post_type = 'local', external_url, status = 'draft', tags = [] } = req.body

  if (!title || !slug) {
    return res.status(400).json({ error: '标题和 slug 不能为空' })
  }

  if (post_type === 'external' && !external_url) {
    return res.status(400).json({ error: '外部链接文章必须提供 external_url' })
  }

  const existing = db.prepare('SELECT id FROM posts WHERE slug = ?').get(slug)
  if (existing) {
    return res.status(400).json({ error: '该 slug 已存在' })
  }

  const result = db.prepare(`
    INSERT INTO posts (title, slug, content, excerpt, cover_image, category_id, post_type, external_url, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(title, slug, content || '', excerpt || '', cover_image || '', category_id || null, post_type, external_url || null, status)

  const postId = result.lastInsertRowid
  syncTags(postId, tags)

  res.status(201).json({ id: postId, message: '文章创建成功' })
})

router.put('/:id', authMiddleware, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id)
  if (!post) {
    return res.status(404).json({ error: '文章不存在' })
  }

  const body = req.body || {}
  const pick = (key, fallback) => (body[key] !== undefined ? body[key] : fallback)

  const next = {
    title: pick('title', post.title),
    slug: pick('slug', post.slug),
    content: pick('content', post.content),
    excerpt: pick('excerpt', post.excerpt),
    cover_image: pick('cover_image', post.cover_image),
    category_id: pick('category_id', post.category_id),
    post_type: pick('post_type', post.post_type),
    external_url: pick('external_url', post.external_url),
    status: pick('status', post.status)
  }

  if (!next.title || !next.slug) {
    return res.status(400).json({ error: '标题和 slug 不能为空' })
  }

  if (next.slug !== post.slug) {
    const existing = db.prepare('SELECT id FROM posts WHERE slug = ? AND id != ?').get(next.slug, post.id)
    if (existing) {
      return res.status(400).json({ error: '该 slug 已存在' })
    }
  }

  db.prepare(`
    UPDATE posts
    SET title = ?,
        slug = ?,
        content = ?,
        excerpt = ?,
        cover_image = ?,
        category_id = ?,
        post_type = ?,
        external_url = ?,
        status = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    next.title,
    next.slug,
    next.content || '',
    next.excerpt || '',
    next.cover_image || '',
    next.category_id || null,
    next.post_type,
    next.post_type === 'external' ? (next.external_url || null) : null,
    next.status,
    post.id
  )

  if (body.tags !== undefined) {
    syncTags(post.id, body.tags)
  }

  res.json({ message: '文章更新成功' })
})

router.delete('/:id', authMiddleware, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id)
  if (!post) {
    return res.status(404).json({ error: '文章不存在' })
  }

  db.prepare('DELETE FROM posts WHERE id = ?').run(post.id)

  res.json({ message: '文章删除成功' })
})

export default router