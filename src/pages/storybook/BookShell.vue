<template>
  <view class="racing-page book-shell">
    <view class="race-top">
      <button role="button" tabindex="0" class="race-back" @click="back">‹ 返回</button>
      <text class="race-page-title">{{ title }}</text>
      <image src="/static/icons/book2.svg" mode="aspectFit" class="book-mark" />
    </view>
    <ParentGate><slot /></ParentGate>
  </view>
</template>
<script setup lang="ts">
import './books.scss'
import ParentGate from '@/components/racing/ParentGate.vue'
defineProps<{ title: string }>()
function back() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.switchTab({ url: '/pages/home/index' })
}
</script>
