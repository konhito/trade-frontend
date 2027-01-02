'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileText,
  ExternalLink,
  Youtube,
  GraduationCap,
  List,
  PlayCircle,
  Search,
} from 'lucide-react'
import { getTopics, originals, thumbnail, topicLink, youtubeId, type Topic } from '@/lib/academy'
import AcademyReader from './academy-reader'

import { Button } from '@/components/ui/button'

const progressKey = 'mtj-academy-completed'
export default function Academy() {
  const [topics, setTopics] = useState(originals)
  const [active, setActive] = useState(1)
  const [done, setDone] = useState<number[]>([])
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [fallback, setFallback] = useState(false)
  const outline = useRef<HTMLDivElement>(null)
  const index = Math.max(
    0,
    topics.findIndex((t) => t.id === active),
  )
  const topic = topics[index]
  const completed = topics.filter((t) => done.includes(t.id)).length
  const videoId = youtubeId(topic)
  useEffect(() => {
    function sync() {
      const id = Number(location.hash.match(/^#lesson-(\d+)$/)?.[1])
      setActive(id || 1)
    }
    sync()
    window.addEventListener('hashchange', sync)
    try {
      const saved = JSON.parse(localStorage.getItem(progressKey) || '[]')
      if (Array.isArray(saved)) setDone(saved.filter(Number.isInteger))
    } catch {}
    getTopics()
      .then((rows) => {
        if (rows.length) setTopics(rows)
      })
      .catch(() => setFallback(true))
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    const menu = outline.current
    const selected = menu?.querySelector<HTMLElement>('[aria-current="step"]')
    if (menu && selected && menu.clientHeight) {
      if (
        selected.offsetTop < menu.scrollTop ||
        selected.offsetTop + selected.offsetHeight > menu.scrollTop + menu.clientHeight
      )
        menu.scrollTop = selected.offsetTop - menu.clientHeight / 3
    }
  }, [topic.id, expanded, query])
  function openLesson(t: Topic) {
    setExpanded(false)
    setQuery('')
    setActive(t.id)
    if (location.hash !== '#lesson-' + t.id) history.pushState(null, '', '#lesson-' + t.id)
  }
  function toggle() {
    const next = done.includes(topic.id) ? done.filter((id) => id !== topic.id) : [...done, topic.id]
    setDone(next)
    try {
      localStorage.setItem(progressKey, JSON.stringify(next))
    } catch {}
  }
  const matches = topics.filter((t) =>
    (t.title + ' ' + t.summary).toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <main className="mx-auto grid h-full min-h-0 max-w-[1680px] grid-rows-[auto_minmax(0,1fr)] gap-2 overflow-hidden px-3 py-2 text-foreground sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(290px,28%)] lg:grid-rows-[minmax(0,1fr)] lg:gap-6 lg:py-4 xl:px-7">
      <aside className="relative min-h-0 min-w-0 lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col">
        <button
          className="flex w-full items-center gap-2 py-1 text-sm font-semibold lg:hidden"
          aria-label={expanded ? 'Close course contents' : 'Show course contents'}
          aria-expanded={expanded}
          aria-controls="course-outline"
          onClick={() => setExpanded(!expanded)}
        >
          <GraduationCap size={19} className="text-emerald-600" />
          Finance Academy
          <span className="ml-auto flex items-center gap-2 text-xs font-medium">
            <List size={16} /> {expanded ? 'Close' : 'Show'} course contents
          </span>
        </button>
        <div
          id="course-outline"
          className={
            (expanded ? 'flex' : 'hidden') +
            ' absolute inset-x-0 top-full z-20 max-h-[calc(100dvh-135px)] flex-col overflow-y-auto bg-background pb-3 shadow-xl lg:static lg:flex lg:min-h-0 lg:max-h-none lg:flex-1 lg:pb-0 lg:shadow-none'
          }
        >
          <header className="mb-4 rounded-xl border border-[#262626] bg-black p-3 text-white">
            <div className="flex items-center gap-2">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#163b33] text-[#a1e5c7]">
                <GraduationCap size={21} strokeWidth={1.7} />
              </span>
              <h1 className="text-[15px] font-semibold">Finance Academy</h1>
            </div>
            <p className="mt-2 text-lg font-semibold leading-6">Learn. Invest. Grow.</p>
            <p className="mt-1 text-[13px] leading-5 text-zinc-300">
              Explore finance from basics to advanced with educational guides, eBooks and practical market
              knowledge.
            </p>
          </header>
          <div className="space-y-3 pb-3 pt-3 lg:pt-0">
            <h2 className="hidden items-center gap-2 text-lg font-semibold lg:flex">
              <List size={18} />
              Course contents
            </h2>
            <div title="Progress is saved on this device">
              <div className="mb-2 flex justify-between text-xs text-muted-foreground">
                <span>
                  {completed} of {topics.length} lessons completed
                </span>
                <span>{Math.round((completed / topics.length) * 100)}%</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: (completed / topics.length) * 100 + '%' }}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 rounded-full bg-muted/70 px-4 focus-within:ring-1 focus-within:ring-ring">
              <Search size={16} className="text-muted-foreground" />
              <input
                type="search"
                className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
                placeholder="Search lessons…"
                aria-label="Search lessons"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {fallback && (
              <p className="text-xs text-muted-foreground">
                Showing the original lessons. Refresh to retry loading updates.
              </p>
            )}
          </div>
          <div ref={outline} className="relative min-h-0 overflow-y-auto overscroll-contain lg:flex-1">
            {matches.map((t) => {
              const selected = topic.id === t.id
              const image = thumbnail(t)
              const Icon = t.kind === 'youtube' ? PlayCircle : FileText
              return (
                <button
                  key={t.id}
                  aria-current={selected ? 'step' : undefined}
                  onClick={() => openLesson(t)}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-3 text-left transition-colors hover:bg-muted/60 aria-[current=step]:bg-emerald-500/10"
                >
                  <span className="relative grid h-10 w-14 shrink-0 place-items-center overflow-hidden rounded-md border bg-background">
                    <Icon size={18} />
                    {image && (
                      <img
                        key={image}
                        src={image}
                        alt=""
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none'
                        }}
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      {String(topics.indexOf(t) + 1).padStart(2, '0')} · <Icon size={12} />
                      {t.kind === 'youtube' ? 'YouTube' : 'PDF'}
                    </span>
                    <span
                      className={
                        'mt-1 block break-words text-sm font-medium leading-5 ' +
                        (selected ? 'font-semibold text-emerald-800 dark:text-emerald-300' : '')
                      }
                    >
                      {t.title}
                    </span>
                  </span>
                  {done.includes(t.id) ? (
                    <Check
                      size={17}
                      aria-label="Completed"
                      className="text-emerald-600 dark:text-emerald-400"
                    />
                  ) : (
                    <Circle size={14} className="text-muted-foreground/50" />
                  )}
                </button>
              )
            })}
            {!matches.length && (
              <p className="p-4 text-sm text-muted-foreground">
                No matching lessons.{' '}
                <button
                  className="font-semibold text-emerald-800 dark:text-emerald-300"
                  onClick={() => setQuery('')}
                >
                  Clear search
                </button>
              </p>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">For education only. Not investment advice.</p>
        </div>
      </aside>
      <section className="flex min-h-0 min-w-0 flex-col lg:col-start-1 lg:row-start-1">
        <div className="flex items-center justify-between gap-2 pb-2 sm:pb-3">
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Finance A to Z · Lesson {index + 1} of {topics.length}
            </p>
            <h2 className="line-clamp-2 break-words text-lg font-semibold leading-tight tracking-tight sm:text-2xl">
              {topic.title}
            </h2>
            <p className="mt-1 hidden truncate text-sm text-muted-foreground sm:block">{topic.summary}</p>
          </div>
        </div>
        {videoId ? (
          <>
            <iframe
              title={topic.title}
              className="aspect-video min-h-0 w-full rounded-xl bg-black"
              src={'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId)}
              allow="encrypted-media; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
            <a
              className="mt-3 flex min-w-0 items-center gap-2 self-start text-sm hover:underline"
              href={'https://www.youtube.com/watch?v=' + videoId}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Youtube className="shrink-0 text-red-500" size={18} />
              <span className="shrink-0 font-medium">Open on YouTube</span>
              <span className="truncate text-muted-foreground">youtu.be/{videoId}</span>
              <ExternalLink size={14} className="shrink-0" />
            </a>
          </>
        ) : (
          <AcademyReader key={topic.id + topicLink(topic)} title={topic.title} url={topicLink(topic)} />
        )}
        <div className="flex items-center justify-between gap-2 pt-2 sm:pt-3">
          <Button variant="outline" size="sm" disabled={!index} onClick={() => openLesson(topics[index - 1])}>
            <ChevronLeft size={16} />
            <span className="sr-only sm:not-sr-only">Previous</span>
          </Button>
          <Button
            variant="ghost"
            aria-label={done.includes(topic.id) ? 'Completed' : 'Mark complete'}
            className="ml-auto shrink-0 gap-1 px-2 text-xs sm:gap-2 sm:px-3 sm:text-sm bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-300"
            size="sm"
            aria-pressed={done.includes(topic.id)}
            onClick={toggle}
          >
            <Check size={15} />
            <span>{done.includes(topic.id) ? 'Completed' : 'Mark complete'}</span>
          </Button>
          <Button
            className="gap-1 px-2 text-xs sm:gap-2 sm:px-3 sm:text-sm"
            size="sm"
            disabled={index === topics.length - 1}
            onClick={() => openLesson(topics[index + 1])}
          >
            Next lesson
            <ChevronRight size={16} />
          </Button>
        </div>
      </section>
    </main>
  )
}
