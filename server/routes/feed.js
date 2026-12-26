import express from 'express'
import db from '../config/database.js'

const router = express.Router()

const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

const stripMarkdown = (md = '') =>
  String(md)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const getSettingsMap = () => {
  const rows = db.prepare('SELECT key, value FROM settings').all()
  return Object.fromEntries(rows.map((row) => [row.key, row.value]))
}

const getBaseUrl = (req) => {
  const settings = getSettingsMap()
  const configured = (settings.site_url || '').trim()
  if (configured) {
    return configured.replace(/\/+$/, '')
  }
  return `${req.protocol}://${req.get('host')}`
}

router.get('/rss.xml', (req, res) => {
  const settings = getSettingsMap()
  const baseUrl = getBaseUrl(req)
  const siteName = settings.site_name || '我的博客'
  const siteDescription = settings.site_description || '记录技术、生活与思考'

  const posts = db.prepare(`
    SELECT title, slug, excerpt, content, created_at, updated_at
    FROM posts
    WHERE status = 'published'
    ORDER BY created_at DESC
    LIMIT 50
  `).all()

  const lastBuildDate = posts.length
    ? new Date(posts[0].updated_at || posts[0].created_at).toUTCString()
    : new Date().toUTCString()

  const items = posts.map((post) => {
    const link = `${baseUrl}/?read=${encodeURIComponent(post.slug)}`
    const description = post.excerpt || stripMarkdown(post.content).slice(0, 200)
    const pubDate = new Date(post.created_at).toUTCString()
    return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(description)}</description>
    </item>`
  }).join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteName)}</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>${escapeXml(siteDescription)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${escapeXml(`${baseUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`

  res.type('application/rss+xml; charset=utf-8')
  res.set('Cache-Control', 'public, max-age=600')
  res.send(xml)
})

router.get('/sitemap.xml', (req, res) => {
  const baseUrl = getBaseUrl(req)
  const posts = db.prepare(`
    SELECT slug, updated_at, created_at
    FROM posts
    WHERE status = 'published'
    ORDER BY created_at DESC
  `).all()

  const staticUrls = ['/', '/articles', '/tools', '/resources'].map((path) => {
    return `  <url>
    <loc>${escapeXml(`${baseUrl}${path === '/' ? '/' : path}`)}</loc>
    <changefreq>daily</changefreq>
  </url>`
  })

  const postUrls = posts.map((post) => {
    const lastmod = new Date(post.updated_at || post.created_at).toISOString()
    return `  <url>
    <loc>${escapeXml(`${baseUrl}/?read=${encodeURIComponent(post.slug)}`)}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`
  })

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticUrls, ...postUrls].join('\n')}
</urlset>`

  res.type('application/xml; charset=utf-8')
  res.set('Cache-Control', 'public, max-age=600')
  res.send(xml)
})

export default router