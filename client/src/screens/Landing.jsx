import { useState } from 'react'
import { normalizeName, normalizeRoomCode } from '../../../shared/contracts.js'
import { CLIENT_EVENT } from '../../../shared/events.js'
import { Icon, Notice } from '../components/Arcade.jsx'

export const ROLE_COPY = {
  architect: 'Build instant traps in marked bays. Drag a placed trap to relocate it once.',
  runner: 'Jump clear to save your Dash Break, or dash through a spike to launch onto a higher route.',
}

function ArenaArt() {
  return (
    <div className="arena-art" aria-hidden="true">
      <svg viewBox="0 0 650 660" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="arena-sky" x2=".8" y2="1"><stop stopColor="#26113e" /><stop offset=".72" stopColor="#111122" /><stop offset="1" stopColor="#061a29" /></linearGradient>
          <radialGradient id="arena-halo" cx=".5" cy=".45"><stop stopColor="#bb57fa" stopOpacity=".58" /><stop offset="1" stopColor="#502072" stopOpacity="0" /></radialGradient>
          <linearGradient id="arena-sun" x2="0" y2="1"><stop stopColor="#f8afff" /><stop offset="1" stopColor="#6632ed" /></linearGradient>
          <linearGradient id="arena-platform" x2="0" y2="1"><stop stopColor="#332859" /><stop offset="1" stopColor="#100c24" /></linearGradient>
          <pattern id="arena-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 40V0h40" fill="none" stroke="#bd90ef" strokeOpacity=".11" /></pattern>
          <pattern id="arena-rays" width="5" height="8" patternUnits="userSpaceOnUse"><rect width="5" height="2" fill="#1c122d" /></pattern>
        </defs>
        <rect width="650" height="660" fill="url(#arena-sky)" />
        <rect width="650" height="660" fill="url(#arena-grid)" />
        <ellipse cx="390" cy="290" rx="315" ry="285" fill="url(#arena-halo)" />
        <g className="arena-orbit" fill="none">
          <circle cx="389" cy="288" r="189" stroke="#cb91fe" strokeOpacity=".41" strokeDasharray="3 11" />
          <circle cx="389" cy="288" r="210" stroke="#b577f3" strokeOpacity=".2" />
          <path d="M180 288h-20m459 0h-20M389 79V58m0 439v20" stroke="#e0bbff" />
        </g>
        <circle cx="389" cy="288" r="153" fill="url(#arena-sun)" />
        <circle cx="389" cy="288" r="153" fill="url(#arena-rays)" opacity=".68" />
        <path d="M0 497v-39h27v-43h39v28h46v-84h37v-30h12v30h29v77h42v-55h41v52h33v-136h29v-20h11v20h18v17h21v95h20v-56h37v-26h36v102h24v-25h34v-94h34v65h36v-30h54v-58h20v281H0z" fill="#17142e" />
        <path d="M0 511v-21h63v-25h34v35h54v-62h51v28h95v-27h42v69h31v-89h49v45h38v35h68v-18h59v-43h66v222H0z" fill="#111225" />
        <path d="M121 385h42m-42 13h24m177-52h39m-39 14h24m96 23h29m89-16h23M177 455h13m210-15h12" fill="none" stroke="#d990fe" strokeOpacity=".37" strokeWidth="4" />
        <path d="M0 566h138l28 23h110l22-38h168l34 32h150v77H0z" fill="#0a0b18" />
        <g fill="url(#arena-platform)" stroke="#a878e3" strokeWidth="2">
          <path d="M47 500h211l15 17v37H83l-36-20z" />
          <path d="M358 430h292v49H380l-22-15z" />
          <path d="M491 328h159v40H508l-17-12z" />
        </g>
        <path d="M49 500h208m104-70h289m-156-102h156" stroke="#d59afb" strokeWidth="4" />
        <path d="M67 521h177m141-66h266m-139-109h138" stroke="#9d72cd" strokeOpacity=".36" strokeDasharray="7 10" />
        <path d="M456 428l12-32 13 32 13-42 14 42 13-27 12 27z" fill="#ff7895" stroke="#ffd4eb" strokeWidth="1.4" />
        <g className="arena-pixel-runner" fill="#92faec">
          <path d="M286 421h19v14h-19v20h-10v13h-20v-8h13v-15h7v-13h-9v-6h19z" />
          <path d="M286 414h19v-18h-19zM289 446h13v10h14v8h-22v-9h-5z" />
          <path d="M294 405h11v4h-11z" fill="#112638" />
          <path d="M248 433h16v4h-16zm-19 12h30v3h-30zm-12 13h27v4h-27z" opacity=".46" />
        </g>
        <g className="arena-sparks" fill="#a0fdeb">
          <path d="M105 138h4v16h-4zm-6 6h16v4H99zm421 373h4v14h-4zm-5 5h14v4h-14zm-28-375h3v3h-3zm-303 73h4v4h-4zm-68 69h3v3h-3zM564 218h6v6h-6z" />
        </g>
      </svg>
      <div className="arena-art-caption"><Icon name="target" size={17} /><span>Arena</span><strong>Neon Foundry</strong></div>
    </div>
  )
}

