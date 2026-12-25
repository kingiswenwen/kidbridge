<template>
  <iframe v-if="active" ref="player" class="lesson-frame" :title="active.title"
    :src="'/static/h5/courseware/' + active.slug + '.html' + (store.soundEnabled ? '' : '#mute')" />
  <view v-else class="courses">
    <view class="top">
      <button role="button" tabindex="0" @click="back" @keydown.enter.prevent="back" @keydown.space.prevent="back">‹ 返回</button>
      <text>互动课件</text>
      <text class="score">★ {{ total }} / {{ lessons.length * 3 }}</text>
    </view>
    <view v-for="section in sections" :key="section.name" class="section">
      <view class="heading">{{ section.name }}<text>{{ section.items.length }} 节</text></view>
      <view class="grid">
        <button v-for="item in section.items" :key="item.slug" class="lesson"
          role="button" tabindex="0" @click="active = item" @keydown.enter.prevent="active = item" @keydown.space.prevent="active = item">
          <image :src="'/static/icons/' + item.icon + '.svg'" mode="aspectFit" />
          <view class="label">{{ item.title }}<text>{{ item.topic }} · {{ item.age }}–{{ item.age + 1 }} 岁</text></view>
          <view class="stars">{{ '★'.repeat(stars(item.slug)) }}{{ '☆'.repeat(3 - stars(item.slug)) }}
            <text>{{ stars(item.slug) === 3 ? '已完成' : stars(item.slug) ? '再试试' : '去玩 ›' }}</text>
          </view>
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { onHide } from '@dcloudio/uni-app'
import { lessons } from '@/data/courseware'
import { useAppStore } from '@/stores/app'
import { speak, stopSpeaking } from '@/utils/speak'

const store = useAppStore()
const active = ref<typeof lessons[number]>()
const player = ref<HTMLIFrameElement>()
const sections = [...new Set(lessons.map(item => item.group))].map(name =>
  ({ name, items: lessons.filter(item => item.group === name) }))
const stars = (slug: string) => store.progress.courseware?.[slug]?.stars ?? 0
const total = computed(() => lessons.reduce((sum, item) => sum + stars(item.slug), 0))

function back() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.switchTab({ url: '/pages/home/index' })
}
function close() {
  active.value = undefined
  stopSpeaking()
}
function receive(event: MessageEvent) {
  if (!active.value || event.origin !== location.origin || event.source !== player.value?.contentWindow) return
  const { slug, type, stars: count, text } = event.data ?? {}
  if (slug !== active.value.slug) return
  if (type === 'back') close()
  if (type === 'speak' && typeof text === 'string' && text.length <= 25) speak(text)
  if (type !== 'progress' || !Number.isInteger(count) || count < 1 || count > 3) return
  stopSpeaking()
  if (count <= stars(slug)) return
  store.updateProgress({ courseware: {
    ...store.progress.courseware,
    [slug]: { stars: count, completed: count === 3, updatedAt: Date.now() },
  } })
}
onMounted(() => window.addEventListener('message', receive))
onHide(close)
onUnmounted(() => {
  window.removeEventListener('message', receive)
  close()
})
</script>

<style scoped>
.lesson-frame { display:block; width:100%; height:100vh; height:100dvh; border:0 }
.courses { padding:12px clamp(12px, 4vw, 32px) 40px; color:#24344c }
.top,.heading,.lesson { display:flex; align-items:center; gap:12px }
.top { justify-content:space-between; font-size:22px; font-weight:800 }
button { color:inherit; font:inherit; line-height:1.4; margin:0; min-height:64px; min-width:64px; padding:0; background:transparent }
button::after { border:none }
.top button { display:grid; place-items:center }
.top button,.score { font-size:16px; color:#a33b28 }
.score { color:#935300 }
.heading { font-size:20px; font-weight:800; margin:20px 0 10px }
.grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,295px),1fr)); gap:12px }
.lesson { padding:16px 14px; border-radius:22px; background:#fff; border:1px solid #eddcc8; box-shadow:0 4px #f3e6d0; font-size:18px; text-align:left; font-weight:750 }
.lesson:active { transform:translateY(2px); box-shadow:none }
.lesson image { width:54px; height:54px; border-radius:17px; padding:6px; background:#ffebd4 }
.section:nth-child(3) image { background:#dff6f0 }
.section:nth-child(4) image { background:#e0edff }
.section:nth-child(5) image { background:#f1e8ff }
.label { flex:1 }
.section text { display:block; color:#677181; font-size:14px; font-weight:500 }
.label text,.stars text { margin-top:4px }
.stars { color:#b36900; text-align:right; font-size:17px }
.stars text { color:#a33b28; font-weight:700 }
</style>
