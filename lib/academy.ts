import { trackerApiBase } from './public-tracker'
import chapters from './academy.json'

export type Topic = {
  id: number
  title: string
  summary: string
  kind: 'pdf' | 'youtube'
  url: string
  visual: string
}

export const academyApi = trackerApiBase + '/academy'
export const originals: Topic[] = chapters.map((chapter) => ({ ...chapter, kind: 'pdf' }))
export const topicLink = (t: Topic) => t.url || academyApi + '/' + t.id + '/pdf'

export function youtubeId(t: Topic) {
  return t.kind === 'youtube'
    ? t.url.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|live|embed)\/)([\w-]{11})/)?.[1]
    : undefined
}

export function thumbnail(t: Topic) {
  if (t.visual) return t.visual
  if (t.kind === 'youtube') {
    const id = youtubeId(t)
    return id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : ''
  }
  return t.url.startsWith('/academy/topic-') ? t.url.replace('.pdf', '.jpg') : ''
}

export async function getTopics(): Promise<Topic[]> {
  const response = await fetch(academyApi, { cache: 'no-store' })
  if (!response.ok) throw new Error('Could not load topics.')
  return response.json()
}
