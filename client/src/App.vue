<template>
  <div id="app">
    <!-- Global Background with Cinematic Effect -->
    <div class="global-background">
      <div
        class="bg-image"
        :class="{ 'loaded': bgLoaded }"
        :style="bgLoaded ? { backgroundImage: `url(${bgImage})` } : {}"
      >
        <div class="bg-gradient"></div>
        <div class="bg-vignette"></div>
        <div class="bg-noise"></div>
      </div>
    </div>

    <!-- Router View -->
    <router-view
      :posts="posts"
      :categories="categories"
      :tags="tags"
      :settings="settings"
      :socialLinks="socialLinks"
      :bgImage="bgImage"
      :bgLoaded="bgLoaded"
      @update:showWelcome="showWelcome = $event"
    />

    <FloatingActions v-if="!showWelcome" :bg-image="bgImage" />
  </div>
</template>

<script setup>
import { ref, onMounted, provide } from 'vue'
import { settingsApi, categoriesApi, postsApi, tagsApi, backgroundApi } from './api/index.js'
import FloatingActions from './components/FloatingActions.vue'

const bgImage = ref('')
const bgLoaded = ref(false)
const showWelcome = ref(false)

provide('showWelcome', showWelcome)

const settings = ref({
  site_name: 'ALT的笔记本',
  site_description: '',
  author_name: '',
  author_bio: '',
  background_url: '',
  avatar_url: ''
})

const socialLinks = ref([])
const categories = ref([])
const posts = ref([])
const tags = ref([])
const siteStats = ref({ postCount: 0, totalViews: 0 })

provide('siteStats', siteStats)

const loadBackground = async () => {
  try {
    const res = await backgroundApi.getRandom()
    if (res.data.url) {
      bgImage.value = res.data.url
      preloadImage(bgImage.value)
      return
    }
  } catch (error) {
    console.error('背景图片API请求失败', error)
  }
  bgImage.value = 'https://www.loliapi.com/acg/'
  preloadImage(bgImage.value)
}



const fetchData = async () => {
  try {
    const [settingsRes, socialRes, categoriesRes, postsRes, tagsRes, overviewRes] = await Promise.all([
      settingsApi.getAll(),
      settingsApi.getSocialLinks(),
      categoriesApi.getAll(),
      postsApi.getAll({ status: 'published', limit: 3 }),
      tagsApi.getAll(),
      postsApi.getOverview().catch(() => ({ data: { postCount: 0, totalViews: 0 } }))
    ])

    settings.value = { ...settings.value, ...settingsRes.data }
    socialLinks.value = socialRes.data?.socialLinks || socialRes.data || []
    categories.value = categoriesRes.data?.categories || categoriesRes.data || []
    posts.value = postsRes.data?.posts || []
    tags.value = tagsRes.data?.tags || tagsRes.data || []
    siteStats.value = {
      postCount: overviewRes.data?.postCount ?? posts.value.length,
      totalViews: overviewRes.data?.totalViews ?? 0
    }
  } catch (error) {
    console.error('数据加载失败', error)
  }
}

const preloadImage = (url) => {
  const img = new Image()
  img.onload = () => {
    bgLoaded.value = true
  }
  img.onerror = () => {
    bgLoaded.value = true
  }
  img.src = url
}

onMounted(async () => {
  await Promise.all([fetchData(), loadBackground()])
})
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  overflow-x: clip;
}

#app {
  min-height: 100vh;
  position: relative;
}

/* Global Cinematic Background */
.global-background {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100vh;
  height: 100lvh;
  z-index: -1;
  overflow: hidden;
  background: #0f0f1a;
  /* 把背景图和遮罩锁进同一个合成层，避免移动端滚动时分层错位 */
  transform: translateZ(0);
  -webkit-transform: translateZ(0);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  isolation: isolate;
}

.bg-image {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  overflow: hidden;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  opacity: 0;
  transform: scale(1.1);
  transition: opacity 1.5s ease, transform 2s cubic-bezier(0.16, 1, 0.3, 1);
  will-change: opacity, transform;
}

.bg-image.loaded {
  opacity: 1;
  transform: scale(1);
}

.bg-gradient {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background:
    radial-gradient(ellipse at 20% 20%, rgba(120, 119, 198, 0.4) 0%, transparent 50%),
    radial-gradient(ellipse at 80% 80%, rgba(255, 119, 198, 0.3) 0%, transparent 50%),
    radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0.5) 0%, transparent 70%);
  animation: gradientShift 20s ease-in-out infinite;
}

@keyframes gradientShift {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.8;
  }
}

.bg-vignette {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: radial-gradient(ellipse at center, transparent 0%, rgba(0, 0, 0, 0.7) 100%);
}

.bg-noise {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  opacity: 0.03;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E");
  pointer-events: none;
}


</style>
