import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 10000
})

// 这些接口自身用 401 表达业务错误（如密码错误），不能触发“登录过期”跳转
const AUTH_ENDPOINTS = [
  '/auth/login',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-reset-token'
]

const isAuthEndpoint = (url = '') =>
  AUTH_ENDPOINTS.some((endpoint) => url.startsWith(endpoint))

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const requestUrl = error.config?.url || ''
    const hadToken = Boolean(error.config?.headers?.Authorization)

    // 只有“带着 token 的请求被拒绝”才视为登录失效；
    // 登录/找回密码等接口返回的 401 应当交给页面展示错误信息
    if (status === 401 && hadToken && !isAuthEndpoint(requestUrl)) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')

      const base = import.meta.env.BASE_URL || '/'
      const loginPath = `${base.replace(/\/$/, '')}/login`

      if (!window.location.pathname.startsWith(loginPath)) {
        const baseWithSlash = base.endsWith('/') ? base : `${base}/`
        const pathname = window.location.pathname
        // 去掉 /admin 前缀，得到 vue-router 内部路径
        const inAppPath = pathname.startsWith(baseWithSlash)
          ? `/${pathname.slice(baseWithSlash.length)}`
          : pathname
        const redirect = inAppPath + window.location.search
        window.location.replace(`${loginPath}?redirect=${encodeURIComponent(redirect)}`)
      }
    }
    return Promise.reject(error)
  }
)

export default api