import type { Book } from './books'

function lines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const rows: string[] = []
  let line = ''
  for (const char of text) {
    if (char === '\n' || ctx.measureText(line + char).width > maxWidth) {
      rows.push(line)
      line = ''
    }
    if (char !== '\n') line += char
  }
  if (line) rows.push(line)
  return rows
}

// Draw one image at a time so ten full-size bitmaps need not be held by the reader.
export async function exportBook(book: Book) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器无法导出')
  const font = '26px system-ui, sans-serif'
  ctx.font = font
  const header = lines(ctx, book.title, 640)
  const blocks = book.pages.map((page) => ({
    url: page.imageUrl,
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
  ctx.fillText('AI 生成内容，请家长先预览', 40, y)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
  if (!blob) throw new Error('长图保存失败')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = book.title + '.jpg'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
