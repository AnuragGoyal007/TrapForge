import { useEffect, useRef, useState } from 'react'
import { OBSTACLES } from '../../../shared/constants.js'
import { MAP } from '../../../shared/map.js'
import { obstacleBounds } from '../../../shared/obstacleGeometry.js'
import { obstacleSprites } from '../assets/obstacles/art.js'
import { Icon } from '../components/Arcade.jsx'
import { dashBreakCaption } from '../components/courseEffects.js'
import { drawRound, drawTerrain } from './courseArt.js'
import { findPlacement, toWorld } from './placement.js'

const styleBox = ({ x, y, w, h }) => ({
  left: `${x / MAP.width * 100}%`, top: `${y / MAP.height * 100}%`,
  width: `${w / MAP.width * 100}%`, height: `${h / MAP.height * 100}%`,
})

function Overview({ round, occupied, position, navigate }) {
  const { width, height } = MAP
  return <div className="overview">
    <div className="map-title"><span>Course overview</span><small>Click or use arrow keys to pan</small></div>
    <div className="overview-track">
      <svg aria-hidden="true" viewBox={`0 225 ${width} ${height - 225}`} preserveAspectRatio="none">
        {MAP.protectedAreas.map(area => <rect key={area.x} x={area.x} y={area.y} width={area.w} height={area.h} fill="#282a49" />)}
        {MAP.platforms.map(platform => <rect key={platform.x + ':' + platform.y} x={platform.x} y={platform.y} width={platform.w} height={platform.h} fill="#524573" />)}
        {MAP.slots.map(slot => <rect key={slot.id} x={slot.x} y={slot.y} width={slot.w} height={slot.h}
          fill={occupied.get(slot.id)?.type === 'launchPad' ? '#92ffce' : occupied.has(slot.id) ? '#ff7294' : '#9175c9'} />)}
        {[MAP.startX, ...MAP.checkpoints, MAP.finishX].map(x => <path key={x} d={`M${x} 280v195`} stroke="#82a9be" strokeWidth="7" />)}
        <rect x={position.left * width} y="225" width={position.span * width} height={height - 225}
          fill="#9e72ff20" stroke="#b993ff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <ellipse cx={round.runner.x + round.runner.w / 2} cy={round.runner.y + round.runner.h / 2} rx="20" ry="22" fill="#83ffed" />
      </svg>
      <input className="overview-range" aria-label="Construction viewport position" type="range" min="0" max="1000"
        value={Math.round(position.left / Math.max(0.001, 1 - position.span) * 1000)}
        onChange={event => navigate(Number(event.target.value) / 1000)} />
    </div>
    <div className="overview-legend"><span>Spawn</span><span>Protected checkpoint sectors</span><span>Finish</span></div>
  </div>
}

