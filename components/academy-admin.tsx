'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { academyApi, getTopics, thumbnail, type Topic } from '@/lib/academy'
import { Button } from '@/components/ui/button'

const blank: Topic = { id: 0, title: '', summary: '', kind: 'pdf', url: '', visual: '' }
const field = 'mt-1 w-full rounded-lg border bg-background px-3 py-2 font-normal'

async function readPdf(file: File) {
  if (file.size > 5242880 || (await file.slice(0, 5).text()) !== '%PDF-')
    throw new Error('Choose a PDF up to 5 MB.')
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(new Error('Cannot read the PDF.'))
    reader.readAsDataURL(file)
  })
}

async function readImage(file: File) {
  if (file.size > 5242880 || !['image/jpeg', 'image/webp', 'image/png'].includes(file.type))
    throw new Error('Choose a PNG, JPEG or WebP up to 5 MB.')
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 640 / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Unable to prepare image.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/webp', 0.8)
    if (data.length > 180000) throw new Error('Try a smaller image.')
    return data
  } finally {
    image.close()
  }
}

export default function AcademyAdmin() {
  const [topics, setTopics] = useState<Topic[]>([])
  const [draft, setDraft] = useState(blank)
  const [pdf, setPdf] = useState<File>()
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  const [loaded, setLoaded] = useState(false)
  const current = topics.find((t) => t.id === draft.id)
  const preview = thumbnail(draft)
  const stored = current?.kind === 'pdf' && !current.url
  function load() {
    setBusy(true)
    setMessage('')
    getTopics()
      .then((rows) => {
        setTopics(rows)
        setLoaded(true)
      })
      .catch(() =>
        setMessage('Lessons unavailable. Check that the academy API and database migration are installed.'),
      )
      .finally(() => setBusy(false))
  }
  useEffect(load, [])
  function select(t: Topic) {
    setDraft(t)
    setPdf(undefined)
    setMessage('')
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(academyApi + (draft.id ? '/' + draft.id : ''), {
        method: draft.id ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, pdf: pdf ? await readPdf(pdf) : undefined }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok || !result?.id)
        throw new Error(result?.error || 'Could not save. Check your admin session and file size.')
      setTopics((rows) => (draft.id ? rows.map((t) => (t.id === result.id ? result : t)) : [...rows, result]))
      select(result)
      setMessage('Lesson published.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Save failed.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Finance Academy</h2>
        <a className="text-sm underline" href="/dashboard/academy" target="_blank" rel="noopener">
          View academy ↗
        </a>
      </div>
      <p className="mb-5 text-sm text-muted-foreground">
        Changes appear in the course outline. Upload a PDF or paste an embeddable YouTube link.
      </p>
      {message && (
        <p className="mb-4 rounded-lg bg-muted p-3 text-sm" role="status">
          {message}
        </p>
      )}
      {!loaded ? (
        <Button disabled={busy} onClick={load}>
          {busy ? 'Loading…' : 'Retry'}
        </Button>
      ) : (
        <div className="grid gap-6 md:grid-cols-[310px_1fr]">
          <div>
            <Button className="mb-3 w-full" disabled={busy} onClick={() => select(blank)}>
              + Add lesson
            </Button>
            <div className="max-h-52 overflow-auto rounded-xl border md:max-h-[640px]">
              {topics.map((t) => (
                <button
                  key={t.id}
                  disabled={busy}
                  aria-pressed={draft.id === t.id}
                  onClick={() => select(t)}
                  className="block w-full break-words border-b p-3 text-left text-sm hover:bg-muted aria-pressed:bg-emerald-500/15"
                >
                  <span className="mr-2 text-xs uppercase text-muted-foreground">{t.kind}</span>
                  {t.title}
                </button>
              ))}
            </div>
          </div>
          <form onSubmit={save} className="min-w-0 rounded-2xl border p-5">
            <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm font-medium">
              <legend className="mb-4 text-lg font-semibold">
                {draft.id ? 'Edit lesson' : 'New lesson'}
              </legend>
              <label>
                Lesson title
                <input
                  className={field}
                  required
                  maxLength={150}
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </label>
              <label>
                Short description
                <textarea
                  maxLength={300}
                  className={field}
                  value={draft.summary}
                  onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                />
              </label>
              <label>
                Format
                <select
                  className={field}
                  value={draft.kind}
                  onChange={(e) => {
                    const kind = e.target.value as Topic['kind']
                    setPdf(undefined)
                    setDraft({ ...draft, kind, url: current?.kind === kind ? current.url : '' })
                  }}
                >
                  <option value="pdf">PDF</option>
                  <option value="youtube">YouTube video</option>
                </select>
              </label>
              {draft.kind === 'pdf' && (
                <label>
                  Upload PDF (up to 5 MB)
                  <input
                    type="file"
                    accept="application/pdf"
                    className={field}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (file) {
                        setPdf(file)
                        setDraft({ ...draft, url: '' })
                      }
                    }}
                  />
                  {pdf && <span className="break-all">{pdf.name}</span>}
                  {stored && !pdf && !draft.url && <span>Keeping the uploaded PDF.</span>}
                </label>
              )}
              <label>
                {draft.kind === 'youtube'
                  ? 'YouTube video URL'
                  : 'Or use a direct PDF URL that allows cross-origin reading'}
                <input
                  className={field}
                  placeholder="https://…"
                  required={draft.kind === 'youtube' || (!pdf && !stored)}
                  value={draft.url}
                  onChange={(e) => {
                    setPdf(undefined)
                    setDraft({ ...draft, url: e.target.value })
                  }}
                />
              </label>
              <div className="flex flex-wrap items-center gap-4">
                {preview && (
                  <img
                    className="aspect-video w-36 rounded-lg border object-cover"
                    alt="Lesson preview"
                    src={preview}
                  />
                )}
                <label className="min-w-0 flex-1 basis-56">
                  Cover image (optional)
                  <input
                    className={field}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      setBusy(true)
                      setMessage('')
                      try {
                        const visual = await readImage(file)
                        setDraft((d) => ({ ...d, visual }))
                      } catch {
                        setMessage('Upload a smaller JPEG, PNG or WebP image up to 5 MB.')
                      } finally {
                        setBusy(false)
                      }
                    }}
                  />
                </label>
              </div>
              <label>
                Or use an image URL
                <input
                  className={field}
                  placeholder="https://…"
                  type="url"
                  value={draft.visual.startsWith('data:') ? '' : draft.visual}
                  onChange={(e) => setDraft({ ...draft, visual: e.target.value })}
                />
              </label>
              {draft.visual && (
                <button
                  type="button"
                  className="justify-self-start underline"
                  onClick={() => setDraft({ ...draft, visual: '' })}
                >
                  Remove custom image
                </button>
              )}
              <div className="flex flex-wrap items-center gap-4">
                <Button type="submit">
                  {busy ? 'Working…' : draft.id ? 'Save changes' : 'Publish lesson'}
                </Button>
                {current && (
                  <a
                    href={`/dashboard/academy#lesson-${current.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Preview in course ↗
                  </a>
                )}
              </div>
            </fieldset>
          </form>
        </div>
      )}
    </section>
  )
}
