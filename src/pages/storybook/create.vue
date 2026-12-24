<template>
  <BookShell :title="book ? (book.started ? '绘制插画' : '预览故事') : '新建绘本'">
    <view v-if="!book && !missing" class="paper">
      <view class="book-title">谁是今天的小主角？</view>
      <text class="race-muted"
        >请用虚构的动物昵称。昵称和想法将发给 OpenAI，请勿填写孩子的真实信息。</text
      >
      <text class="book-field">主角昵称</text>
      <input
        class="entry"
        v-model="form.name"
        maxlength="12"
        aria-label="主角昵称"
        placeholder="例如，小兔棉花"
      />
      <text class="book-field">故事想法</text>
      <textarea
        class="entry"
        v-model="form.idea"
        maxlength="120"
        aria-label="故事想法"
        placeholder="小兔子种了一棵糖果树"
      />
      <text class="book-field">适读年龄</text>
      <view class="row">
        <button
          v-for="age in ages"
          :key="age"
          role="button"
          tabindex="0"
          class="option"
          :class="{ chosen: form.ageGroup === age }"
          :aria-pressed="form.ageGroup === age"
          @click="form.ageGroup = age"
        >
          {{ age }} 岁
        </button>
      </view>
      <text class="book-field">页数</text>
      <view class="row">
        <button
          v-for="n in [6, 8, 10]"
          :key="n"
          role="button"
          tabindex="0"
          class="option"
          :class="{ chosen: form.pages === n }"
          :aria-pressed="form.pages === n"
          @click="form.pages = n"
        >
          {{ n }} 页
        </button>
      </view>
      <text class="book-field">插画风格</text>
      <view class="row">
        <button
          v-for="(label, key) in styles"
          :key="key"
          role="button"
          tabindex="0"
          class="option"
          :class="{ chosen: form.style === key }"
          :aria-pressed="form.style === key"
          @click="form.style = key"
        >
          {{ label }}
        </button>
      </view>
      <button
        role="button"
        tabindex="0"
        class="option space wide"
        :class="{ chosen: form.bilingual }"
        :aria-pressed="form.bilingual"
        @click="form.bilingual = !form.bilingual"
      >
        中英双语 · {{ form.bilingual ? '开' : '关' }}
      </button>
      <text class="race-muted space">故事成功生成后占用 1 本名额，修改和补画不另占本数。</text>
      <button
        role="button"
        tabindex="0"
        class="race-primary space wide"
        :disabled="busy || !quota || !!reason || !form.name.trim() || !form.idea.trim()"
        @click="createStory"
      >
        {{ busy ? '正在编写故事…' : '生成故事' }}
      </button>
    </view>
    <template v-else-if="book">
      <view class="book-title">{{ book.title }}</view>
      <text class="notice">AI 生成内容，请家长先预览</text>
      <template v-if="!book.started">
        <text class="race-muted">每页最多 {{ max }} 个中文字，开始绘制后将锁定文字。</text>
        <view v-for="(page, i) in book.pages" :key="i" class="paper space">
          <view>第 {{ i + 1 }} 页 · {{ page.zh.length }} / {{ max }}</view>
          <textarea
            class="entry space"
            :disabled="busy"
            v-model="page.zh"
            :aria-label="'第' + (i + 1) + '页中文'"
            :maxlength="max"
            @input="persist"
          />
          <textarea
            v-if="book.bilingual"
            class="entry space"
            :disabled="busy"
            v-model="page.en"
            :aria-label="'第' + (i + 1) + '页英文'"
            maxlength="300"
            @input="persist"
          />
        </view>
        <button
          role="button"
          tabindex="0"
          class="race-primary wide"
          :disabled="busy || !quota || !!reason"
          @click="draw()"
        >
          生成绘本
        </button>
      </template>
      <view v-else class="paper">
        <view aria-live="polite"
          >{{ busy ? '正在绘制' : '已绘制' }} · {{ done(book) }} / {{ book.pages.length }} 页</view
        >
        <view class="steps"
          ><view v-for="(page, i) in book.pages" :key="i" :class="{ lit: page.imageUrl }">{{
            page.imageUrl ? '✓' : i + 1
          }}</view></view
        >
        <view class="thumbs">
          <view v-for="(page, i) in book.pages" :key="i">
            <image v-if="page.imageUrl" :src="page.imageUrl" mode="aspectFill" />
            <view v-else class="placeholder">第 {{ i + 1 }} 页</view>
            <button
              v-if="!busy && !page.imageUrl"
              role="button"
              tabindex="0"
              class="race-link"
              :disabled="!quota || !!reason"
              @click="draw(i)"
            >
              重新生成这一页
            </button>
          </view>
        </view>
        <button
          v-if="done(book) < book.pages.length"
          role="button"
          tabindex="0"
          class="race-primary wide space"
          :disabled="busy || !quota || !!reason"
          @click="draw()"
        >
          {{ busy ? '正在绘制…' : '继续绘制缺页' }}
        </button>
        <button role="button" tabindex="0" class="race-secondary wide space" @click="read">
          进入阅读
        </button>
      </view>
    </template>
    <view v-if="message || reason" class="notice" role="alert">{{ message || reason }}</view>
    <button
      v-if="!busy && !missing && (message || reason)"
      role="button"
      tabindex="0"
      class="race-link"
      @click="refresh"
    >
      刷新状态
    </button>
  </BookShell>
