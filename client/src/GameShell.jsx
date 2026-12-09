import { PHASE, ROLE } from '../../shared/constants.js'
import { RunnerScreen } from './runner/index.js'

function ArchitectPlaceholder() {
  return <main><h1>Architect</h1></main>
}

export default function GameShell({ state, socket, Architect = ArchitectPlaceholder }) {
  const player = state?.players.find(({ id }) => id === socket?.id)
  const inRound = state?.phase === PHASE.COUNTDOWN || state?.phase === PHASE.PLAYING
  if (inRound && player?.role === ROLE.RUNNER) return <RunnerScreen state={state} socket={socket} />
  if (inRound && player?.role === ROLE.ARCHITECT) return <Architect state={state} socket={socket} />

  return <main><h1>Build or Break</h1></main>
}
