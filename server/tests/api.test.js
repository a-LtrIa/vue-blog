import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import net from 'node:net'

const __dirname = dirname(fileURLToPath(import.meta.url))
const serverDir = join(__dirname, '..')

let child
let baseUrl
let tempDir
let token

const getFreePort = () => new Promise((resolve, reject) => {
  const srv = net.createServer()
  srv.listen(0, '127.0.0.1', () => {
    const { port } = srv.address()
    srv.close(() => resolve(port))
  })
  srv.on('error', reject)
})

const request = async (path, { method = 'GET', body, auth = false, headers = {} } = {}) => {
  const finalHeaders = { ...headers }
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json'
  if (auth && token) finalHeaders.Authorization = `Bearer ${token}`
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const contentType = res.headers.get('content-type') || ''
  const data = contentType.includes('json') ? await res.json() : await res.text()
  return { status: res.status, data, headers: res.headers }
}

before(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'vue-blog-test-'))
  const port = await getFreePort()
  baseUrl = `http://127.0.0.1:${port}`

  child = spawn(process.execPath, ['index.js'], {
    cwd: serverDir,
    env: {
      ...process.env,
      PORT: String(port),
      BLOG_DB_PATH: join(tempDir, 'test.db'),
      DISABLE_BG_CACHE: '1',
      LOGIN_MAX_FAILURES: '5'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })

  let stderr = ''
  child.stderr.on('data', (d) => { stderr += d.toString() })

  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`)
      if (res.ok) return
    } catch { /* server not ready yet */ }
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error(`Server did not start in time. stderr: ${stderr}`)
})

after(() => {
  if (child && !child.killed) child.kill('SIGTERM')
  if (tempDir) rmSync(tempDir, { recursive: true, force: true })
})

test('健康检查与未知 API 返回 JSON 404', async () => {
  const health = await request('/api/health')
  assert.equal(health.status, 200)
  assert.equal(health.data.status, 'ok')

  const notFound = await request('/api/does-not-exist')
  assert.equal(notFound.status, 404)
  assert.deepEqual(notFound.data, { error: '接口不存在' })
})

test('登录：错误密码 401，正确密码返回 token', async () => {
  const wrong = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'wrong-password' }
  })
  assert.equal(wrong.status, 401)

  const ok = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'admin123' }
  })
  assert.equal(ok.status, 200)
  assert.ok(ok.data.token)
  token = ok.data.token
})

test('草稿与已发布文章隔离，正确鉴权后可见草稿', async () => {
  const category = await request('/api/categories', {
    method: 'POST', auth: true,
    body: { name: '测试分类', slug: 'test-cat' }
  })
  assert.equal(category.status, 201)
  const categoryId = category.data.id

  const tag = await request('/api/tags', {
    method: 'POST', auth: true,
    body: { name: '测试标签' }
  })
  assert.equal(tag.status, 201)
  const tagId = tag.data.id

  const draft = await request('/api/posts', {
    method: 'POST', auth: true,
    body: {
      title: '草稿文章',
      slug: 'draft-post',
      content: '草稿里的秘密关键词 secret-draft-word',
      status: 'draft',
      category_id: categoryId,
      tags: [tagId]
    }
  })
  assert.equal(draft.status, 201)

  const published = await request('/api/posts', {
    method: 'POST', auth: true,
    body: {
      title: '公开文章 <test>',
      slug: 'public-post',
      excerpt: '摘要',
      content: '# 正文\n\n这里有一个独特关键词 zebra-quartz-7788 用于搜索',
      status: 'published',
      category_id: categoryId,
      tags: [tagId]
    }
  })
  assert.equal(published.status, 201)

  // 未登录：只能看到已发布文章
  const publicList = await request('/api/posts?limit=10')
  assert.equal(publicList.status, 200)
  assert.equal(publicList.data.pagination.total, 1)
  assert.equal(publicList.data.posts[0].slug, 'public-post')

  const publicDraftFilter = await request('/api/posts?status=draft')
  assert.equal(publicDraftFilter.data.posts.every((p) => p.status === 'published'), true)

  // 未登录访问草稿详情 / 草稿 slug 均为 404
  const draftById = await request(`/api/posts/${draft.data.id}`)
  assert.equal(draftById.status, 404)
  const draftBySlug = await request('/api/posts/slug/draft-post')
  assert.equal(draftBySlug.status, 404)

  // 登录后可看到全部与草稿
  const adminList = await request('/api/posts?limit=10', { auth: true })
  assert.equal(adminList.data.pagination.total, 2)
  assert.equal(adminList.data.posts.length, 2)
  const adminDraft = await request(`/api/posts/${draft.data.id}`, { auth: true })
  assert.equal(adminDraft.status, 200)
  assert.equal(adminDraft.data.slug, 'draft-post')
})

test('搜索覆盖正文、摘要与标题，并受公开/登录权限约束', async () => {
  const byContent = await request('/api/posts?q=zebra-quartz-7788')
  assert.equal(byContent.status, 200)
  assert.equal(byContent.data.posts.length, 1)
  assert.equal(byContent.data.posts[0].slug, 'public-post')

  const byTitle = await request(`/api/posts?q=${encodeURIComponent('公开文章')}`)
  assert.equal(byTitle.data.posts.length, 1)

  // 游客搜不到草稿正文
  const draftAsGuest = await request('/api/posts?q=secret-draft-word')
  assert.equal(draftAsGuest.data.posts.length, 0)

  // 登录后能搜到草稿
  const draftAsAdmin = await request('/api/posts?q=secret-draft-word', { auth: true })
  assert.equal(draftAsAdmin.data.posts.length, 1)
  assert.equal(draftAsAdmin.data.posts[0].slug, 'draft-post')
})

test('分页与站点概览统计正确', async () => {
  const page1 = await request('/api/posts?limit=1&page=1')
  assert.equal(page1.data.posts.length, 1)
  assert.equal(page1.data.pagination.total, 1)
  assert.equal(page1.data.pagination.limit, 1)

  // 超大的 limit 会被限制在 200 以内
  const capped = await request('/api/posts?limit=9999')
  assert.equal(capped.status, 200)

  // 访问已发布文章详情计数 +1
  const detail = await request('/api/posts/slug/public-post')
  assert.equal(detail.status, 200)
  assert.equal(detail.data.view_count, 1)

  const overview = await request('/api/posts/overview')
  assert.equal(overview.status, 200)
  assert.equal(overview.data.postCount, 1)
  assert.ok(overview.data.totalViews >= 1)

  // 分类 / 标签文章数只统计已发布内容
  const tags = await request('/api/tags')
  const testTag = tags.data.find((t) => t.name === '测试标签')
  assert.equal(testTag.post_count, 1)

  const categories = await request('/api/categories')
  const testCategory = categories.data.find((c) => c.name === '测试分类')
  assert.equal(testCategory.post_count, 1)
})

test('更新文章：鉴权、重复 slug 校验、可清空分类字段', async () => {
  const post = await request('/api/posts/slug/public-post', { auth: true })
  const postId = post.data.id

  const noAuth = await request(`/api/posts/${postId}`, { method: 'PUT', body: { title: 'x' } })
  assert.equal(noAuth.status, 401)

  const duplicate = await request('/api/posts', {
    method: 'POST', auth: true,
    body: { title: '重复', slug: 'public-post', content: 'x', status: 'draft' }
  })
  assert.equal(duplicate.status, 400)

  const cleared = await request(`/api/posts/${postId}`, {
    method: 'PUT', auth: true,
    body: { category_id: null, tags: [] }
  })
  assert.equal(cleared.status, 200)

  const updated = await request(`/api/posts/${postId}`, { auth: true })
  assert.equal(updated.data.category_id, null)
  assert.deepEqual(updated.data.tags, [])
  assert.equal(updated.data.title, '公开文章 <test>')
})

test('受保护接口未登录返回 401', async () => {
  for (const path of ['/api/posts/stats', '/api/background/list']) {
    const res = await request(path)
    assert.equal(res.status, 401, `${path} should require auth`)
  }

  const authed = await request('/api/posts/stats', { auth: true })
  assert.equal(authed.status, 200)
})

test('留言：提交、回复校验与响应结构', async () => {
  const created = await request('/api/feedback', {
    method: 'POST',
    body: { username: 'tester', email: '', content: '你好，这是一条测试留言', is_public: true }
  })
  assert.equal(created.status, 200)
  assert.equal(created.data.success, true)
  const feedbackId = created.data.data.id

  const replyNoAuth = await request(`/api/feedback/${feedbackId}/reply`, {
    method: 'PUT', body: { reply: 'x' }
  })
  assert.equal(replyNoAuth.status, 401)

  const replyMissing = await request('/api/feedback/999999/reply', {
    method: 'PUT', auth: true, body: { reply: 'x' }
  })
  assert.equal(replyMissing.status, 404)

  const replyEmpty = await request(`/api/feedback/${feedbackId}/reply`, {
    method: 'PUT', auth: true, body: { reply: '   ' }
  })
  assert.equal(replyEmpty.status, 400)

  const replied = await request(`/api/feedback/${feedbackId}/reply`, {
    method: 'PUT', auth: true, body: { reply: '谢谢反馈' }
  })
  assert.equal(replied.status, 200)
  assert.equal(replied.data.data.reply, '谢谢反馈')
  assert.ok(replied.data.data.reply_created_at)
})

test('RSS 与 sitemap：只包含已发布文章且正确转义', async () => {
  const rss = await request('/rss.xml')
  assert.equal(rss.status, 200)
  assert.ok(rss.headers.get('content-type').includes('application/rss+xml'))
  assert.ok(rss.data.includes('公开文章 &lt;test&gt;'))
  assert.ok(rss.data.includes('public-post'))
  assert.ok(!rss.data.includes('draft-post'))

  const sitemap = await request('/sitemap.xml')
  assert.equal(sitemap.status, 200)
  assert.ok(sitemap.headers.get('content-type').includes('application/xml'))
  assert.ok(sitemap.data.includes('/articles'))
  assert.ok(sitemap.data.includes('public-post'))
  assert.ok(!sitemap.data.includes('draft-post'))
})

test('登录失败限流：达到阈值后返回 429', async () => {
  // 达到阈值 5 次
  for (let i = 0; i < 5; i++) {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: `wrong-${i}` }
    })
    assert.equal(res.status, 401)
  }

  const blocked = await request('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'admin123' }
  })
  assert.equal(blocked.status, 429)
  assert.ok(Number(blocked.headers.get('retry-after')) > 0)
})