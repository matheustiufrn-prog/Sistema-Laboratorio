'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import LiberacaoTabs from '@/components/LiberacaoTabs'
import PathologyFields from '@/components/PathologyFields'
import {
  REPORT_GROUPS,
  REQUEST_GROUPS,
  URGENCY_LABEL,
  filledGroups,
  kindInfo,
  sampleSummary,
  type FieldValues,
  type PathologyKind,
} from '@/lib/pathologyConfig'

interface ProfessionalOpt {
  id: string
  name: string
  specialty: string
  registration?: string | null
  active: boolean
}

interface PatientOpt {
  id: string
  fullName: string
  user?: { email: string } | null
}

interface RequestRow {
  id: string
  protocol: string
  kind: string
  status: string
  urgency: string
  createdAt: string
  collectedAt?: string | null
  receivedAt?: string | null
  requesterName: string
  requestText?: string | null
  clinicalInfo?: string | null
  hypothesis?: string | null
  details: Record<string, unknown>
  patient: { id: string; fullName: string }
  report?: { id: string; releasedAt: string; pathologistName: string; labResultId?: string | null } | null
}

const inputClass =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-black outline-none transition focus:border-green-600 focus:ring-4 focus:ring-green-100'
const labelClass = 'mb-1 block text-xs font-semibold text-neutral-600'
const cardClass = 'space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })
const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short' })

