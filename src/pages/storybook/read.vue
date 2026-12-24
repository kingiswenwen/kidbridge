<template>
  <BookShell title="读绘本">
    <template v-if="book && page">
      <view class="book-title">{{ book.title }}</view>
      <text class="notice">AI 生成内容，请家长先预览</text>
      <view class="paper" @touchstart="startX = $event.touches[0].clientX" @touchend="swipe">
        <image
          v-if="page.imageUrl && !broken"
          :key="page.imageUrl"
          :src="page.imageUrl"
          mode="aspectFit"
          class="art"
          @error="broken = true"
        />
        <view v-else class="art waiting">
          <image src="/static/icons/palette.svg" mode="aspectFit" />
          <text>{{ broken ? '插画暂时无法加载' : '这一页还在等插画' }}</text>
          <button
            role="button"
            tabindex="0"
            class="race-secondary"
            @click="broken ? (broken = false) : go('create', book.id)"
          >
            {{ broken ? '重新加载' : '补画插图' }}
          </button>
        </view>
        <view class="page-text">{{ text }}</view>
        <view class="row">
          <button role="button" tabindex="0" class="race-secondary" @click="listen">
            {{ store.soundEnabled ? '朗读本页' : '已静音' }}
          </button>
          <button
            v-if="book.bilingual"
            role="button"
            tabindex="0"
            class="race-secondary"
            @click="toggle"
          >
            {{ english ? '看中文' : '看英文' }}
          </button>
        </view>
      </view>
      <view class="row">
        <button
          role="button"
          tabindex="0"
          class="race-primary"
          :disabled="book.current === 0"
          @click="turn(-1)"
        >
          ‹ 上一页
        </button>
        <text aria-live="polite">{{ book.current + 1 }} / {{ book.pages.length }}</text>
        <button
          role="button"
          tabindex="0"
          class="race-primary"
          :disabled="book.current === book.pages.length - 1"
          @click="turn(1)"
        >
          下一页 ›
        </button>
      </view>
      <button
        role="button"
        tabindex="0"
        class="race-link wide space"
        :disabled="saving || done(book) < book.pages.length"
        @click="download"
      >
        {{ saving ? '正在拼成长图…' : '导出长图' }}
      </button>
    </template>
    <text v-else>请从绘本架选择一本绘本。</text>
    <text v-if="message" role="alert" class="notice">{{ message }}</text>
  </BookShell>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onLoad, onHide, onUnload, onShow } from '@dcloudio/uni-app'
import { useAppStore } from '@/stores/app'
import { useRacingStore } from '@/stores/racing'
import { speak, stopSpeaking } from '@/utils/speak'
import { done, go, save, shelf, type Book } from './books'
import { exportBook } from './export'
import BookShell from './BookShell.vue'

const store = useAppStore()
const parent = useRacingStore()
const book = ref<Book>()
const page = computed(() => book.value?.pages[book.value.current])
const english = ref(false)
const text = computed(() => (english.value && page.value?.en) || page.value?.zh || '')
const broken = ref(false)
const saving = ref(false)
const message = ref('')
let id = ''
let startX = 0
onLoad((query) => {
  id = query?.id || ''
})
onShow(() => {
  try {
    book.value = shelf().find((item) => item.id === id)
  } catch (error) {
    message.value = (error as Error).message
  }
})
onHide(stopSpeaking)
onUnload(stopSpeaking)
watch(
  () => parent.isParent,
  () => stopSpeaking(),
)
function turn(delta: number) {
  const current = book.value
  if (!current || !current.pages[current.current + delta]) return
  stopSpeaking()
  broken.value = false
  current.current += delta
  try {
    save(current)
  } catch (error) {
    message.value = (error as Error).message
  }
}
function swipe(event: TouchEvent) {
  const dx = event.changedTouches[0].clientX - startX
  if (Math.abs(dx) > 65) turn(dx < 0 ? 1 : -1)
}
function toggle() {
  stopSpeaking()
  english.value = !english.value
}
function listen() {
  if (!store.soundEnabled) {
    message.value = '请在设置中开启声音'
    return
  }
  speak(text.value, english.value ? 'en-US' : 'zh-CN')
}
async function download() {
  if (!book.value || saving.value) return
  saving.value = true
  message.value = ''
  try {
    await exportBook(book.value)
  } catch {
    message.value = '导出失败，请确认插画可以加载，或稍后再试'
  } finally {
    saving.value = false
  }
}
</script>
<style scoped>
.art {
  display: block;
  width: 100%;
  height: min(70vw, 42vh, 420px);
  border-radius: 18px;
}
.waiting {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #ffefd4;
  gap: 10px;
}
.waiting image {
  width: 68px;
  height: 68px;
}
.page-text {
  margin: 16px 0;
  font-size: clamp(21px, 4vw, 27px);
  line-height: 1.65;
  overflow-wrap: anywhere;
}
</style>
