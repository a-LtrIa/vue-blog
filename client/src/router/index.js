import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import ArticleRepo from '../views/ArticleRepo.vue'
import ToolsRepo from '../views/ToolsRepo.vue'
import ResourcesRepo from '../views/ResourcesRepo.vue'
import NotFound from '../views/NotFound.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: HomeView,
    meta: { title: '' }
  },
  {
    path: '/articles',
    name: 'Articles',
    component: ArticleRepo,
    meta: { title: '文章仓库' }
  },
  {
    path: '/tools',
    name: 'Tools',
    component: ToolsRepo,
    meta: { title: '小工具' }
  },
  {
    path: '/resources',
    name: 'Resources',
    component: ResourcesRepo,
    meta: { title: '资源分享' }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: NotFound,
    meta: { title: '页面不存在' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

router.afterEach((to) => {
  const siteName = 'ALT的笔记本'
  if (!to.meta?.title) {
    document.title = siteName
  } else {
    document.title = `${to.meta.title} - ${siteName}`
  }
})

export default router