export default function Landing({ send, connection, pending, error, name, setName, code, setCode }) {
  const [validation, setValidation] = useState('')
  const online = connection === 'online'

  async function enter(event) {
    event.preventDefault()
    const action = event.nativeEvent.submitter?.value ?? (code ? 'join' : 'create')
    const displayName = normalizeName(name)
    if (!displayName) return setValidation('Enter a display name of 1–20 characters.')
    if (action === 'join' && !normalizeRoomCode(code)) return setValidation('Enter a valid six-character room code.')
    setValidation('')
    const entered = action === 'join'
      ? await send(CLIENT_EVENT.JOIN_ROOM, { name: displayName, code: normalizeRoomCode(code) })
      : await send(CLIENT_EVENT.CREATE_ROOM, { name: displayName })
    if (entered) setCode(entered.code)
  }

  return (
    <main className="page-width landing">
      <div className="landing-hero">
        <div className="hero-copy">
          <p className="eyebrow"><i /> 2-player competitive platformer</p>
          <h1 aria-label="TrapForge">Trap<br /><em>Forge</em></h1>
          <p className="tagline">Build the Danger. Beat the Odds.</p>
          <p className="hero-description">Build your rival’s obstacle course in real time. Then switch sides and race through theirs.</p>
          <div className="hero-actions">
            <a className="arcade-button primary" href="#play" onClick={() => document.getElementById('display-name')?.focus({ preventScroll: true })}>Play <Icon name="arrow" /></a>
            <a className="quiet-link" href="#how-to-play">How to play</a>
          </div>
          <form className="entry-panel" id="play" onSubmit={enter} noValidate>
            <div className="section-title"><Icon name="target" size={18} /><h2>Enter the arena</h2></div>
            <label htmlFor="display-name">Display name</label>
            <input id="display-name" name="displayName" maxLength={40} autoComplete="nickname"
              placeholder="Your name" value={name} onChange={event => { setName(event.target.value); setValidation('') }} />
            <div className="entry-actions">
              <button className="arcade-button primary" type="submit" value="create" disabled={!online || Boolean(pending)}>
                {pending === CLIENT_EVENT.CREATE_ROOM ? 'Creating…' : 'Create room'}
              </button>
              <div className="join-fields">
                <input aria-label="Room code" name="roomCode" value={code} maxLength={6} spellCheck={false}
                  placeholder="6-character code" onChange={event => { setCode(event.target.value.toUpperCase()); setValidation('') }} />
                <button className="arcade-button secondary" type="submit" value="join" disabled={!online || Boolean(pending)}>
                  {pending === CLIENT_EVENT.JOIN_ROOM ? 'Joining…' : 'Join room'}
                </button>
              </div>
            </div>
            <Notice message={validation || error} />
          </form>
        </div>
        <ArenaArt />
      </div>
      <section className="how-to" id="how-to-play">
        <header><p className="eyebrow"><i /> The rules</p><h2>How to play</h2></header>
        <div className="role-grid">
          {Object.entries(ROLE_COPY).map(([role, description]) => (
            <article key={role} className={`role-card ${role}`}>
              <div className="role-card-icon"><Icon name={role} size={26} /></div>
              <div><h3>{role === 'architect' ? 'Architect' : 'Runner'}</h3><p>{description}</p></div>
            </article>
          ))}
        </div>
        <p className="how-details">You have three minutes per round. Swap roles after Round 1. A finish beats a failed run. If both finish, the faster run wins. If neither finishes, the greater distance wins. Remaining lives break ties.</p>
        <div className="key-guide"><span><kbd>A</kbd> <kbd>D</kbd> or arrows to move</span><span><kbd>W</kbd> / <kbd>Space</kbd> to jump</span><span><kbd>Shift</kbd> to dash</span></div>
      </section>
    </main>
  )
}
