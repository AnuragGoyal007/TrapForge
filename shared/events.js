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
})

export const SERVER_EVENT = Object.freeze({
  STATE: 'game:state',
  ROOM_CLOSED: 'room:closed',
})
