import { useEffect, useState } from 'react'
import { getInvitation, submitToSupabase } from '../api'

type Invite = { title: string; date: string; place: string; note: string }

export function InvitationPage() {
  const [invite, setInvite] = useState<Invite | null>(null)
  const [loading, setLoading] = useState(true)
  const [reply, setReply] = useState('')
  const [status, setStatus] = useState('')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    getInvitation()
      .then((data) => setInvite(data.invite))
      .catch((error) => setLoadError(error instanceof Error ? error.message : 'Unable to load the invitation.'))
      .finally(() => setLoading(false))
  }, [])

  async function respond(value: string) {
    setReply(value)
    setStatus('Saving…')
    try {
      await submitToSupabase('invites', { reply: value })
      setStatus('Thank you for being honest. Your answer is respected.')
    } catch {
      setStatus('That did not save. Please try again.')
    }
  }

  return (
    <main className="min-h-screen bg-[#dce6df] px-5 py-10 text-[#352724] md:py-16">
      <a href="/" className="font-serif text-xl italic">← Between us</a>
      <div className="mx-auto mt-14 max-w-4xl overflow-hidden rounded-[2.5rem] bg-[#fffaf5] shadow-[0_30px_100px_rgba(64,91,76,.16)] md:grid md:grid-cols-[1.05fr_.95fr]">
        <div className="relative min-h-96 bg-[#a9bfae] p-8 md:p-12">
          <span className="eyebrow">An invitation for you</span>
          {loading ? <p className="mt-16 font-serif text-4xl">Opening the envelope…</p> : invite ? (
            <div className="mt-16">
              <h1 className="font-serif text-5xl leading-[1.02]">{invite.title}</h1>
              <div className="mt-10 space-y-4 border-t border-[#3c5547]/20 pt-6">
                <p><span className="eyebrow mr-4">When</span>{invite.date}</p>
                <p><span className="eyebrow mr-4">Where</span>{invite.place}</p>
              </div>
              {invite.note && <p className="mt-8 leading-7 text-[#3c5547]">{invite.note}</p>}
            </div>
          ) : loadError ? (
            <div className="mt-16"><p className="font-serif text-4xl">The invitation could not open.</p><p className="mt-5 text-sm leading-6 text-[#3c5547]">{loadError}</p></div>
          ) : <p className="mt-16 font-serif text-4xl">A thoughtful plan is being prepared for you.</p>}
        </div>
        <div className="flex flex-col justify-center p-8 md:p-12">
          <span className="eyebrow">Your answer</span>
          <h2 className="mt-4 font-serif text-4xl">How does it feel?</h2>
          <p className="mt-4 leading-7 text-[#68534d]">There is no wrong answer, and you can always change your mind.</p>
          <div className="mt-8 grid gap-3">
            {['I’d like that', 'Maybe—let’s talk first', 'Not now'].map((value) => (
              <button key={value} onClick={() => respond(value)} className={`rounded-xl border px-5 py-4 text-left transition ${reply === value ? 'border-[#597264] bg-[#e5eee8]' : 'border-[#4d3832]/15 hover:border-[#597264]'}`}>{value}</button>
            ))}
          </div>
          {status && <p className="mt-5 text-sm text-[#597264]">{status}</p>}
        </div>
      </div>
    </main>
  )
}
