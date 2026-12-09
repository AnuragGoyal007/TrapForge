import { ROLE } from '../../../shared/constants.js'

const paths = {
  logo: 'M2 5 12 1l10 4v14l-10 4-10-4Zm0 0 10 4 10-4M12 9v14M7 7l10-4',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  left: 'M20 12H5m6 6-6-6 6-6',
  bolt: 'm13 2-9 12h7l-1 8 10-12h-7z',
  architect: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  runner: 'm16 4 2 1-1 2-2-1zM4 11h5l4-3 3 4h4M5 20l5-1 3-5m-2-3 4 4 1 5',
  copy: 'M8 8h12v12H8zM16 4H4v12',
  door: 'M13 4H4v16h9m2-4 4-4-4-4m-7 4h11',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  heart: 'M12 21 4 13a5 5 0 0 1 8-6 5 5 0 0 1 8 6z',
  flag: 'M5 22V3c5-4 9 4 15 0v11c-6 4-10-4-15 0',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3v6m-3-3h6',
  pulse: 'M2 12h5l3-6 4 12 3-6h5',
  spikes: 'm2 19 4-11 4 11 4-14 4 14 3-8 1 8z',
  movingPlatform: 'M3 12h18v4H3zM12 3v6m-3-3 3-3 3 3',
  laser: 'M9 3h6M9 21h6M12 3v18M5 10l3 2-3 2m14-4-3 2 3 2',
  fallingBlock: 'M6 4h12v9H6zm6 11v6m-3-3 3 3 3-3',
  slowZone: 'M3 5h18v14H3zm5 4v6m4-6v6m4-6v6',
  saw: 'm12 2 2 4 5-1-1 5 4 2-4 2 1 5-5-1-2 4-2-4-5 1 1-5-4-2 4-2-1-5 5 1zM12 10v4',
  fakePlatform: 'M3 9h18v5H3zm4 8 1 3m4-3 1 4m5-4 1 2',
  gravityZone: 'M3 4h18v16H3zm6 4v8m-2-2 2 2 2-2m4 2V8m-2 2 2-2 2 2',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7',
}

export function Icon({ name, size = 20, ...props }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d={paths[name]} />
  </svg>
}

export function Logo() {
  return <span className="arcade-logo"><Icon name="logo" size={24} />
    <span>BUILD <i>OR</i> BREAK</span>
  </span>
}

export function RoleTag({ role }) {
  if (!role) return <span className="role-tag">Unassigned</span>
  return <span className={`role-tag ${role}`}><Icon name={role} size={14} />
    {role === ROLE.ARCHITECT ? 'Architect' : 'Runner'}
  </span>
}

export function ServerStatus({ connection }) {
  const labels = { online: 'Server online', connecting: 'Connecting', offline: 'Server unavailable' }
  return <span className={`server-status ${connection}`} role="status"><i />{labels[connection]}</span>
}

export function Meter({ label, value, max = 100, color = 'purple' }) {
  return <div className={`arcade-meter ${color}`} role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
    <span style={{ width: `${value / max * 100}%` }} />
  </div>
}

export function clockText(ms) {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function Notice({ message, tone = 'error' }) {
  if (!message) return null
  return <p className={`arcade-notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{message}</p>
}
