import { FormEvent, useEffect, useState } from 'react'
import { adminLogin, adminLogout, ApiError, getAdminOverview, saveInvitation } from '../api'

type Submission = { id: string; createdAt: string; payload: Record<string, string | number> }
type Overview = { messages: Submission[]; checkIns: Submission[]; responses: Submission[]; invite: Record<string, string> | null }

export function AdminPage() {
  const [token, setToken] = useState(() => sessionStorage.getItem('admin-token') || '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [data, setData] = useState<Overview | null>(null)
  const [tab, setTab] = useState<'messages' | 'checkIns' | 'responses' | 'invite'>('messages')
  const [invite, setInvite] = useState({ title: '', date: '', place: '', note: '' })
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!token) return
    setError('')
    getAdminOverview(token)
      .then((value) => {
        setData(value)
        if (value.invite) setInvite(value.invite)
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          sessionStorage.removeItem('admin-token')
          setToken('')
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load the dashboard.')
        }
      })
  }, [token])

  async function login(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await adminLogin(password)
      sessionStorage.setItem('admin-token', result.token)
      setToken(result.token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setBusy(false)
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await saveInvitation(token, invite)
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save the invitation.')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    await adminLogout(token).catch(() => null)
    sessionStorage.removeItem('admin-token')
    setToken('')
  }

  if (!token) return (
    <main className="grid min-h-screen place-items-center bg-[#3b2d2a] px-5 text-[#fffaf5]">
      <form onSubmit={login} className="w-full max-w-sm rounded-[2rem] bg-[#fffaf5] p-8 text-[#352724]">
        <a href="/" className="text-sm text-[#806d66]">← Back home</a>
        <h1 className="mt-8 font-serif text-4xl">Owner access</h1>
        <p className="mt-3 text-sm text-[#68534d]">Dashboard access.</p>
        <label className="field-label mt-7 block">Password
          <input autoFocus type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-[#4d3832]/15 bg-[#f8f3ed] p-4 outline-none focus:border-[#a65342]" />
        </label>
        {error && <p className="mt-3 text-sm text-[#a65342]">{error}</p>}
        {(error.includes('not deployed') || error.includes('could not be reached')) && (
          <p className="mt-3 rounded-xl bg-[#f0ded7] p-3 text-xs leading-5 text-[#6e3d34]">
            In Supabase, deploy the function at <strong>supabase/functions/server</strong> with JWT verification disabled.
          </p>
        )}
        <button disabled={busy} className="button-primary mt-5 w-full disabled:opacity-60">{busy ? 'Checking…' : 'Unlock dashboard'}</button>
      </form>
    </main>
  )

  const tabs = [
    ['messages', 'Miso messages'], ['checkIns', 'Check-ins'], ['responses', 'Replies'], ['invite', 'Edit invitation'],
  ] as const
  const list = tab === 'invite' ? [] : data?.[tab] || []

  return (
    <main className="min-h-screen bg-[#f8f3ed] px-5 py-8 text-[#352724] md:px-10">
      <header className="mx-auto flex max-w-6xl items-center justify-between">
        <div><span className="eyebrow">Private owner space</span><h1 className="mt-2 font-serif text-4xl">Between us</h1></div>
        <button onClick={signOut} className="button-secondary">Sign out</button>
      </header>
      <div className="mx-auto mt-10 max-w-6xl">
        {error && <p className="mb-5 rounded-xl bg-[#f0ded7] p-4 text-sm text-[#6e3d34]">{error}</p>}
        <div className="flex gap-2 overflow-x-auto pb-3">{tabs.map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`shrink-0 rounded-full px-4 py-2 text-sm ${tab === key ? 'bg-[#3d2d29] text-white' : 'bg-white'}`}>{label}</button>)}</div>
        {tab === 'invite' ? (
          <form onSubmit={save} className="mt-5 max-w-2xl rounded-[2rem] bg-white p-6 md:p-9">
            <h2 className="font-serif text-3xl">Date details</h2>
            <div className="mt-6 grid gap-5">
              {(['title', 'date', 'place'] as const).map((field) => <label key={field} className="field-label capitalize">{field}<input required value={invite[field]} onChange={(e) => setInvite({ ...invite, [field]: e.target.value })} className="mt-2 w-full rounded-xl border border-[#4d3832]/15 bg-[#f8f3ed] p-4 font-normal outline-none focus:border-[#a65342]" /></label>)}
              <label className="field-label">Personal note<textarea value={invite.note} onChange={(e) => setInvite({ ...invite, note: e.target.value })} className="field-textarea" /></label>
            </div>
            <button disabled={busy} className="button-primary mt-6 disabled:opacity-60">{busy ? 'Saving…' : saved ? 'Invitation saved' : 'Publish invitation'}</button>
          </form>
        ) : (
          <div className="mt-5 grid gap-4">
            {!data && <p>Loading entries…</p>}
            {data && list.length === 0 && <div className="rounded-2xl bg-white p-8 text-[#806d66]">No entries yet.</div>}
            {list.map((item) => (
              <article key={item.id} className="rounded-2xl bg-white p-6">
                <time className="text-xs uppercase tracking-wider text-[#806d66]">{new Date(item.createdAt).toLocaleString()}</time>
                <div className="mt-3 space-y-2">
                  {Object.entries(item.payload).map(([key, value]) => <p key={key}><strong className="capitalize">{key}:</strong> {String(value)}</p>)}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
