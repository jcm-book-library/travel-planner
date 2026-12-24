import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'

const tabs: { to: string; label: string; icon: ReactNode }[] = [
  {
    to: '/globe',
    label: 'Globe',
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </>
    ),
  },
  {
    to: '/notes',
    label: 'Notes',
    icon: (
      <>
        <path d="M6 3h9l4 4v14H6z" />
        <path d="M9 12h7M9 16h7" />
      </>
    ),
  },
  {
    to: '/trips',
    label: 'Trips',
    icon: (
      <>
        <rect x="4" y="8" width="16" height="12" rx="2" />
        <path d="M9 8V5h6v3" />
      </>
    ),
  },
  {
    to: '/insights',
    label: 'Insights',
    icon: <path d="M5 20V11M12 20V4M19 20v-6" />,
  },
]

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {t.icon}
          </svg>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
