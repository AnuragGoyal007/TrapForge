import { ROLE, ROOM_CODE_ALPHABET } from './constants.js'

/** @typedef {{left:boolean, right:boolean, jump:boolean, dash:boolean}} RunnerInput */
/** @typedef {{x:number,y:number,w:number,h:number}} Rect */
/**
 * @typedef {Object} Obstacle
 * @property {string} id
 * @property {string} slotId
 * @property {string} type
 * @property {number} placedAtMs
 * @property {number} activatesAtMs
 * @property {number} removableAtMs
 * @property {boolean} active
 * @property {boolean} broken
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
 * @property {Rect & {vx:number, vy:number, facing:number, grounded:boolean, lives:number,
 *   coins:number, maxProgressPx:number, checkpoint:number, progress:number,
 *   invulnerableMs:number, dashCooldownMs:number, damageNumber:number,
 *   jumpNumber:number, dashNumber:number}} runner
 * @property {Obstacle[]} obstacles
 * @property {string[]} collectedCoinIds
 */
/**
 * @typedef {Object} RoomSnapshot
 * @property {string} code
 * @property {'lobby'|'countdown'|'playing'|'intermission'|'results'} phase
 * @property {{id:string, name:string, role:'architect'|'runner'|null, ready:boolean, rematch:boolean}[]} players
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
