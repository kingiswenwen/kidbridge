import { imageSource } from './library.js'
function lines(ctx, text, maxWidth) {
  const rows = []
  let line = ''
  for (const char of text.match(/[a-zA-Z’'-]+|./gs) || []) {
    if (char === '\n' || ctx.measureText(line + char).width > maxWidth) {
      rows.push(line)
      line = ''
    }
    if (char !== '\n' && (!/^\s+$/.test(char) || line)) {
      if (ctx.measureText(char).width > maxWidth) {
        for (const c of char) {
          if (ctx.measureText(line + c).width > maxWidth) {
            rows.push(line)
            line = ''
          }
          line += c
        }
      } else line += char
    }
  }
  if (line) rows.push(line)
  return rows
}

// Draw one image at a time so ten full-size bitmaps need not be held by the reader.
export async function exportBook(book) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器无法导出')
  const font = '26px system-ui, sans-serif'
  ctx.font = font
  const header = lines(ctx, book.title, 640)
  const blocks = book.pages.map((page) => ({
    url: imageSource(page),
    text: [...lines(ctx, page.zh, 640), ...lines(ctx, page.en || '', 640)],
  }))
  canvas.width = 720
  canvas.height = 114 + header.length * 38 + blocks.reduce((n, b) => n + 720 + b.text.length * 38, 0)
  if (canvas.height > 16000) throw new Error('文字太长，浏览器无法导出长图')
  ctx.fillStyle = '#fff9e6'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#24344c'
  ctx.font = font
  let y = 48
  for (const title of header) {
    ctx.fillText(title, 40, y)
    y += 38
  }
  for (const block of blocks) {
    if (!block.url) throw new Error('请先补齐插画')
    const image = new Image()
    image.src = block.url
    await image.decode()
    ctx.drawImage(image, 40, y, 640, 640)
    y += 684
    for (const line of block.text) {
      ctx.fillText(line, 40, y)
      y += 38
    }
    y += 36
  }
  ctx.font = '20px system-ui,sans-serif'
  ctx.fillText('KidBridge · AI 生成，请家长先预览 · AI-generated, please review', 40, y, 640)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
  if (!blob) throw new Error('长图保存失败')
  return new File([blob], book.title.replace(/[^\p{L}\d -]/gu, '').slice(0, 60) + '.jpg', {
    type: 'image/jpeg',
  })
}
export function downloadFile(blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = blob.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