</template>
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'
import BookShell from './BookShell.vue'
import {
  api,
  applyStatus,
  done,
  paint,
  save,
  shelf,
  styles,
  type Book,
  type Form,
  type Quota,
  type Scene,
  type Status,
} from './books'
import { useRacingStore } from '@/stores/racing'

const parent = useRacingStore()
const ages = ['3-4', '5-6'] as const
const form = reactive<Form>({
  name: '',
  idea: '',
  ageGroup: '3-4',
  pages: 8,
  style: 'cartoon',
  bilingual: false,
})
const book = ref<Book>()
const quota = ref<Quota>()
const busy = ref(false)
const message = ref('')
const missing = ref(false)
const max = computed(() => (book.value?.ageGroup === '3-4' ? 40 : 70))
const reason = computed(() => {
  if (book.value) return quota.value?.imageReason || ''
  return (
    quota.value?.reason ||
    (quota.value && quota.value.imageRemaining < form.pages
      ? '剩余插画名额不足，请减少页数或下月再试'
      : '')
  )
})
let visible = false
let timer: ReturnType<typeof setTimeout>
function persist() {
  if (!book.value) return
  try {
    save(book.value)
  } catch (error) {
    message.value = (error as Error).message
  }
}
function failed(error: unknown) {
  busy.value = false
  message.value = (error as Error).message
}
function read() {
  if (book.value && visible && parent.isParent)
    uni.redirectTo({ url: '/pages/storybook/read?id=' + book.value.id })
}
async function progress(status?: Status, autoRead = false) {
  const current = book.value
  if (!current || !visible || !parent.isParent) return
  try {
    const state = status || (await api<Status>('images?storyId=' + current.id))
    if (!visible || !parent.isParent) return
    applyStatus(current, state)
    busy.value = state.running
    message.value = state.message
    clearTimeout(timer)
    if (state.running) timer = setTimeout(() => progress(undefined, autoRead), 1250)
    else if (autoRead && done(current) === current.pages.length) read()
    else if (state.message) quota.value = await api<Quota>('quota')
  } catch (error) {
    failed(error)
  }
}
async function refresh() {
  if (!visible || !parent.isParent || missing.value) return
  message.value = ''
  try {
    quota.value = await api<Quota>('quota')
    if (book.value?.started) await progress()
  } catch (error) {
    failed(error)
  }
}
async function createStory() {
  if (busy.value || !parent.isParent || !quota.value || reason.value) return
  busy.value = true
  message.value = ''
  const input = { ...form }
  try {
    const result = await api<{ storyId: string; title: string; scenes: Scene[] }>('story', input)
    book.value = {
      id: result.storyId,
      title: result.title,
      name: input.name,
      style: input.style,
      bilingual: input.bilingual,
      ageGroup: input.ageGroup,
      current: 0,
      started: false,
      createdAt: Date.now(),
      pages: result.scenes.map((scene) => ({ ...scene, imageUrl: '' })),
    }
    save(book.value)
    if (visible) uni.pageScrollTo({ scrollTop: 0, duration: 0 })
  } catch (error) {
    failed(error)
    if (message.value.includes('名额')) quota.value = undefined
  } finally {
    busy.value = false
  }
}
async function draw(page?: number) {
  const current = book.value
  if (!current || !parent.isParent || busy.value || !quota.value || reason.value) return
  message.value = ''
  busy.value = true
  try {
    if (
      !current.started &&
      current.pages.some((page) => !page.zh.trim() || (current.bilingual && !page.en?.trim()))
    )
      throw new Error('请补充每一页的故事')
    save(current)
    const status = await paint(current, page)
    if (!shelf().some((item) => item.id === current.id)) return
    current.started = true
    save(current)
    if (visible) uni.pageScrollTo({ scrollTop: 0, duration: 0 })
    await progress(status, true)
  } catch (error) {
    failed(error)
    if (message.value.includes('名额')) quota.value = undefined
  }
}
onLoad((query) => {
  if (!query?.id) return
  try {
    book.value = shelf().find((item) => item.id === query.id)
  } catch (error) {
    failed(error)
  }
  if (!book.value) {
    missing.value = true
    message.value = '找不到这份草稿，请返回绘本架'
  }
})
onShow(() => {
  visible = true
  refresh()
})
function stop() {
  visible = false
  clearTimeout(timer)
}
onHide(stop)
onUnload(stop)
watch(() => parent.isParent, refresh)
</script>
<style scoped>
.steps {
  display: flex;
  gap: 4px;
  margin: 16px 0;
}
.steps view {
  flex: 1;
  text-align: center;
  border-radius: 7px;
  background: #efe7d9;
  font-size: 14px;
}
.steps .lit {
  color: white;
  background: #197c70;
}
.thumbs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(105px, 1fr));
  gap: 10px;
}
.thumbs image,
.placeholder {
  display: grid;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  border-radius: 12px;
  background: #fff2dc;
  place-items: center;
}
</style>
