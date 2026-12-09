export const CLIENT_EVENT = Object.freeze({
  CREATE_ROOM: 'room:create',
  JOIN_ROOM: 'room:join',
  LEAVE_ROOM: 'room:leave',
  SELECT_ROLE: 'lobby:role',
  SET_READY: 'lobby:ready',
  REMATCH: 'match:rematch',
  RUNNER_INPUT: 'runner:input',
  PLACE_OBSTACLE: 'architect:place',
  REMOVE_OBSTACLE: 'architect:remove',
  RELOCATE_OBSTACLE: 'architect:relocate',
})

export const SERVER_EVENT = Object.freeze({
  STATE: 'game:state',
  ROOM_CLOSED: 'room:closed',
})

export const ERROR_CODE = Object.freeze({
  ALREADY_IN_ROOM: 'ALREADY_IN_ROOM',
  INVALID_NAME: 'INVALID_NAME',
  INVALID_CODE: 'INVALID_CODE',
  NOT_FOUND: 'NOT_FOUND',
  ROOM_FULL: 'ROOM_FULL',
  NOT_IN_ROOM: 'NOT_IN_ROOM',
  WRONG_ROLE: 'WRONG_ROLE',
  WRONG_PHASE: 'WRONG_PHASE',
  INVALID_ROLE: 'INVALID_ROLE',
  ROLE_TAKEN: 'ROLE_TAKEN',
  ROLE_REQUIRED: 'ROLE_REQUIRED',
  INVALID_READY: 'INVALID_READY',
  INVALID_INPUT: 'INVALID_INPUT',
  INVALID_PLACEMENT: 'INVALID_PLACEMENT',
  INVALID_REMOVAL: 'INVALID_REMOVAL',
  INVALID_RELOCATION: 'INVALID_RELOCATION',
})
