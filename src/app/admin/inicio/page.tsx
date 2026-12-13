'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import Icon, { type IconName } from '@/components/Icon'
import Signature from '@/components/Signature'

type Tone = 'indigo' | 'violet' | 'sky' | 'teal' | 'rose' | 'amber' | 'emerald' | 'slate'

type Item = {
  href: string
  title: string
  desc: string
  icon: IconName
  tone: Tone
  roles: string[]
}

type Group = {
  title: string
  subtitle: string
  items: Item[]
}

// Para trocar um texto ou incluir um atalho, edite esta lista.
const GROUPS: Group[] = [
  {
    title: 'Atendimento',
    subtitle: 'Pacientes, ordens de serviço e consultas',
    items: [
      { href: '/admin/pacientes', title: 'Pacientes', desc: 'Cadastro, histórico e acesso ao portal', icon: 'users', tone: 'indigo', roles: ['ADMIN', 'USER'] },
      { href: '/admin/orders', title: 'Ordens de Serviço', desc: 'Registre atendimentos, exames e consultas', icon: 'clipboard', tone: 'violet', roles: ['ADMIN', 'USER'] },
      { href: '/admin/orcamentos', title: 'Orçamentos', desc: 'Gere e imprima orçamentos para os pacientes', icon: 'receipt', tone: 'sky', roles: ['ADMIN', 'USER'] },
      { href: '/admin/homecare', title: 'Home Care', desc: 'Coletas e atendimentos domiciliares', icon: 'home', tone: 'teal', roles: ['ADMIN'] },
      { href: '/admin/consultas', title: 'Consultas Médicas', desc: 'Prontuário e registros dos profissionais', icon: 'stethoscope', tone: 'rose', roles: ['ADMIN', 'DOCTOR'] },
    ],
  },
  {
    title: 'Laboratório',
    subtitle: 'Exames, resultados e laudos',
    items: [
      { href: '/admin/exames', title: 'Catálogo de Exames', desc: 'Exames, preços e prazos de entrega', icon: 'flask', tone: 'emerald', roles: ['ADMIN', 'USER'] },
      { href: '/admin/liberacao', title: 'Liberação de Exames', desc: 'Hemograma, bioquímica, coagulação, hormonal, sorologias e mais', icon: 'check-circle', tone: 'violet', roles: ['ADMIN', 'USER'] },
      { href: '/admin/resultados', title: 'Resultados', desc: 'Envie PDFs de resultados ao portal do paciente', icon: 'file', tone: 'sky', roles: ['ADMIN', 'USER'] },
      { href: '/admin/patologia', title: 'Solicitações de Patologia', desc: 'Anatomopatológico, preventivo e análise uterina', icon: 'microscope', tone: 'rose', roles: ['ADMIN', 'USER'] },
      { href: '/admin/liberacao/patologia', title: 'Laudos de Patologia', desc: 'Liberação dos laudos de patologia e citologia', icon: 'check-circle', tone: 'amber', roles: ['ADMIN', 'USER'] },
    ],
  },
  {
    title: 'Gestão',
    subtitle: 'Financeiro e administração',
    items: [
      { href: '/admin', title: 'Financeiro', desc: 'Receitas, despesas, rateio e indicadores', icon: 'chart', tone: 'indigo', roles: ['ADMIN'] },
      { href: '/admin/relatorios', title: 'Relatório Mensal', desc: 'Relatório do mês em PDF e Excel', icon: 'calendar', tone: 'amber', roles: ['ADMIN'] },
      { href: '/admin/usuarios', title: 'Utilizadores', desc: 'Contas de acesso e permissões', icon: 'shield', tone: 'slate', roles: ['ADMIN'] },
    ],
  },
]

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Administrador',
  DOCTOR: 'Médico(a)',
  USER: 'Operador',
}

export default function InicioPage() {
  const [role, setRole] = useState('USER')
  const [name, setName] = useState('')
  const [greeting, setGreeting] = useState('Olá')
  const [today, setToday] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    setRole(localStorage.getItem('user_role') || 'USER')

    const email = localStorage.getItem('user_email') || ''
    const raw = (email.split('@')[0] || '').split(/[._-]/)[0]
    setName(raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '')

    const now = new Date()
    const hour = Number(
      new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', hourCycle: 'h23', timeZone: 'America/Fortaleza' }).format(now)
    )
    setGreeting(hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite')
    setToday(
      new Intl.DateTimeFormat('pt-BR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'America/Fortaleza',
      }).format(now)
    )
  }, [])

  const q = norm(query.trim())

  const groups = useMemo(
    () =>
      GROUPS.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => item.roles.includes(role) && (!q || norm(`${item.title} ${item.desc}`).includes(q))
        ),
      })).filter((group) => group.items.length > 0),
    [role, q]
  )

  let counter = 0

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6 font-sans sm:p-8">
      <section className="nova-hero relative overflow-hidden rounded-3xl p-7 text-white sm:p-10">
        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl space-y-3">
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest backdrop-blur">
              {today || 'Hoje'}
            </span>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
              {greeting}
              {name ? `, ${name}` : ''}!
            </h1>
            <p className="text-base text-white/85">O que você quer fazer agora?</p>
          </div>

          <div className="w-full md:max-w-sm">
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/70">
                <Icon name="search" className="h-5 w-5" />
              </span>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar atividade (ex.: laudo, paciente, caixa)"
                className="nova-hero-search w-full rounded-2xl border border-white/25 bg-white/15 py-3.5 pl-12 pr-4 text-sm text-white outline-none backdrop-blur placeholder:text-white/60 focus:border-white/60 focus:bg-white/25"
              />
            </div>
            <p className="mt-2 text-right text-[11px] font-semibold uppercase tracking-widest text-white/70">
              {ROLE_LABEL[role] || 'Operador'}
            </p>
          </div>
        </div>
      </section>

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500">
          Nenhuma atividade encontrada para “{query}”.
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.title} className="space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-neutral-900">{group.title}</h2>
              <p className="text-sm text-neutral-500">{group.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((item) => {
                const index = counter++
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={{ ['--i' as string]: index } as React.CSSProperties}
                    className="home-card lift group relative flex items-start gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
                  >
                    <span className="home-ico flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" data-tone={item.tone}>
                      <Icon name={item.icon} className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-bold text-neutral-900">{item.title}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-neutral-500">{item.desc}</span>
                    </span>
                    <span className="home-arrow text-neutral-300 group-hover:text-green-600">
                      <Icon name="arrow-right" className="h-5 w-5" />
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        ))
      )}

      <Signature className="pb-2 pt-4" />
    </div>
  )
}
