'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/admin/liberacao', label: 'Exames laboratoriais' },
  { href: '/admin/liberacao/patologia', label: 'Patologia e citologia' },
]

export default function LiberacaoTabs() {
  const pathname = usePathname()

  return (
    <div className="flex flex-wrap gap-2">
      {TABS.map((tab) => {
        const active = pathname === tab.href
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              active
                ? 'bg-green-600 text-white shadow-sm'
                : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </div>
  )
}
