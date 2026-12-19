'use client'

import { useEffect, useState } from 'react'
import PathologyFields from '@/components/PathologyFields'
import {
  KINDS,
  REQUEST_GROUPS,
  STATUS_LABEL,
  URGENCY_LABEL,
  kindInfo,
  sampleSummary,
  type FieldValues,
  type PathologyKind,
  type PathologyStatus,
} from '@/lib/pathologyConfig'

interface PatientOpt {
  id: string
  fullName: string
  cpf?: string | null
}

interface ProfessionalOpt {
  id: string
  name: string
  specialty: string
  registration?: string | null
  active: boolean
}

interface RequestRow {
  id: string
  protocol: string
  kind: string
  status: PathologyStatus
  urgency: string
  createdAt: string
  collectedAt?: string | null
  requesterName: string
  details: Record<string, unknown>
  patient: { id: string; fullName: string }
  report?: { id: string; releasedAt: string } | null
}

const inputClass =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-black outline-none transition focus:border-green-600 focus:ring-4 focus:ring-green-100'
const labelClass = 'mb-1 block text-xs font-semibold text-neutral-600'
const cardClass = 'space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm'

const STATUS_STYLE: Record<PathologyStatus, string> = {
  SOLICITADO: 'border-amber-300 bg-amber-50 text-amber-700',
  RECEBIDO: 'border-blue-300 bg-blue-50 text-blue-700',
  LIBERADO: 'border-green-200 bg-green-50 text-green-700',
  CANCELADO: 'border-neutral-300 bg-neutral-100 text-neutral-500',
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })

export default function PatologiaPage() {
  const [patients, setPatients] = useState<PatientOpt[]>([])
  const [professionals, setProfessionals] = useState<ProfessionalOpt[]>([])
  const [rows, setRows] = useState<RequestRow[]>([])
  const [isAdmin, setIsAdmin] = useState(false)

  const [kind, setKind] = useState<PathologyKind>('ANATOMOPATOLOGICO')
  const [patientId, setPatientId] = useState('')
  const [requesterId, setRequesterId] = useState('')
  const [urgency, setUrgency] = useState('ROTINA')
  const [collectedAt, setCollectedAt] = useState('')
  const [requestText, setRequestText] = useState('')
  const [clinicalInfo, setClinicalInfo] = useState('')
  const [hypothesis, setHypothesis] = useState('')
  const [details, setDetails] = useState<FieldValues>({})

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [lastCreated, setLastCreated] = useState<{ id: string; protocol: string } | null>(null)

  const [filterKind, setFilterKind] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  const info = kindInfo(kind)

  const loadRows = async (k = filterKind, s = filterStatus) => {
    const qs = new URLSearchParams()
    if (k) qs.set('kind', k)
    if (s) qs.set('status', s)
    const res = await fetch(`/api/pathology${qs.toString() ? `?${qs}` : ''}`)
    if (res.ok) setRows(await res.json())
  }

  useEffect(() => {
    setIsAdmin(localStorage.getItem('user_role') === 'ADMIN')
    setCollectedAt(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Fortaleza' }))

    fetch('/api/patients')
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => setPatients(list))
      .catch(() => setPatients([]))

    fetch('/api/professionals')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: ProfessionalOpt[]) => setProfessionals(list.filter((p) => p.active)))
      .catch(() => setProfessionals([]))

    loadRows('', '')
  }, [])

  const changeKind = (next: PathologyKind) => {
    setKind(next)
    setDetails({})
  }

  const setDetail = (key: string, value: string | string[]) => setDetails((d) => ({ ...d, [key]: value }))

  const resetForm = () => {
    setPatientId('')
    setUrgency('ROTINA')
    setRequestText('')
    setClinicalInfo('')
    setHypothesis('')
    setDetails({})
  }

  const handleSubmit = async () => {
    setError('')
    setMessage('')
    setLastCreated(null)

    if (!patientId) {
      setError('Selecione o paciente.')
      return
    }
    if (!requesterId) {
      setError('Selecione o médico solicitante.')
      return
    }
    if (kind !== 'PREVENTIVO' && !requestText.trim()) {
      setError('Descreva o que o médico quer que seja analisado.')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/pathology', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          patientId,
          requesterId,
          urgency,
          collectedAt,
          requestText,
          clinicalInfo,
          hypothesis,
          details,
        }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        setLastCreated({ id: data.request.id, protocol: data.request.protocol })
        setMessage(`Solicitação ${data.request.protocol} registrada.`)
        resetForm()
        loadRows()
      } else {
        setError(data.error || 'Erro ao registrar a solicitação.')
      }
    } catch {
      setError('Erro de conexão ao registrar a solicitação.')
    } finally {
      setSaving(false)
    }
  }

  const act = async (row: RequestRow, action: 'receive' | 'cancel' | 'reopen') => {
    if (action === 'cancel' && !window.confirm(`Cancelar a solicitação ${row.protocol}?`)) return
    setError('')
    setMessage('')
    const res = await fetch(`/api/pathology/${row.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok) {
      setMessage(
        action === 'receive'
          ? `Amostra ${row.protocol} marcada como recebida.`
          : action === 'cancel'
            ? `Solicitação ${row.protocol} cancelada.`
            : `Solicitação ${row.protocol} reaberta.`
      )
      loadRows()
    } else {
      setError(data.error || 'Erro ao atualizar a solicitação.')
    }
  }

  const handleDelete = async (row: RequestRow) => {
    if (!window.confirm(`Excluir a solicitação ${row.protocol}? Se houver laudo liberado, ele também será excluído.`)) return
    const res = await fetch(`/api/pathology/${row.id}`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (res.ok) {
      setMessage('Solicitação excluída.')
      loadRows()
    } else {
      setError(data.error || 'Erro ao excluir.')
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8 font-sans">
      <div className="rounded-2xl border-l-8 border-green-500 bg-green-800 p-6 text-white shadow-md">
        <h1 className="text-2xl font-bold">Solicitações de Patologia</h1>
        <p className="mt-1 text-sm text-green-100">
          Anatomopatológico, preventivo (citopatológico) e análises uterinas, com todos os detalhes da amostra.
        </p>
      </div>

      {message && (
        <div className="space-y-2 rounded-xl bg-green-100 p-4 text-sm font-bold text-green-800">
          <p>{message}</p>
          {lastCreated && (
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/pathology/${lastCreated.id}/pdf?type=request&inline=1`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-green-600 px-4 py-2 text-xs font-bold text-white hover:bg-green-700"
              >
                Abrir PDF da solicitação
              </a>
              <a
                href={`/api/pathology/${lastCreated.id}/pdf?type=request`}
                className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-green-800 hover:bg-green-50"
              >
                Baixar PDF da solicitação
              </a>
            </div>
          )}
        </div>
      )}
      {error && <p className="rounded-xl bg-red-100 p-3 text-sm font-bold text-red-700">{error}</p>}

      <div className={cardClass}>
        <h2 className="text-lg font-bold text-neutral-800">Nova solicitação</h2>

        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => changeKind(k.id)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                kind === k.id
                  ? 'bg-green-600 text-white shadow-sm'
                  : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
              }`}
            >
              {k.short}
            </button>
          ))}
        </div>
        <p className="text-xs text-neutral-500">{info?.name}</p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className={labelClass}>Paciente cadastrado *</label>
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className={inputClass}>
              <option value="">-- Escolha o paciente --</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                  {p.cpf ? ` (CPF: ${p.cpf})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Médico solicitante *</label>
            <select value={requesterId} onChange={(e) => setRequesterId(e.target.value)} className={inputClass}>
              <option value="">-- Escolha o médico --</option>
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} - {p.specialty}
                  {p.registration ? ` - ${p.registration}` : ''}
                </option>
              ))}
            </select>
            {professionals.length === 0 && (
              <p className="mt-1 text-xs text-red-600">
                Nenhum profissional ativo. Cadastre em Consultas Médicas, aba Profissionais.
              </p>
            )}
          </div>

          <div>
            <label className={labelClass}>Urgência</label>
            <select value={urgency} onChange={(e) => setUrgency(e.target.value)} className={inputClass}>
              {Object.entries(URGENCY_LABEL).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Data da coleta</label>
            <input type="date" value={collectedAt} onChange={(e) => setCollectedAt(e.target.value)} className={inputClass} />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>
              {info?.requestLabel}
              {kind !== 'PREVENTIVO' ? ' *' : ''}
            </label>
            <textarea
              rows={3}
              value={requestText}
              onChange={(e) => setRequestText(e.target.value)}
              placeholder={info?.requestPlaceholder}
              className={inputClass}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>Informações clínicas / histórico</label>
            <textarea rows={3} value={clinicalInfo} onChange={(e) => setClinicalInfo(e.target.value)} className={inputClass} />
          </div>

          <div className="md:col-span-2">
            <label className={labelClass}>Hipótese diagnóstica</label>
            <input type="text" value={hypothesis} onChange={(e) => setHypothesis(e.target.value)} className={inputClass} />
          </div>
        </div>

        <PathologyFields groups={REQUEST_GROUPS[kind]} values={details} onChange={setDetail} />

        <div className="flex justify-end border-t pt-4">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="rounded-xl bg-green-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Registrando...' : 'Registrar solicitação'}
          </button>
        </div>
      </div>

      <div className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-neutral-800">Solicitações registradas</h2>
          <div className="flex flex-wrap gap-2">
            <select
              value={filterKind}
              onChange={(e) => {
                setFilterKind(e.target.value)
                loadRows(e.target.value, filterStatus)
              }}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-black"
            >
              <option value="">Todos os tipos</option>
              {KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.short}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value)
                loadRows(filterKind, e.target.value)
              }}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-black"
            >
              <option value="">Todos os status</option>
              {Object.entries(STATUS_LABEL).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-neutral-500">Nenhuma solicitação encontrada.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-neutral-100 text-neutral-600">
                  <th className="p-3">Protocolo</th>
                  <th className="p-3">Paciente</th>
                  <th className="p-3">Exame e amostra</th>
                  <th className="p-3">Solicitante</th>
                  <th className="p-3">Data</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const kInfo = kindInfo(r.kind)
                  const open = r.status === 'SOLICITADO' || r.status === 'RECEBIDO'
                  return (
                    <tr key={r.id} className="border-b align-top hover:bg-neutral-50">
                      <td className="p-3 font-semibold text-black">
                        {r.protocol}
                        {r.urgency === 'URGENTE' && (
                          <span className="ml-2 rounded border border-red-300 bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                            URGENTE
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-black">{r.patient.fullName}</td>
                      <td className="p-3 text-neutral-700">
                        <div className="font-semibold">{kInfo?.short ?? r.kind}</div>
                        <div className="text-xs text-neutral-500">{sampleSummary(r.kind, r.details)}</div>
                      </td>
                      <td className="p-3 text-xs text-neutral-600">{r.requesterName}</td>
                      <td className="p-3 text-xs text-neutral-600">{fmtDate(r.createdAt)}</td>
                      <td className="p-3">
                        <span className={`rounded border px-2 py-1 text-[11px] font-bold ${STATUS_STYLE[r.status]}`}>
                          {STATUS_LABEL[r.status]}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <a
                            href={`/api/pathology/${r.id}/pdf?type=request&inline=1`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-800 hover:bg-neutral-200"
                          >
                            PDF da solicitação
                          </a>
                          {r.status === 'SOLICITADO' && (
                            <button
                              type="button"
                              onClick={() => act(r, 'receive')}
                              className="rounded bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700 hover:bg-blue-200"
                            >
                              Receber amostra
                            </button>
                          )}
                          {open && (
                            <a
                              href={`/admin/liberacao/patologia?id=${r.id}`}
                              className="rounded bg-green-600 px-3 py-1 text-xs font-bold text-white hover:bg-green-700"
                            >
                              Liberar laudo
                            </a>
                          )}
                          {r.status === 'LIBERADO' && (
                            <a
                              href={`/api/pathology/${r.id}/pdf?type=report&inline=1`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded bg-green-600 px-3 py-1 text-xs font-bold text-white hover:bg-green-700"
                            >
                              Ver laudo
                            </a>
                          )}
                          {open && (
                            <button
                              type="button"
                              onClick={() => act(r, 'cancel')}
                              className="rounded bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-700 hover:bg-neutral-200"
                            >
                              Cancelar
                            </button>
                          )}
                          {isAdmin && r.status === 'CANCELADO' && (
                            <button
                              type="button"
                              onClick={() => act(r, 'reopen')}
                              className="rounded bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-700 hover:bg-neutral-200"
                            >
                              Reabrir
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(r)}
                              className="rounded bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-700"
                            >
                              Excluir
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
