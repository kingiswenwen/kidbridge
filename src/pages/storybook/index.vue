<template>
  <BookShell title="我的绘本">
    <view class="paper">
      <view class="book-title">一起编个故事吧</view>
      <text class="race-muted" v-if="quota && !quota.reason && !message"
        >今天还可创作 {{ quota.daily }} 本 · 本月剩余 {{ quota.monthly }} 本</text
      >
      <text class="notice" v-else>{{ message || quota?.reason || '正在查看名额…' }}</text>
      <button
        role="button"
        tabindex="0"
        class="race-primary wide space"
        :disabled="!quota || !!quota.reason"
        @click="go('create')"
      >
        新建绘本
      </button>
      <button v-if="message" role="button" tabindex="0" class="race-link" @click="refresh">
        重新连接
      </button>
    </view>
    <text class="race-subheading">绘本架 · {{ books.length }} 本</text>
    <view v-if="!books.length" class="paper empty">
      <image src="/static/icons/book.svg" mode="aspectFit" />
      <view class="book-title">等待第一个故事</view>
      <text class="race-muted">绘本和草稿保存在这台设备的浏览器里。</text>
    </view>
    <view v-for="book in books" :key="book.id" class="paper">
      <view class="row">
        <image
          class="cover"
          mode="aspectFill"
          :src="book.pages[0].imageUrl || '/static/icons/book.svg'"
        />
        <view style="flex: 1">
          <view class="book-title">{{ book.title }}</view>
          <text class="race-muted"
            >{{ styles[book.style] }} · {{ book.bilingual ? '中英双语' : '中文' }}</text
          >
          <text class="race-muted">{{
            !book.started
              ? '故事草稿'
              : done(book) === book.pages.length
                ? '读到第 ' + (book.current + 1) + ' 页'
                : '已绘制 ' + done(book) + ' / ' + book.pages.length + ' 页'
          }}</text>
        </view>
      </view>
      <view class="row space">
        <button
          v-if="book.started"
          role="button"
          tabindex="0"
          class="race-primary"
          @click="go('read', book.id)"
        >
          继续阅读
        </button>
        <button
          v-if="done(book) < book.pages.length"
          role="button"
          tabindex="0"
          class="race-secondary"
          @click="go('create', book.id)"
        >
          {{ book.started ? '继续绘制' : '编辑草稿' }}
        </button>
        <button role="button" tabindex="0" class="race-link" @click="discard(book)">删除</button>
      </view>
    </view>
    <AppDialog :state="dialog" @resolve="resolveDialog" />
  </BookShell>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import { onShow, onUnload } from '@dcloudio/uni-app'
import BookShell from './BookShell.vue'
import AppDialog from '@/components/AppDialog.vue'
import { useAppDialog } from '@/utils/dialog'
import { useRacingStore } from '@/stores/racing'
import {
  api,
  applyStatus,
  type Status,
  done,
  go,
  remove,
  shelf,
  styles,
  type Book,
  type Quota,
} from './books'

const { dialog, showDialog, resolveDialog } = useAppDialog()
const parent = useRacingStore()
const books = ref<Book[]>([])
const quota = ref<Quota>()
const message = ref('')
async function refresh() {
  if (!parent.isParent) return
  quota.value = undefined
  message.value = ''
  try {
    books.value = shelf()
    quota.value = await api<Quota>('quota')
    for (const book of books.value) {
      if (!parent.isParent) break
      if (book.started && done(book) < book.pages.length) {
        try {
          const status = await api<Status>('images?storyId=' + book.id)
          const fresh = shelf().find((item) => item.id === book.id)
          if (fresh) {
            applyStatus(fresh, status)
            book.pages = fresh.pages
          }
        } catch {
          /* An expired draft must not block reading other books. */
        }
      }
    }
  } catch (error) {
    message.value = (error as Error).message
  }
}
function discard(book: Book) {
  showDialog({
    title: '从本机删除这本绘本？',
    content: book.title,
    tone: 'danger',
    confirmText: '删除',
    success: (result) => {
      if (!result.confirm || !parent.isParent) return
      try {
        remove(book.id)
        books.value = shelf()
      } catch (error) {
        message.value = (error as Error).message
      }
    },
  })
}
onShow(refresh)
watch(() => parent.isParent, refresh)
onUnload(() => parent.lockParent())
</script>
<style scoped>
.empty {
  text-align: center;
}
.empty image {
  width: 110px;
  height: 110px;
  margin: 12px auto;
}
.cover {
  width: 92px;
  height: 106px;
  border-radius: 8px 16px 16px 8px;
  background: #ffeed5;
}
</style>
