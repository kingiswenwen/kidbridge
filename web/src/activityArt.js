// Keep the word and activity sheets out of the home bundle.
import { registerPreviews } from './artPreviews'
registerPreviews(
  import.meta.glob('./activity-minis/*.webp', { eager: true, query: '?inline', import: 'default' }),
)
