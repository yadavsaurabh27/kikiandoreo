import { ChangeEvent, useEffect, useRef, useState } from 'react'
import { submitToSupabase } from './api'

type AddedMemory = {
  id: number
  title: string
  note: string
  url: string
}

type CheckIn = {
  mood: number
  good: string
  hard: string
  date: string
}

const memories = [
  {
    title: 'The day everything felt easy',
    note: 'A small moment I never want to take for granted.',
    colors: 'from-[#f7c7ba] via-[#f6ded6] to-[#d99880]',
  },
  {
    title: 'Our favorite kind of afternoon',
    note: 'No big plans. Just time together.',
    colors: 'from-[#c4d5ca] via-[#e7ddd0] to-[#90a99a]',
  },
  {
    title: 'Still one of my favorite memories',
    note: 'I hope there are more honest, gentle days ahead.',
    colors: 'from-[#c9c3d9] via-[#eee4dc] to-[#a693b1]',
  },
]

const addedColors = [
  'from-[#f7c7ba] via-[#f6ded6] to-[#d99880]',
  'from-[#c4d5ca] via-[#e7ddd0] to-[#90a99a]',
  'from-[#c9c3d9] via-[#eee4dc] to-[#a693b1]',
]

// Shrinks large photos in the browser before uploading so they load quickly.
async function preparePhoto(file: File): Promise<Blob> {
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86))
    return blob ?? file
  } catch {
    return file
  }
}

const moodLabels = ['Very low', 'Low', 'Okay', 'Good', 'Really good']

