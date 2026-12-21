// SVG timing is local to the diagram, independent of carousel navigation.
const period = 6
type RouteProps = {
  d: string
  delay?: number
  duration?: number
  selected?: boolean
  variant?: 'permissions' | 'grid'
}

export default function DemoRoute({ d, delay = 0, duration = 1.6, selected, variant }: RouteProps) {
  const grid = variant === 'grid'
  const permissions = variant === 'permissions'
  const permissionColor = selected ? 'var(--text)' : 'currentColor'
  const end = duration / period
  const fade = 0.16 / period
  const timing = { begin: delay + 's', dur: period + 's', repeatCount: 'indefinite' }
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={grid ? 'var(--border)' : permissions ? permissionColor : 'currentColor'}
        strokeDasharray="2 4"
        strokeLinecap={grid ? 'butt' : 'round'}
        opacity={permissions && !selected ? 0.45 : 1}
      />
      <circle className="demo-pulse" r={grid ? 1.9 : 2.5} fill={permissions ? permissionColor : 'var(--primary)'} stroke="none" opacity="0">
        <animateMotion
          {...timing}
          path={d}
          calcMode="linear"
          keyPoints="0;1;1"
          keyTimes={`0;${end};1`}
        />
        <animate
          {...timing}
          attributeName="opacity"
          values={grid || selected === false ? '0;0.35;0.35;0;0' : '0;1;1;0;0'}
          keyTimes={`0;${fade};${end - fade};${end};1`}
        />
      </circle>
    </g>
  )
}
