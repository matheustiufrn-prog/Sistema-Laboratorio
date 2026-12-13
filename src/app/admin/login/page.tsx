'use client'

import { useState } from 'react'
import Icon from '@/components/Icon'
import Signature from '@/components/Signature'
import { useUiMode } from '@/lib/useUiMode'

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="10.5" width="16" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
  )
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  )
}

const HIGHLIGHTS = [
  'Pacientes, ordens de serviço e orçamentos',
  'Laudos de exames, patologia e citologia em PDF',
  'Financeiro, relatórios e portal do paciente',
]

export default function LoginPage() {
  const { mode, toggle } = useUiMode()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok || !data.success || !data.user) {
        setError(
          data.error ||
            (res.status >= 500
              ? 'Erro no servidor. Tente novamente em instantes.'
              : 'E-mail ou senha inválidos.')
        )
        setLoading(false)
        return
      }

      localStorage.setItem('user_role', data.user.role)
      localStorage.setItem('user_email', data.user.email)

      window.location.assign(data.user.role === 'DOCTOR' ? '/admin/consultas' : '/admin/inicio')
    } catch {
      setError('Não foi possível conectar ao servidor. Verifique a conexão e tente de novo.')
      setLoading(false)
    }
  }

  return (
    <div className="nova nova-login min-h-screen lg:grid lg:grid-cols-2">
      <aside className="nova-login-hero relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 text-xl font-extrabold backdrop-blur">
            L
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-wide">LABORATE</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">Gestão médica e laboratorial</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6">
          <h2 className="max-w-md text-4xl font-extrabold leading-tight">Tudo o que o seu laboratório precisa, em um só lugar.</h2>
          <ul className="space-y-3">
            {HIGHLIGHTS.map((text, i) => (
              <li key={text} className="nova-rise flex items-center gap-3 text-white/90" style={{ ['--i' as string]: i + 2 } as React.CSSProperties}>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                  <Icon name="check-circle" className="h-4 w-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-white/70">
          Criado por <span className="font-bold text-white">Matheus Costa</span>
        </p>
      </aside>

      <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
        <button
          type="button"
          onClick={toggle}
          className="absolute right-4 top-4 flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 shadow-sm hover:bg-neutral-50 sm:right-6 sm:top-6"
          aria-label="Alternar entre modo claro e escuro"
        >
          <Icon name={mode === 'dark' ? 'sun' : 'moon'} className="h-4 w-4" />
          {mode === 'dark' ? 'Modo claro' : 'Modo escuro'}
        </button>

        <div className="nova-rise w-full max-w-md" style={{ ['--i' as string]: 0 } as React.CSSProperties}>
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="nova-logo flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-green-500 to-green-700 text-xl font-extrabold text-white shadow-md">
              L
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-wide text-neutral-900">LABORATE</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-green-700">Gestão médica e laboratorial</p>
            </div>
          </div>

          <div className="rounded-3xl border border-neutral-200 bg-white p-8 shadow-lg sm:p-10">
            <h1 className="text-2xl font-extrabold text-neutral-900">Bem-vindo de volta</h1>
            <p className="mt-1 text-sm text-neutral-500">Entre com a sua conta para continuar.</p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-neutral-600">
                  E-mail
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400">
                    <MailIcon />
                  </span>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="w-full rounded-xl border border-neutral-300 bg-white py-3 pl-10 pr-3 text-sm text-black outline-none placeholder:text-neutral-400 focus:border-green-600 focus:ring-4 focus:ring-green-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-neutral-600">
                  Senha
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400">
                    <LockIcon />
                  </span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-neutral-300 bg-white py-3 pl-10 pr-11 text-sm text-black outline-none placeholder:text-neutral-400 focus:border-green-600 focus:ring-4 focus:ring-green-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-neutral-400 hover:text-neutral-700"
                    aria-label={showPassword ? 'Ocultar a senha' : 'Mostrar a senha'}
                  >
                    <EyeIcon off={showPassword} />
                  </button>
                </div>
              </div>

              {error && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-3 text-sm font-bold tracking-wide text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Entrando...' : 'Entrar no sistema'}
                {!loading && <Icon name="arrow-right" className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-8 text-center text-xs text-neutral-500">Acesso restrito a colaboradores autorizados</p>
          </div>

          <Signature className="mt-6 lg:hidden" />
        </div>
      </main>
    </div>
  )
}