function ArrowIcon({ direction = 'right' }: { direction?: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-4 w-4 ${direction === 'left' ? 'rotate-180' : ''}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M5 12h14M14 7l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function CatIcon() {
  return (
    <svg viewBox="0 0 180 150" className="h-32 w-40" aria-hidden="true">
      <path
        d="M43 51 31 14l38 25a68 68 0 0 1 42 0l38-25-12 38c12 12 19 29 19 47 0 32-29 48-66 48s-66-16-66-48c0-19 7-35 19-48Z"
        fill="#e8a38e"
        stroke="#3b2926"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="m41 26 19 17-13 8Z" fill="#f7d2c7" />
      <path d="m139 26-19 17 13 8Z" fill="#f7d2c7" />
      <path d="M62 91c5-4 11-4 16 0M102 91c5-4 11-4 16 0" fill="none" stroke="#3b2926" strokeWidth="3" strokeLinecap="round" />
      <path d="m84 102 6 5 6-5c-3-4-9-4-12 0ZM90 107v8m0 0c-7 7-13 3-15 0m15 0c7 7 13 3 15 0" fill="#6d4b45" stroke="#3b2926" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 106 18 99m33 18-34 3m113-14 32-7m-33 18 34 3" fill="none" stroke="#3b2926" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export default function App() {
  const [memory, setMemory] = useState(0)
  const [photos, setPhotos] = useState<Record<number, string>>({
    0: '/our-memory.jpg',
    1: '/our-memory-2.jpg',
    2: '/our-memory-3.jpg',
  })
  const [message, setMessage] = useState('')
  const [messageStatus, setMessageStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [inviteReply, setInviteReply] = useState('')
  const [inviteStatus, setInviteStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [checkIn, setCheckIn] = useState<CheckIn>({ mood: 3, good: '', hard: '', date: '' })
  const [checkInStatus, setCheckInStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const fileInput = useRef<HTMLInputElement>(null)
  const [addedMemories, setAddedMemories] = useState<AddedMemory[]>([])
  const [showAddForm, setShowAddForm] = useState(false)
  const [newPhoto, setNewPhoto] = useState<File | null>(null)
  const [newPhotoPreview, setNewPhotoPreview] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newNote, setNewNote] = useState('')
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [uploadError, setUploadError] = useState('')
  const newPhotoInput = useRef<HTMLInputElement>(null)

  const allMemories = [
    ...memories.map((item, index) => ({ ...item, photo: photos[index], addedId: null as number | null })),
    ...addedMemories.map((item, index) => ({
      title: item.title || 'A new memory',
      note: item.note,
      colors: addedColors[index % addedColors.length],
      photo: item.url,
      addedId: item.id as number | null,
    })),
  ]
  const current = allMemories[Math.min(memory, allMemories.length - 1)]

  useEffect(() => {
    fetch('/api/photos')
      .then((response) => (response.ok ? response.json() : []))
      .then((items) => Array.isArray(items) && setAddedMemories(items))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!newPhoto) {
      setNewPhotoPreview('')
      return
    }
    const url = URL.createObjectURL(newPhoto)
    setNewPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [newPhoto])

  useEffect(() => {
    const saved = localStorage.getItem('us-check-in')
    if (saved) setCheckIn(JSON.parse(saved))
  }, [])

  function moveMemory(step: number) {
    setMemory((current) => (current + step + allMemories.length) % allMemories.length)
  }

  function closeAddForm() {
    setShowAddForm(false)
    setNewPhoto(null)
    setNewTitle('')
    setNewNote('')
    setUploadStatus('idle')
    setUploadError('')
  }

  async function uploadMemory() {
    if (!newPhoto) return
    setUploadStatus('saving')
    setUploadError('')
    try {
      const body = new FormData()
      body.append('photo', await preparePhoto(newPhoto), newPhoto.name)
      body.append('title', newTitle)
      body.append('note', newNote)
      const response = await fetch('/api/photos', { method: 'POST', body })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error || 'The photo could not be saved. Please try again.')
      setAddedMemories((items) => [...items, data])
      setMemory(memories.length + addedMemories.length)
      closeAddForm()
    } catch (error) {
      setUploadStatus('error')
      setUploadError(error instanceof Error ? error.message : 'The photo could not be saved. Please try again.')
    }
  }

  async function removeMemory(id: number) {
    if (!window.confirm('Remove this memory?')) return
    const response = await fetch(`/api/photos/${id}`, { method: 'DELETE' }).catch(() => null)
    if (!response?.ok) {
      window.alert('That memory could not be removed. Please try again.')
      return
    }
    setAddedMemories((items) => items.filter((item) => item.id !== id))
    setMemory((index) => Math.max(0, index - 1))
  }

  function addPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setPhotos((current) => ({ ...current, [memory]: String(reader.result) }))
    reader.readAsDataURL(file)
  }

  async function saveMessage() {
    if (!message.trim()) return
    setMessageStatus('saving')
    try {
      await submitToSupabase('messages', { text: message })
      setMessage('')
      setMessageStatus('saved')
      window.setTimeout(() => setMessageStatus('idle'), 3000)
    } catch {
      setMessageStatus('error')
    }
  }

  async function saveCheckIn() {
    setCheckInStatus('saving')
    const next = { ...checkIn, date: new Date().toISOString() }
    try {
      await submitToSupabase('check-ins', { mood: next.mood, good: next.good, hard: next.hard })
      localStorage.setItem('us-check-in', JSON.stringify(next))
      setCheckIn(next)
      setCheckInStatus('saved')
      window.setTimeout(() => setCheckInStatus('idle'), 3000)
    } catch {
      setCheckInStatus('error')
    }
  }

  async function chooseInviteReply(reply: string) {
    setInviteReply(reply)
    setInviteStatus('saving')
    try {
      await submitToSupabase('invites', { reply })
      setInviteStatus('saved')
    } catch {
      setInviteStatus('error')
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f8f3ed] text-[#352724]">
      <nav className="fixed inset-x-0 top-0 z-50 border-b border-[#4d3832]/10 bg-[#f8f3ed]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
          <a href="/admin" className="font-serif text-xl italic tracking-tight" title="Between us">Between us</a>
          <div className="hidden items-center gap-7 text-xs font-medium uppercase tracking-[0.15em] md:flex">
            <a className="nav-link" href="#memories">Memories</a>
            <a className="nav-link" href="#listen">Talk to Miso</a>
            <a className="nav-link" href="/invitation">An invitation</a>
            <a className="nav-link" href="#check-in">Check in</a>
          </div>
          <a href="#listen" className="rounded-full bg-[#3d2d29] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#6e4940]">
            Say what’s on your mind
          </a>
        </div>
      </nav>

      <section id="home" className="relative flex min-h-[94vh] items-center pt-24">
        <div className="hero-orb left-[-14rem] top-[12rem] bg-[#e8a38e]/35" />
        <div className="hero-orb right-[-12rem] top-[5rem] bg-[#b9cabc]/45" />
        <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 py-16 md:grid-cols-[1.08fr_.92fr] md:px-8">
          <div className="relative z-10">
            <span className="eyebrow">No grand promises. Just real effort.</span>
            <h1 className="mt-7 max-w-2xl font-serif text-[clamp(4rem,9vw,7.5rem)] leading-[.78] tracking-[-.055em]">
              I want to <span className="italic text-[#a65342]">listen</span><br />better.
            </h1>
            <p className="mt-9 max-w-lg text-lg leading-8 text-[#68534d]">
              This little corner is for our memories, honest feelings, and invitations with no pressure. You never owe me an answer—only the truth, whenever you’re ready.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#listen" className="button-primary">Tell me something <ArrowIcon /></a>
              <a href="#memories" className="button-secondary">See our memories</a>
            </div>
          </div>
          <div className="relative mx-auto h-[480px] w-full max-w-[420px]">
            <div className="absolute right-0 top-5 h-[370px] w-[285px] rotate-6 rounded-[9rem_9rem_2rem_2rem] bg-[#b9cabc] p-3 shadow-2xl shadow-[#7f665c]/15">
              <div className="flex h-full items-center justify-center rounded-[8rem_8rem_1.4rem_1.4rem] border border-white/50 bg-gradient-to-b from-[#d8e1da] to-[#9cb1a2]">
                <span className="max-w-32 text-center font-serif text-xl italic text-[#405149]">a place for your favorite photo</span>
              </div>
            </div>
            <div className="absolute bottom-4 left-0 h-[285px] w-[225px] -rotate-6 rounded-2xl bg-white p-3 shadow-2xl shadow-[#7f665c]/20">
              <div className="flex h-[225px] items-center justify-center rounded-xl bg-gradient-to-br from-[#f4c9bd] to-[#d58f7c]">
                <svg viewBox="0 0 100 85" className="w-24 opacity-65" fill="none" stroke="#71483e" strokeWidth="2">
                  <path d="M12 69c14-22 26-30 38-12 14-25 24-26 39 12H12Z" />
                  <circle cx="31" cy="28" r="9" />
                  <rect x="3" y="7" width="94" height="70" rx="6" />
                </svg>
              </div>
              <p className="pt-3 text-center font-serif italic">Your story belongs here</p>
            </div>
            <div className="absolute left-3 top-2 rounded-full bg-[#fffaf5] px-4 py-2 text-xs shadow-lg">Made with care, not pressure</div>
          </div>
        </div>
      </section>

      <section id="memories" className="section bg-[#3b2d2a] text-[#fffaf5]">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <span className="eyebrow text-[#e8a38e]">01 — Remembering</span>
              <h2 className="section-title mt-5">The little things<br /><span className="italic text-[#dca18f]">I hold close.</span></h2>
            </div>
            <p className="max-w-sm leading-7 text-[#d8cbc6]">Add your own photos to make this space feel like yours. Use “Add a memory” to save a new one here for good.</p>
          </div>
          <div className="grid items-center gap-10 md:grid-cols-[1.25fr_.75fr]">
            <div className={`relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-gradient-to-br ${current.colors}`}>
              {current.photo ? (
                <img src={current.photo} alt="A personal memory" className="h-full w-full object-cover" />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-[#3b2d2a]/70">
                  <svg viewBox="0 0 100 85" className="mb-5 w-20" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M12 69c14-22 26-30 38-12 14-25 24-26 39 12H12Z" /><circle cx="31" cy="28" r="9" /><rect x="3" y="7" width="94" height="70" rx="6" />
                  </svg>
                  <button onClick={() => fileInput.current?.click()} className="rounded-full border border-current px-5 py-2 text-sm transition hover:bg-white/30">Add your photo</button>
                  <input ref={fileInput} onChange={addPhoto} type="file" accept="image/*" className="hidden" />
                </div>
              )}
              <span className="absolute right-5 top-5 rounded-full bg-black/25 px-3 py-1 text-xs text-white backdrop-blur-md">{String(memory + 1).padStart(2, '0')} / {String(allMemories.length).padStart(2, '0')}</span>
            </div>
            <div>
              <div className="mb-8 h-px bg-white/20" />
              <h3 className="font-serif text-4xl leading-tight">{current.title}</h3>
              {current.note && <p className="mt-5 text-lg leading-8 text-[#d8cbc6]">{current.note}</p>}
              <div className="mt-10 flex gap-3">
                <button aria-label="Previous memory" onClick={() => moveMemory(-1)} className="round-button"><ArrowIcon direction="left" /></button>
                <button aria-label="Next memory" onClick={() => moveMemory(1)} className="round-button"><ArrowIcon /></button>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => (showAddForm ? closeAddForm() : setShowAddForm(true))}
                  className="rounded-full border border-white/30 px-5 py-2 text-sm transition hover:bg-white/10"
                >
                  {showAddForm ? 'Cancel' : '+ Add a memory'}
                </button>
                {current.addedId !== null && !showAddForm && (
                  <button
                    onClick={() => removeMemory(current.addedId as number)}
                    className="text-sm text-[#d8cbc6] underline-offset-4 transition hover:text-white hover:underline"
                  >
                    Remove this memory
                  </button>
                )}
              </div>
              {showAddForm && (
                <div className="mt-6 rounded-2xl border border-white/15 bg-white/5 p-5">
                  <button
                    type="button"
                    onClick={() => newPhotoInput.current?.click()}
                    className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/30 text-sm text-[#d8cbc6] transition hover:bg-white/5"
                  >
                    {newPhotoPreview ? (
                      <img src={newPhotoPreview} alt="Selected photo preview" className="h-full w-full object-cover" />
                    ) : (
                      'Choose a photo'
                    )}
                  </button>
                  <input
                    ref={newPhotoInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => setNewPhoto(event.target.files?.[0] ?? null)}
                  />
                  <input
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    maxLength={120}
                    placeholder="Give it a title"
                    className="mt-4 w-full rounded-xl border border-white/15 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-[#a8958f] focus:border-[#e8a38e]"
                  />
                  <textarea
                    value={newNote}
                    onChange={(event) => setNewNote(event.target.value)}
                    maxLength={400}
                    placeholder="A little note about it (optional)"
                    className="mt-3 min-h-20 w-full resize-none rounded-xl border border-white/15 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-[#a8958f] focus:border-[#e8a38e]"
                  />
                  {uploadError && <p className="mt-3 text-sm text-[#f0a693]">{uploadError}</p>}
                  <button
                    onClick={uploadMemory}
                    disabled={!newPhoto || uploadStatus === 'saving'}
                    className="mt-4 rounded-full bg-[#e8a38e] px-5 py-2 text-sm font-medium text-[#3b2d2a] transition hover:bg-[#f2b8a6] disabled:opacity-50"
                  >
                    {uploadStatus === 'saving' ? 'Saving…' : 'Save memory'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section id="listen" className="section relative">
        <div className="mx-auto grid max-w-6xl items-center gap-16 px-5 md:grid-cols-[.8fr_1.2fr] md:px-8">
          <div className="text-center md:text-left">
            <div className="mx-auto w-fit md:mx-0"><CatIcon /></div>
            <span className="eyebrow">02 — A listening space</span>
            <h2 className="section-title mt-5">Miso is all<br /><span className="italic text-[#a65342]">ears.</span></h2>
            <p className="mt-6 max-w-md leading-7 text-[#68534d]">Say the awkward, hard, or unfinished thing. No fixing, no arguing—just space for what you feel.</p>
          </div>
          <div className="rounded-[2rem] border border-[#4d3832]/10 bg-[#fffaf5] p-6 shadow-[0_24px_80px_rgba(83,57,48,.09)] md:p-10">
            <label htmlFor="cat-note" className="font-serif text-2xl">What do you wish I understood?</label>
            <textarea
              id="cat-note"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="You can be completely honest here..."
              className="mt-5 min-h-44 w-full resize-none rounded-2xl border border-[#4d3832]/15 bg-[#f8f3ed] p-5 leading-7 outline-none transition placeholder:text-[#9a8780] focus:border-[#a65342]"
            />
            <div className="mt-5 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <button disabled={messageStatus === 'saving'} onClick={saveMessage} className="button-primary shrink-0 disabled:opacity-60">
                {messageStatus === 'saving' ? 'Saving…' : messageStatus === 'saved' ? 'Saved safely' : messageStatus === 'error' ? 'Try again' : 'Let Miso hold it'}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section id="invites" className="section bg-[#dce6df]">
        <div className="mx-auto max-w-6xl px-5 text-center md:px-8">
          <span className="eyebrow">03 — A private invitation</span>
          <h2 className="section-title mx-auto mt-5 max-w-3xl">Something planned<br /><span className="italic text-[#597264]">just for you.</span></h2>
          <p className="mx-auto mt-6 max-w-xl leading-7 text-[#52645b]">The details have their own little page. No pressure, and every answer is respected.</p>
          <a href="/invitation" className="button-primary mt-9">Open your invitation <ArrowIcon /></a>
        </div>
      </section>

      <section id="check-in" className="section">
        <div className="mx-auto max-w-4xl px-5 md:px-8">
          <div className="text-center">
            <span className="eyebrow">04 — A gentle check-in</span>
            <h2 className="section-title mt-5">How are you,<br /><span className="italic text-[#a65342]">really?</span></h2>
            <p className="mx-auto mt-6 max-w-xl leading-7 text-[#68534d]">This isn’t a scorecard. It’s a way to notice patterns and make room for your experience.</p>
          </div>
          <div className="mt-12 rounded-[2rem] border border-[#4d3832]/10 bg-[#fffaf5] p-6 md:p-10">
            <div className="flex items-end justify-between">
              <label className="font-serif text-2xl">Today I feel...</label>
              <span className="rounded-full bg-[#f0ded7] px-4 py-1 text-sm text-[#8d4a3d]">{moodLabels[checkIn.mood - 1]}</span>
            </div>
            <input
              aria-label="Mood from very low to really good"
              type="range"
              min="1"
              max="5"
              value={checkIn.mood}
              onChange={(event) => setCheckIn({ ...checkIn, mood: Number(event.target.value) })}
              className="mood-range mt-8 w-full"
            />
            <div className="mt-2 flex justify-between text-xs text-[#8b7770]"><span>Very low</span><span>Really good</span></div>
            <div className="mt-9 grid gap-5 md:grid-cols-2">
              <label className="field-label">Something that felt good
                <textarea value={checkIn.good} onChange={(event) => setCheckIn({ ...checkIn, good: event.target.value })} placeholder="A moment, a word, a feeling..." className="field-textarea" />
              </label>
              <label className="field-label">Something that felt hard
                <textarea value={checkIn.hard} onChange={(event) => setCheckIn({ ...checkIn, hard: event.target.value })} placeholder="Anything you want to name..." className="field-textarea" />
              </label>
            </div>
            <div className="mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <button disabled={checkInStatus === 'saving'} onClick={saveCheckIn} className="button-primary disabled:opacity-60">
                {checkInStatus === 'saving' ? 'Saving…' : checkInStatus === 'saved' ? 'Check-in saved' : checkInStatus === 'error' ? 'Try saving again' : 'Save today’s check-in'}
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#4d3832]/10 px-5 py-10 text-center">
        <p className="font-serif text-2xl italic">Trust is built in small, consistent moments.</p>
        <p className="mt-3 text-xs uppercase tracking-[.16em] text-[#806d66]">No pressure. No hidden answers. Just honesty.</p>
      </footer>
    </main>
  )
}