export default function ConstructionMap({ round, occupied, selected, describeSlot, place, busy, playing, viewport, stage, drag, bind, suppressClick }) {
  const terrain = useRef(null)
  const scene = useRef(null)
  const motion = useRef(null)
  const [hover, setHover] = useState(null)
  const [focused, setFocused] = useState(null)
  const [position, setPosition] = useState({ left: 0, span: 1 })

  useEffect(() => {
    motion.current = window.matchMedia('(prefers-reduced-motion: reduce)')
    drawTerrain(terrain.current.getContext('2d'))
  }, [])
  useEffect(() => { drawRound(scene.current.getContext('2d'), round, motion.current.matches) }, [round])
  useEffect(() => {
    const node = viewport.current
    const sync = () => setPosition({ left: node.scrollLeft / node.scrollWidth, span: node.clientWidth / node.scrollWidth })
    const resize = new ResizeObserver(sync)
    resize.observe(node)
    node.addEventListener('scroll', sync, { passive: true })
    sync()
    return () => { resize.disconnect(); node.removeEventListener('scroll', sync) }
  }, [viewport])

  function jump(fraction) {
    const node = viewport.current
    node.scrollLeft = fraction * (node.scrollWidth - node.clientWidth)
  }

  function findRunner() {
    const node = viewport.current
    node.scrollLeft = node.scrollWidth * (round.runner.x / MAP.width) - node.clientWidth / 2
  }

  function movePointer(event) {
    setHover(toWorld(viewport.current, stage.current, event.clientX, event.clientY))
  }

  const trap = drag?.type ?? selected
  const focusedSlot = !drag && !hover && MAP.slots.find(slot => slot.id === focused)
  const target = focusedSlot ? { slot: focusedSlot, issue: describeSlot(focusedSlot, trap) }
    : findPlacement(drag ? drag.point : hover, slot => describeSlot(slot, trap, drag?.source), Boolean(drag))
  const hoverObstacle = !drag && occupied.get(target?.slot?.id)
  const preview = !hoverObstacle && (target?.slot ? obstacleBounds(trap, target.slot) : target?.grid)
  const message = target?.issue
  const dashBreak = dashBreakCaption(round)

  return <section className="arcade-panel course-panel" aria-label="Construction map">
    <div className="construction-bar">
      <div><strong>Construction viewport</strong><span className="construction-selection">{OBSTACLES[trap].label} · {drag?.source ? 'One-time move' : `${OBSTACLES[trap].cost} energy`}</span></div>
      <div className="pan-actions">
        <button className="arcade-button icon-button" type="button" aria-label="Pan left"
          onClick={() => { viewport.current.scrollLeft -= viewport.current.clientWidth * 0.75 }}><Icon name="left" size={16} /></button>
        <button className="arcade-button compact" type="button" onClick={findRunner}>Find Runner</button>
        <button className="arcade-button icon-button" type="button" aria-label="Pan right"
          onClick={() => { viewport.current.scrollLeft += viewport.current.clientWidth * 0.75 }}><Icon name="arrow" size={16} /></button>
      </div>
    </div>
    <div className="stage-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable grid with ten construction bays">
      <div className="build-stage" ref={stage} style={{ aspectRatio: `${MAP.width} / ${MAP.height}` }}
        onPointerMove={movePointer} onPointerLeave={() => setHover(null)}>
        <canvas aria-hidden="true" width={MAP.width} height={MAP.height} ref={terrain} />
        <canvas aria-hidden="true" width={MAP.width} height={MAP.height} ref={scene} />
        {MAP.slots.map((slot, index) => {
          const obstacle = occupied.get(slot.id)
          const movable = obstacle && !obstacle.fixed && !obstacle.relocated && obstacle.type !== 'launchPad'
          const available = playing && !busy && (!obstacle || movable)
          const label = !obstacle ? `Place in bay ${index + 1}` : obstacle.type === 'launchPad' ? 'Launch pad'
            : obstacle.fixed ? 'Opening Spike Trap' : `${OBSTACLES[obstacle.type].label} in bay ${index + 1}`
          return <button type="button" key={slot.id} data-slot={slot.id}
            className={`construction-slot ${obstacle ? 'occupied' : ''} ${movable ? 'movable' : ''} ${obstacle?.fixed || obstacle?.type === 'launchPad' ? 'signature-bay' : ''} ${drag && !describeSlot(slot, trap, drag.source) ? 'drop-available' : ''}`}
            style={styleBox(slot)} aria-label={label}
            {...(movable && available ? bind(obstacle.type, obstacle) : {})}
            aria-disabled={!available} onFocus={() => setFocused(slot.id)} onBlur={() => setFocused(null)}
            onClick={event => { if (!suppressClick(event) && available && !obstacle) place(slot.id) }}>
            {!obstacle ? String(index + 1).padStart(2, '0') : null}
          </button>
        })}
        {preview && <div aria-hidden="true" className={`construction-preview ${message ? 'invalid' : 'valid'}`}
          data-preview-slot={target.slot?.id} style={styleBox(preview)}>
          {(target.slot || drag) && <img src={obstacleSprites[trap]} alt="" draggable="false" />}
        </div>}
      </div>
    </div>
    <div className="map-help" data-valid={Boolean(preview && !message)}>
      <span>{preview ? message || `Bay ${target.slot.id.slice(4)} · ${drag?.source ? 'Release to relocate' : drag ? 'Release to place' : 'Click to place'}`
        : drag ? 'Drop over the course or press Escape to cancel.'
          : dashBreak || (hoverObstacle && !hoverObstacle.fixed && !hoverObstacle.relocated && hoverObstacle.type !== 'launchPad'
            ? 'Drag this trap to relocate it once.' : 'Drag a trap to build, or drag a placed trap to relocate it.')}</span>
      <span><i className="runner-dot" /> Runner’s no-build buffer</span>
    </div>
    <Overview round={round} occupied={occupied} position={position} navigate={jump} />
  </section>
}
