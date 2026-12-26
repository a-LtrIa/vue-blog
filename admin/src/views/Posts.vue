<template>
  <div>
    <div class="page-header">
      <h1>文章管理</h1>
      <router-link to="/posts/new" class="btn btn-primary">写文章</router-link>
    </div>

    <div class="card">
      <div class="toolbar">
        <div class="toolbar-left">
          <select v-model="filters.status" class="filter-select" @change="handleFilterChange">
            <option value="">全部状态</option>
            <option value="published">已发布</option>
            <option value="draft">草稿</option>
          </select>
          <select v-model="filters.category_id" class="filter-select" @change="handleFilterChange">
            <option value="">全部分类</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
          </select>
          <input
            v-model="filters.q"
            type="text"
            class="search-input"
            placeholder="搜索标题或摘要..."
            @keyup.enter="handleFilterChange"
          />
          <button class="btn btn-secondary btn-sm" @click="handleFilterChange">搜索</button>
        </div>
        <span class="total-count">共 {{ pagination.total }} 篇</span>
      </div>

      <div v-if="errorMessage" class="error-bar">{{ errorMessage }}</div>

      <table class="table">
        <thead>
          <tr>
            <th>标题</th>
            <th>类型</th>
            <th>分类</th>
            <th>标签</th>
            <th>状态</th>
            <th>浏览</th>
            <th>创建时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="post in posts" :key="post.id">
            <td>{{ post.title }}</td>
            <td>
              <span :class="['badge', post.post_type === 'external' ? 'badge-info' : 'badge-success']">
                {{ post.post_type === 'external' ? '外链' : '站内' }}
              </span>
            </td>
            <td>{{ post.category_name || '未分类' }}</td>
            <td>
              <span v-for="tag in post.tags" :key="tag.id" class="badge badge-info" style="margin-right: 4px;">
                {{ tag.name }}
              </span>
            </td>
            <td>
              <span :class="['badge', post.status === 'published' ? 'badge-success' : 'badge-warning']">
                {{ post.status === 'published' ? '已发布' : '草稿' }}
              </span>
            </td>
            <td>{{ post.view_count }}</td>
            <td>{{ formatDate(post.created_at) }}</td>
            <td class="actions">
              <router-link :to="`/posts/${post.id}/edit`" class="btn btn-secondary btn-sm">编辑</router-link>
              <button @click="handleToggleStatus(post)" class="btn btn-secondary btn-sm" :disabled="togglingId === post.id">
                {{ post.status === 'published' ? '转为草稿' : '发布' }}
              </button>
              <button @click="handleDelete(post.id)" class="btn btn-danger btn-sm">删除</button>
            </td>
          </tr>
          <tr v-if="!loading && posts.length === 0">
            <td colspan="8" style="text-align: center; color: #999;">暂无文章</td>
          </tr>
        </tbody>
      </table>

      <div v-if="pagination.total > 0" class="pagination">
        <button class="btn btn-secondary btn-sm" :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
        <span class="page-info">第 {{ page }} / {{ totalPages }} 页</span>
        <button class="btn btn-secondary btn-sm" :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { postsApi, categoriesApi } from '../api/modules.js'
import { parseDate } from '../utils/date.js'

const PAGE_SIZE = 10

const posts = ref([])
const categories = ref([])
const loading = ref(false)
const errorMessage = ref('')
const togglingId = ref(null)
const page = ref(1)
const pagination = reactive({ total: 0, limit: PAGE_SIZE, page: 1 })
const filters = reactive({
  status: '',
  category_id: '',
  q: ''
})

const totalPages = computed(() => Math.max(Math.ceil(pagination.total / PAGE_SIZE), 1))

const formatDate = (dateStr) => {
  return parseDate(dateStr).toLocaleDateString('zh-CN')
}

const loadPosts = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const params = { page: page.value, limit: PAGE_SIZE }
    if (filters.status) params.status = filters.status
    if (filters.category_id) params.category_id = filters.category_id
    if (filters.q.trim()) params.q = filters.q.trim()

    const { data } = await postsApi.getAll(params)
    posts.value = data.posts
    Object.assign(pagination, data.pagination)
  } catch (err) {
    console.error('加载文章失败', err)
    errorMessage.value = err.response?.data?.error || '加载文章失败'
  } finally {
    loading.value = false
  }
}

const loadCategories = async () => {
  try {
    const { data } = await categoriesApi.getAll()
    categories.value = data
  } catch (err) {
    console.error('加载分类失败', err)
  }
}

const handleFilterChange = () => {
  page.value = 1
  loadPosts()
}

const goPage = (target) => {
  if (target < 1 || target > totalPages.value) return
  page.value = target
  loadPosts()
}

const handleToggleStatus = async (post) => {
  const nextStatus = post.status === 'published' ? 'draft' : 'published'
  togglingId.value = post.id
  errorMessage.value = ''
  try {
    await postsApi.update(post.id, { status: nextStatus })
    post.status = nextStatus
  } catch (err) {
    errorMessage.value = err.response?.data?.error || '更新状态失败'
  } finally {
    togglingId.value = null
  }
}

const handleDelete = async (id) => {
  if (!confirm('确定要删除这篇文章吗？')) return

  try {
    await postsApi.delete(id)
    // 当前页删空后回到上一页
    if (posts.value.length === 1 && page.value > 1) {
      page.value -= 1
    }
    await loadPosts()
  } catch (err) {
    alert(err.response?.data?.error || '删除失败')
  }
}

onMounted(() => {
  loadCategories()
  loadPosts()
})
</script>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.filter-select,
.search-input {
  padding: 6px 10px;
  border: 1px solid var(--color-hairline, #ddd);
  border-radius: 6px;
  font-size: 13px;
  background: #fff;
  outline: none;
}

.search-input {
  width: 200px;
}

.search-input:focus,
.filter-select:focus {
  border-color: var(--color-primary, #0066cc);
}

.total-count {
  font-size: 13px;
  color: var(--color-ink-muted-48, #7a7a7a);
}

.error-bar {
  margin-bottom: 12px;
  padding: 8px 12px;
  border-radius: 6px;
  background: #fdecea;
  color: #c0392b;
  font-size: 13px;
}

.pagination {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}

.page-info {
  font-size: 13px;
  color: var(--color-ink-muted-48, #7a7a7a);
}
</style>