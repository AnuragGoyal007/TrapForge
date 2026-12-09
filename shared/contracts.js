import { ROLE, ROOM_CODE_ALPHABET } from './constants.js'

/** @typedef {'architect'|'runner'} Role */
/** @typedef {keyof typeof import('./constants.js').OBSTACLES} ObstacleType */
/** @typedef {keyof typeof import('./events.js').ERROR_CODE} ErrorCode */
/** @typedef {{left:boolean, right:boolean, jump:boolean, dash:boolean}} RunnerInput */
/** @typedef {{id:string, name:string, role:Role|null, ready:boolean, rematch:boolean}} PlayerState */
/** @typedef {{playerId:string, code:string, state:RoomSnapshot}} RoomEntry */
/**
 * @template [Payload=object]
 * @typedef {({ok:true} & Payload) | {ok:false, error:{code:ErrorCode, message:string}}} Acknowledgement
 */
/**
 * @typedef {{
 *   'room:create': {name:string},
 *   'room:join': {name:string, code:string},
 *   'room:leave': Record<string, never>,
 *   'lobby:role': {role:Role},
 *   'lobby:ready': {ready:boolean},
 *   'match:rematch': Record<string, never>,
 *   'runner:input': RunnerInput,
 *   'architect:place': {type:ObstacleType, slotId:string},
 *   'architect:remove': {id:string},
 *   'architect:relocate': {id:string, slotId:string}
 * }} ClientPayloads
 */
/**
 * @typedef {{
 *   'room:create': Acknowledgement<RoomEntry>,
 *   'room:join': Acknowledgement<RoomEntry>,
 *   'room:leave': Acknowledgement,
 *   'lobby:role': Acknowledgement,
 *   'lobby:ready': Acknowledgement,
 *   'match:rematch': Acknowledgement,
 *   'runner:input': Acknowledgement,
 *   'architect:place': Acknowledgement<{id:string}>,
 *   'architect:remove': Acknowledgement<{refund:number}>,
 *   'architect:relocate': Acknowledgement<{id:string, slotId:string}>
 * }} ClientAcknowledgements
 */
/**
 * @typedef {{
 *   'game:state': RoomSnapshot,
 *   'room:closed': {reason:'idle', message:string}
 * }} ServerPayloads
 */
/** @typedef {{x:number,y:number,w:number,h:number}} Rect */
/**
 * @typedef {Object} Obstacle
 * @property {string} id
 * @property {string} slotId
 * @property {ObstacleType|'launchPad'} type
 * @property {number} placedAtMs
 * @property {number} activatesAtMs
 * @property {number} removableAtMs
 * @property {boolean} active
 * @property {boolean} broken
 * @property {boolean} fixed
 * @property {boolean} relocated
 * @property {Rect} bounds
 * @property {boolean} solid
 * @property {boolean} hazard
 * @property {string|null} effect
 */
/**
 * @typedef {Object} RoundResult
 * @property {number} roundNumber
 * @property {string} runnerId
 * @property {string} architectId
 * @property {string} runnerName
 * @property {string} winnerId
 * @property {'finish'|'time'|'lives'} reason
 * @property {boolean} finished
 * @property {number} elapsedMs
 * @property {number} maxProgressPx
 * @property {number} remainingLives
 * @property {number} coins
 * @property {number} obstaclesPlaced
 * @property {number} trapHits
 */
/**
 * @typedef {Object} RoundSnapshot
 * @property {number} number
 * @property {number} tick
 * @property {string} runnerId
 * @property {string} architectId
 * @property {number} countdownMs
 * @property {number} elapsedMs
 * @property {number} remainingMs
 * @property {number} energy
 * @property {{stage:'converted'|'launched', slotId:string, bounds:Rect, atMs:number}|null} dashBreak
 * @property {Rect & {vx:number, vy:number, facing:number, grounded:boolean, lives:number,
 *   coins:number, maxProgressPx:number, checkpoint:number, progress:number,
 *   invulnerableMs:number, dashCooldownMs:number, damageNumber:number,
 *   jumpNumber:number, dashNumber:number, dashBreakAvailable:boolean}} runner
 * @property {Obstacle[]} obstacles
 * @property {string[]} collectedCoinIds
 */
/**
 * @typedef {Object} RoomSnapshot
 * @property {string} code
 * @property {'lobby'|'countdown'|'playing'|'intermission'|'results'} phase
 * @property {PlayerState[]} players
 * @property {RoundSnapshot|null} round
 * @property {RoundResult[]} roundResults
 * @property {string|null} winnerId
 * @property {{id:number, kind:string, message:string}[]} activity
 */

export const EMPTY_INPUT = Object.freeze({ left: false, right: false, jump: false, dash: false })
const codePattern = new RegExp(`^[${ROOM_CODE_ALPHABET}]{6}$`)

export function normalizeName(value) {
  if (typeof value !== 'string') return null
  const name = value.trim().replace(/\s+/gu, ' ')
  const length = [...name].length
  return length >= 1 && length <= 20 && !/[\p{Cc}\p{Cf}]/u.test(name) ? name : null
}

export function normalizeRoomCode(value) {
  if (typeof value !== 'string') return null
  const code = value.trim().toUpperCase()
  return codePattern.test(code) ? code : null
}

export function isRole(value) {
  return value === ROLE.ARCHITECT || value === ROLE.RUNNER
}

export function parseRunnerInput(value) {
  if (!value || typeof value !== 'object') return null
  const { left, right, jump, dash } = value
  if ([left, right, jump, dash].some(flag => typeof flag !== 'boolean')) return null
  return { left, right, jump, dash }
}
