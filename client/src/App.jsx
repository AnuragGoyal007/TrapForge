import { useState } from 'react'
import { PHASE, ROLE } from '../../shared/constants.js'
import { CLIENT_EVENT } from '../../shared/events.js'
import ArchitectScreen from './architect/ArchitectScreen.jsx'
import { Icon, Logo, Notice, ServerStatus } from './components/Arcade.jsx'
import { useRoom } from './components/useRoom.js'
import { RunnerScreen } from './runner/index.js'
import Landing from './screens/Landing.jsx'
import Lobby from './screens/Lobby.jsx'
import Results from './screens/Results.jsx'

export default function App() {
  const { socket, connection, room, playerId, pending, error, send } = useRoom()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const state = room?.state
  const me = state?.players.find(player => player.id === playerId)
  const opponent = state?.players.find(player => player.id !== playerId)
  const inGame = state?.phase === PHASE.COUNTDOWN || state?.phase === PHASE.PLAYING
  const roundKey = `${state?.code}:${state?.round?.number}`

  let screen
  if (!me) {
    screen = <Landing {...{ send, connection, pending, error, name, setName, code, setCode }} />
  } else if (state.phase === PHASE.LOBBY) {
    screen = <Lobby key={state.code} {...{ state, me, opponent, send, error, pending }} />
  } else if (inGame && me.role === ROLE.ARCHITECT) {
    screen = <ArchitectScreen key={roundKey} {...{ state, send, pending, error }} />
  } else if (inGame && me.role === ROLE.RUNNER) {
    screen = <main className="runner-view">
      <RunnerScreen key={roundKey} state={state} socket={socket} />
      {error && <div className="page-width"><Notice message={error} /></div>}
    </main>
  } else if (state.phase === PHASE.INTERMISSION || state.phase === PHASE.RESULTS) {
    screen = <Results stats={room.stats} {...{ state, me, opponent, send, pending, error }} />
  }

  return <div className={`arcade-app ${inGame && me?.role === ROLE.RUNNER ? 'runner-theme' : ''}`}>
    <header className="site-header">
      <div className="page-width header-inner">
        <Logo />
        <div className="header-actions">
          <ServerStatus connection={connection} />
          {me && <span className="header-room">Room <strong>{state.code}</strong></span>}
          {me && state.phase !== PHASE.INTERMISSION && state.phase !== PHASE.RESULTS &&
            <button className="arcade-button compact" type="button" disabled={Boolean(pending)}
              onClick={() => send(CLIENT_EVENT.LEAVE_ROOM)}><Icon name="door" size={16} />Leave room</button>}
          {!me && <a className="quiet-link header-guide" href="#how-to-play">How to play</a>}
        </div>
      </div>
    </header>
    {screen}
  </div>
}
