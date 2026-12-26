<template>
  <div class="not-found-view">
    <div class="nf-card">
      <div class="nf-code">404</div>
      <h1 class="nf-title">页面不存在</h1>
      <p class="nf-desc">你访问的页面可能已被移动、删除，或者链接有误。</p>
      <div class="nf-actions">
        <router-link to="/" class="nf-btn nf-btn-primary">返回首页</router-link>
        <router-link to="/articles" class="nf-btn">浏览文章</router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
</script>

<style scoped>
.not-found-view {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.nf-card {
  width: 100%;
  max-width: 460px;
  padding: 48px 40px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(24px) saturate(150%);
  -webkit-backdrop-filter: blur(24px) saturate(150%);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.25);
  text-align: center;
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'PingFang SC', sans-serif;
}

.nf-code {
  font-size: 64px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -2px;
  background: linear-gradient(180deg, #ffffff 0%, rgba(255, 255, 255, 0.45) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.nf-title {
  margin-top: 20px;
  font-size: 22px;
  font-weight: 600;
}

.nf-desc {
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.6);
}

.nf-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 28px;
}

.nf-btn {
  padding: 10px 22px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.85);
  text-decoration: none;
  font-size: 14px;
  transition: all 0.25s ease;
}

.nf-btn:hover {
  background: rgba(255, 255, 255, 0.12);
}

.nf-btn-primary {
  background: #0066cc;
  border-color: #0066cc;
  color: #fff;
}

.nf-btn-primary:hover {
  background: #0071e3;
  border-color: #0071e3;
}
</style>