export default function LiberacaoPatologiaPage() {
  const [pending, setPending] = useState<RequestRow[]>([])
  const [released, setReleased] = useState<RequestRow[]>([])
  const [professionals, setProfessionals] = useState<ProfessionalOpt[]>([])
  const [patients, setPatients] = useState<PatientOpt[]>([])
  const [isAdmin, setIsAdmin] = useState(false)

  const [selectedId, setSelectedId] = useState('')
  const [pathologistId, setPathologistId] = useState('')
  const [macroscopy, setMacroscopy] = useState('')
  const [microscopy, setMicroscopy] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [notes, setNotes] = useState('')
  const [fields, setFields] = useState<FieldValues>({})
  const [publish, setPublish] = useState(false)

  const [releasing, setReleasing] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [last, setLast] = useState<{ requestId: string; protocol: string } | null>(null)

  const formRef = useRef<HTMLDivElement>(null)

  const loadLists = async () => {
    const [p, r] = await Promise.all([
      fetch('/api/pathology?status=SOLICITADO,RECEBIDO'),
      fetch('/api/pathology?status=LIBERADO'),
    ])
    if (p.ok) setPending(await p.json())
    if (r.ok) setReleased(await r.json())
  }

  useEffect(() => {
    setIsAdmin(localStorage.getItem('user_role') === 'ADMIN')

    fetch('/api/professionals')
      .then((res) => (res.ok ? res.json() : []))
      .then((list: ProfessionalOpt[]) => setProfessionals(list.filter((x) => x.active)))
      .catch(() => setProfessionals([]))

    fetch('/api/patients')
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => setPatients(list))
      .catch(() => setPatients([]))

    const fromUrl = new URLSearchParams(window.location.search).get('id')
    if (fromUrl) setSelectedId(fromUrl)

    loadLists()
  }, [])

  const selected = useMemo(() => pending.find((r) => r.id === selectedId) ?? null, [pending, selectedId])
  const info = selected ? kindInfo(selected.kind) : undefined
  const kind = selected?.kind as PathologyKind | undefined

  // Ao escolher outra solicitação, limpa o formulário e sugere publicar no portal se o paciente tiver acesso.
  useEffect(() => {
    setMacroscopy('')
    setMicroscopy('')
    setDiagnosis('')
    setNotes('')
    setFields({})
    const patient = patients.find((p) => p.id === selected?.patient.id)
    setPublish(Boolean(patient?.user))
  }, [selectedId, selected?.patient.id, patients])

  const choose = (id: string) => {
    setSelectedId(id)
    setError('')
    setMessage('')
    setLast(null)
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const setField = (key: string, value: string | string[]) => setFields((f) => ({ ...f, [key]: value }))

  const patientHasPortal = Boolean(patients.find((p) => p.id === selected?.patient.id)?.user)

  const handleRelease = async () => {
    if (!selected || !info) return
    setError('')
    setMessage('')
    setLast(null)

    if (!pathologistId) {
      setError('Selecione o profissional que assina o laudo.')
      return
    }
    if (info.id === 'PREVENTIVO') {
      if (!fields.adequacy) {
        setError('Informe a adequabilidade da amostra.')
        return
      }
    } else if (info.diagnosisRequired && !diagnosis.trim()) {
      setError('Escreva o diagnóstico do laudo.')
      return
    }

    if (!window.confirm(`Liberar o laudo ${selected.protocol} de ${selected.patient.fullName}?\n\nDepois de liberado, o laudo não pode ser editado.`)) return

    setReleasing(true)
    try {
      const res = await fetch(`/api/pathology/${selected.id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pathologistId, macroscopy, microscopy, diagnosis, notes, fields, publish }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        setLast({ requestId: selected.id, protocol: selected.protocol })
        setMessage(
          publish
            ? `Laudo ${selected.protocol} liberado e disponível no portal do paciente.`
            : `Laudo ${selected.protocol} liberado.`
        )
        setSelectedId('')
        loadLists()
      } else {
        setError([data.error || 'Erro ao liberar o laudo.', data.detail].filter(Boolean).join(' - '))
      }
    } catch {
      setError('Erro de conexão ao liberar o laudo.')
    } finally {
      setReleasing(false)
    }
  }

  const handleDelete = async (row: RequestRow) => {
    if (!window.confirm(`Excluir o laudo ${row.protocol}? Ele também sai do portal do paciente e a solicitação volta para "Amostra recebida".`)) return
    const res = await fetch(`/api/pathology/${row.id}/report`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (res.ok) {
      setMessage('Laudo excluído.')
      loadLists()
    } else {
      setError(data.error || 'Erro ao excluir o laudo.')
    }
  }

  const requestSummary = selected && kind ? filledGroups(REQUEST_GROUPS[kind], selected.details) : []

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8 font-sans">
      <div className="rounded-2xl border-l-8 border-green-500 bg-green-800 p-6 text-white shadow-md">
        <h1 className="text-2xl font-bold">Liberação de Exames</h1>
        <p className="mt-1 text-sm text-green-100">
          Laudos de anatomopatologia, oncologia, preventivos (citopatologia) e análises uterinas.
        </p>
      </div>

      <LiberacaoTabs />

      {message && (
        <div className="space-y-2 rounded-xl bg-green-100 p-4 text-sm font-bold text-green-800">
          <p>{message}</p>
          {last && (
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/pathology/${last.requestId}/pdf?type=report&inline=1`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-green-600 px-4 py-2 text-xs font-bold text-white hover:bg-green-700"
              >
                Abrir PDF
              </a>
              <a
                href={`/api/pathology/${last.requestId}/pdf?type=report`}
                className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-green-800 hover:bg-green-50"
              >
                Baixar PDF
              </a>
            </div>
          )}
        </div>
      )}
      {error && <p className="rounded-xl bg-red-100 p-3 text-sm font-bold text-red-700">{error}</p>}

      <div className={cardClass}>
        <h2 className="text-lg font-bold text-neutral-800">Aguardando laudo</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Nenhuma solicitação aguardando. Registre em Solicitações de Patologia.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-neutral-100 text-neutral-600">
                  <th className="p-3">Protocolo</th>
                  <th className="p-3">Paciente</th>
                  <th className="p-3">Exame e amostra</th>
                  <th className="p-3">Solicitante</th>
                  <th className="p-3">Situação</th>
                  <th className="p-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((r) => (
                  <tr key={r.id} className={`border-b align-top ${r.id === selectedId ? 'bg-green-50' : 'hover:bg-neutral-50'}`}>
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
                      <div className="font-semibold">{kindInfo(r.kind)?.short ?? r.kind}</div>
                      <div className="text-xs text-neutral-500">{sampleSummary(r.kind, r.details)}</div>
                    </td>
                    <td className="p-3 text-xs text-neutral-600">{r.requesterName}</td>
                    <td className="p-3 text-xs text-neutral-600">
                      {r.status === 'RECEBIDO' && r.receivedAt ? `Recebida em ${fmtDate(r.receivedAt)}` : 'Amostra ainda não recebida'}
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
                        <button
                          type="button"
                          onClick={() => choose(r.id)}
                          className="rounded bg-green-600 px-3 py-1 text-xs font-bold text-white hover:bg-green-700"
                        >
                          Preencher laudo
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && info && kind && (
        <div ref={formRef} className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-neutral-800">
                {info.reportTitle} <span className="text-neutral-500">({selected.protocol})</span>
              </h2>
              <p className="text-sm text-neutral-600">
                {selected.patient.fullName} · solicitante {selected.requesterName} · {URGENCY_LABEL[selected.urgency] ?? selected.urgency}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/pathology/${selected.id}/pdf?type=request&inline=1`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-green-600 bg-white px-3 py-1.5 text-xs font-bold text-green-700 hover:bg-green-50"
              >
                PDF da solicitação
              </a>
              <button
              type="button"
              onClick={() => setSelectedId('')}
              className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              Fechar
            </button>
            </div>
          </div>

          <div className="space-y-2 rounded-lg bg-green-50 p-4 text-sm text-neutral-800">
            <p className="text-xs font-bold uppercase tracking-wide text-green-900">Dados da solicitação</p>
            {selected.requestText && (
              <p>
                <span className="font-semibold">Solicitação do médico: </span>
                {selected.requestText}
              </p>
            )}
            {selected.clinicalInfo && (
              <p>
                <span className="font-semibold">Informações clínicas: </span>
                {selected.clinicalInfo}
              </p>
            )}
            {selected.hypothesis && (
              <p>
                <span className="font-semibold">Hipótese diagnóstica: </span>
                {selected.hypothesis}
              </p>
            )}
            {requestSummary.map((g) => (
              <div key={g.title}>
                <p className="mt-2 text-xs font-bold text-green-900">{g.title}</p>
                <ul className="grid grid-cols-1 gap-x-6 text-xs md:grid-cols-2">
                  {g.rows.map((row) => (
                    <li key={row.field.key}>
                      <span className="font-semibold">{row.field.label}: </span>
                      {row.text}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className={labelClass}>Profissional que assina o laudo *</label>
              <select value={pathologistId} onChange={(e) => setPathologistId(e.target.value)} className={inputClass}>
                <option value="">-- Escolha o profissional --</option>
                {professionals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} - {p.specialty}
                    {p.registration ? ` - ${p.registration}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {info.macroscopy && (
              <div className="md:col-span-2">
                <label className={labelClass}>Descrição macroscópica</label>
                <textarea rows={4} value={macroscopy} onChange={(e) => setMacroscopy(e.target.value)} className={inputClass} />
              </div>
            )}
            {info.microscopy && (
              <div className="md:col-span-2">
                <label className={labelClass}>Descrição microscópica</label>
                <textarea rows={5} value={microscopy} onChange={(e) => setMicroscopy(e.target.value)} className={inputClass} />
              </div>
            )}
          </div>

          <PathologyFields groups={REPORT_GROUPS[kind]} values={fields} onChange={setField} />

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className={labelClass}>
                {info.diagnosisLabel}
                {info.diagnosisRequired ? ' *' : ' (opcional)'}
              </label>
              <textarea rows={3} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>{info.notesLabel}</label>
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-neutral-700">
            <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
            Disponibilizar o laudo no portal do paciente
            {!patientHasPortal && <span className="font-normal text-neutral-500">(este paciente ainda não tem acesso ao portal)</span>}
          </label>

          <div className="flex justify-end border-t pt-4">
            <button
              type="button"
              onClick={handleRelease}
              disabled={releasing}
              className="rounded-xl bg-green-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {releasing ? 'Gerando PDF...' : 'Liberar laudo em PDF'}
            </button>
          </div>
        </div>
      )}

      <div className={cardClass}>
        <h2 className="text-lg font-bold text-neutral-800">Laudos liberados</h2>
        {released.length === 0 ? (
          <p className="text-sm text-neutral-500">Nenhum laudo de patologia liberado ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-neutral-100 text-neutral-600">
                  <th className="p-3">Liberado em</th>
                  <th className="p-3">Protocolo</th>
                  <th className="p-3">Paciente</th>
                  <th className="p-3">Exame</th>
                  <th className="p-3">Responsável</th>
                  <th className="p-3">Portal</th>
                  <th className="p-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {released.map((r) => (
                  <tr key={r.id} className="border-b hover:bg-neutral-50">
                    <td className="p-3 text-neutral-600">{r.report ? fmtDateTime(r.report.releasedAt) : '-'}</td>
                    <td className="p-3 font-semibold text-black">{r.protocol}</td>
                    <td className="p-3 text-black">{r.patient.fullName}</td>
                    <td className="p-3 text-neutral-700">{kindInfo(r.kind)?.short ?? r.kind}</td>
                    <td className="p-3 text-xs text-neutral-600">{r.report?.pathologistName}</td>
                    <td className="p-3 text-xs">
                      {r.report?.labResultId ? (
                        <span className="rounded border border-green-200 bg-green-50 px-2 py-1 font-bold text-green-700">Disponível</span>
                      ) : (
                        <span className="text-neutral-400">Não</span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <a
                          href={`/api/pathology/${r.id}/pdf?type=report&inline=1`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-800 hover:bg-neutral-200"
                        >
                          Ver
                        </a>
                        <a
                          href={`/api/pathology/${r.id}/pdf?type=report`}
                          className="rounded bg-green-600 px-3 py-1 text-xs font-bold text-white hover:bg-green-700"
                        >
                          Baixar
                        </a>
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
