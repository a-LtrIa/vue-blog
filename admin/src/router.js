import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from './stores/auth.js'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('./views/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/forgot-password',
    name: 'ForgotPassword',
    component: () => import('./views/ForgotPassword.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/reset-password',
    name: 'ResetPassword',
    component: () => import('./views/ResetPassword.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    component: () => import('./views/Layout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: () => import('./views/Dashboard.vue')
      },
      {
        path: 'posts',
        name: 'Posts',
        component: () => import('./views/Posts.vue')
      },
      {
        path: 'posts/new',
        name: 'PostNew',
        component: () => import('./views/PostEdit.vue')
      },
      {
        path: 'posts/:id/edit',
        name: 'PostEdit',
        component: () => import('./views/PostEdit.vue')
      },
      {
        path: 'categories',
        name: 'Categories',
        component: () => import('./views/Categories.vue')
      },
      {
        path: 'tags',
        name: 'Tags',
        component: () => import('./views/Tags.vue')
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('./views/Settings.vue')
      },
      {
        path: 'backgrounds',
        name: 'Backgrounds',
        component: () => import('./views/Backgrounds.vue')
      },
      {
        path: 'tools',
        name: 'Tools',
        component: () => import('./views/Tools.vue')
      },
      {
        path: 'tools/new',
        name: 'ToolNew',
        component: () => import('./views/ToolEdit.vue')
      },
      {
        path: 'tools/:id/edit',
        name: 'ToolEdit',
        component: () => import('./views/ToolEdit.vue')
      },
      {
        path: 'resources',
        name: 'Resources',
        component: () => import('./views/Resources.vue')
      },
      {
        path: 'resources/new',
        name: 'ResourceNew',
        component: () => import('./views/ResourceEdit.vue')
      },
      {
        path: 'resources/:id/edit',
        name: 'ResourceEdit',
        component: () => import('./views/ResourceEdit.vue')
      },
      {
        path: 'announcements',
        name: 'Announcements',
        component: () => import('./views/Announcements.vue')
      },
      {
        path: 'announcements/new',
        name: 'AnnouncementNew',
        component: () => import('./views/AnnouncementEdit.vue')
      },
      {
        path: 'announcements/:id/edit',
        name: 'AnnouncementEdit',
        component: () => import('./views/AnnouncementEdit.vue')
      },
      {
        path: 'friend-links',
        name: 'FriendLinks',
        component: () => import('./views/FriendLinks.vue')
      },
      {
        path: 'friend-links/new',
        name: 'FriendLinkNew',
        component: () => import('./views/FriendLinkEdit.vue')
      },
      {
        path: 'friend-links/:id/edit',
        name: 'FriendLinkEdit',
        component: () => import('./views/FriendLinkEdit.vue')
      },
      {
        path: 'music',
        name: 'Music',
        component: () => import('./views/Music.vue')
      },
      {
        path: 'music/new',
        name: 'MusicNew',
        component: () => import('./views/MusicEdit.vue')
      },
      {
        path: 'music/:id/edit',
        name: 'MusicEdit',
        component: () => import('./views/MusicEdit.vue')
      },
      {
        path: 'feedback',
        name: 'Feedback',
        component: () => import('./views/Feedback.vue')
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory('/admin/'),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

// 只允许应用内相对路径，避免开放重定向
const resolveRedirect = (redirect) => {
  if (typeof redirect !== 'string') return '/'
  if (!redirect.startsWith('/') || redirect.startsWith('//')) return '/'
  return redirect
}

router.beforeEach((to) => {
  const authStore = useAuthStore()

  if (to.meta.requiresAuth !== false && !authStore.isAuthenticated) {
    const query = to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : {}
    return { name: 'Login', query }
  }

  if (to.name === 'Login' && authStore.isAuthenticated) {
    return resolveRedirect(to.query.redirect)
  }

  return true
})

const ROUTE_TITLES = {
  Dashboard: '仪表盘',
  Posts: '文章管理',
  PostEdit: '编辑文章',
  Categories: '分类管理',
  Tags: '标签管理',
  Music: '音乐管理',
  MusicEdit: '编辑音乐',
  Tools: '工具管理',
  ToolEdit: '编辑工具',
  Resources: '资源管理',
  ResourceEdit: '编辑资源',
  Announcements: '公告管理',
  AnnouncementEdit: '编辑公告',
  FriendLinks: '友链管理',
  FriendLinkEdit: '编辑友链',
  Backgrounds: '背景管理',
  Feedback: '留言管理',
  Settings: '站点设置',
  Login: '登录',
  ForgotPassword: '忘记密码',
  ResetPassword: '重置密码'
}

router.afterEach((to) => {
  const title = ROUTE_TITLES[to.name] || ''
  document.title = title ? `${title} - 后台管理` : '后台管理'
})

export default router
