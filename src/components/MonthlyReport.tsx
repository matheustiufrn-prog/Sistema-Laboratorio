'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

interface Sum {
  services: number
  consultations: number
  labOrders: number
  homeCareOrders: number
  examsRevenue: number
  consultationsRevenue: number
  homeCareExamsRevenue: number
  collectionFees: number
  travelFees: number
  homeCareRevenue: number
  manualRevenue: number
  revenueTotal: number
  operatingExpenses: number
  reimbursementsPending: number
  reimbursementsPaid: number
  reimbursementsTotal: number
  expensesTotal: number
  result: number
  averageTicket: number
}

interface Report {
  month: string
  label: string
  generatedAt: string
  summary: Sum
  previous: { key: string; label: string; revenueTotal: number; expensesTotal: number; result: number; services: number } | null
  orders: {
    id: string
    date: string
    patient: string
    cpf: string
    description: string
    examsTotal: number
    consultationFee: number
    total: number
  }[]
  homeCare: {
    id: string
    date: string
    patient: string
    place: string
    lab: string
    exams: string
    examsTotal: number
    collectionFee: number
    travelFee: number
    reimbursementsPending: number
    reimbursementsPaid: number
    total: number
  }[]
  expenses: { id: string; date: string; description: string; category: string; amount: number }[]
  manualRevenues: { id: string; description: string; amount: number }[]
  expensesByCategory: { category: string; amount: number }[]
  partners: { id: string; name: string; percentage: number; monthAmount: number; yearAmount: number }[]
  year: { year: number; rows: (Sum & { key: string; name: string })[]; totals: Sum }
}

const brl = (v: number) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })
const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' })
const pct = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

const num = (n: number) => Number(n || 0).toFixed(2).replace('.', ',')
const csvCell = (c: string | number) => `"${String(c).replace(/"/g, '""')}"`

function delta(current: number, previous: number | undefined, label: string | undefined) {
  if (previous === undefined || label === undefined || previous === 0) return ''
  const change = ((current - previous) / Math.abs(previous)) * 100
  const arrow = change >= 0 ? '▲' : '▼'
  return `${arrow} ${Math.abs(change).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs ${label}`
}

function buildCsv(r: Report) {
  const s = r.summary
  const rows: (string | number)[][] = []

  rows.push(['LABORATE - Relatório financeiro mensal'], [r.label], [])

  rows.push(['RESUMO'])
  rows.push(['Faturamento bruto', num(s.revenueTotal)])
  rows.push(['Despesas totais', num(s.expensesTotal)])
  rows.push(['Resultado líquido', num(s.result)])
  rows.push(['Atendimentos (OS)', s.services], [])

  rows.push(['RECEITA POR ORIGEM'])
  rows.push(['Exames (laboratório)', num(s.examsRevenue)])
  rows.push(['Consultas médicas', num(s.consultationsRevenue)])
  rows.push(['Home Care - exames', num(s.homeCareExamsRevenue)])
  rows.push(['Home Care - taxas de coleta', num(s.collectionFees)])
  rows.push(['Home Care - deslocamento', num(s.travelFees)])
  rows.push(['Receitas lançadas', num(s.manualRevenue)])
  rows.push(['Total', num(s.revenueTotal)], [])

  rows.push(['DESPESAS'])
  for (const c of r.expensesByCategory) rows.push([c.category, num(c.amount)])
  rows.push(['Reembolsos Home Care (pendentes)', num(s.reimbursementsPending)])
  rows.push(['Reembolsos Home Care (pagos)', num(s.reimbursementsPaid)])
  rows.push(['Total', num(s.expensesTotal)], [])

  rows.push(['RATEIO DO RESULTADO'])
  rows.push(['Sócio', 'Porcentagem', `Valor ${r.label}`, `Valor ${r.year.year}`])
  for (const p of r.partners) {
    rows.push([p.name, `${String(p.percentage).replace('.', ',')}%`, num(p.monthAmount), num(p.yearAmount)])
  }
  rows.push([])

  rows.push(['ORDENS DE SERVIÇO CONCLUÍDAS'])
  rows.push(['Data', 'Paciente', 'CPF', 'Itens', 'Exames', 'Consulta', 'Total'])
  for (const o of r.orders) {
    rows.push([fmtDate(o.date), o.patient, o.cpf, o.description, num(o.examsTotal), num(o.consultationFee), num(o.total)])
  }
  rows.push([])

  rows.push(['HOME CARE CONCLUÍDOS'])
  rows.push(['Data', 'Paciente', 'Local', 'Laboratório', 'Exames', 'Valor exames', 'Coleta', 'Deslocamento', 'Reembolsos', 'Total'])
  for (const h of r.homeCare) {
    rows.push([
      fmtDate(h.date), h.patient, h.place, h.lab, h.exams,
      num(h.examsTotal), num(h.collectionFee), num(h.travelFee),
      num(h.reimbursementsPending + h.reimbursementsPaid), num(h.total),
    ])
  }
  rows.push([])

  rows.push(['RECEITAS LANÇADAS'])
  rows.push(['Descrição', 'Valor'])
  for (const m of r.manualRevenues) rows.push([m.description, num(m.amount)])
  rows.push([])

  rows.push(['DESPESAS LANÇADAS'])
  rows.push(['Data', 'Descrição', 'Categoria', 'Valor'])
  for (const e of r.expenses) rows.push([fmtDate(e.date), e.description, e.category, num(e.amount)])
  rows.push([])

  rows.push([`RESUMO MÊS A MÊS - ${r.year.year}`])
  rows.push(['Mês', 'OS', 'Exames', 'Consultas', 'Home Care', 'Lançadas', 'Receita', 'Despesas', 'Resultado'])
  for (const m of r.year.rows) {
    rows.push([
      m.name, m.services, num(m.examsRevenue), num(m.consultationsRevenue), num(m.homeCareRevenue),
      num(m.manualRevenue), num(m.revenueTotal), num(m.expensesTotal), num(m.result),
    ])
  }
  const t = r.year.totals
  rows.push([
    `Total ${r.year.year}`, t.services, num(t.examsRevenue), num(t.consultationsRevenue), num(t.homeCareRevenue),
    num(t.manualRevenue), num(t.revenueTotal), num(t.expensesTotal), num(t.result),
  ])

  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n')
}

const CSS = `
.lr-doc{background:#fff;color:#111827;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;font-size:12px;line-height:1.45;padding:30px 34px;border-radius:12px;box-shadow:0 8px 30px rgba(15,23,42,.18);max-width:1000px;margin:0 auto}
.lr-doc *{box-sizing:border-box}
.lr-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-bottom:3px solid #0f766e;padding-bottom:12px;margin-bottom:18px}
.lr-brand{display:flex;align-items:center;gap:10px}
.lr-mark{width:38px;height:38px;border-radius:9px;background:#0f766e;color:#fff;font-weight:800;font-size:20px;display:flex;align-items:center;justify-content:center}
.lr-name{font-size:18px;font-weight:800;letter-spacing:.04em;line-height:1.1}
.lr-sub{font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:#0f766e;font-weight:700}
.lr-title{text-align:right}
.lr-title .k{font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:#6b7280;font-weight:700}
.lr-title .p{font-size:20px;font-weight:800;line-height:1.15}
.lr-title .g{font-size:10px;color:#6b7280}
.lr-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px}
.lr-kpi{border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px}
.lr-kpi .l{font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;font-weight:700}
.lr-kpi .v{font-size:18px;font-weight:800;margin-top:2px;font-variant-numeric:tabular-nums}
.lr-kpi .d{font-size:10px;color:#6b7280;min-height:14px}
.lr-pos{color:#047857}.lr-neg{color:#b91c1c}
.lr-cols{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:18px}
.lr-sec{margin-bottom:18px}
.lr-doc h2{font-size:11px;text-transform:uppercase;letter-spacing:.09em;color:#0f766e;margin:0 0 6px;padding-bottom:4px;border-bottom:1px solid #d1d5db;font-weight:800}
.lr-doc h2 span{color:#6b7280;font-weight:600;letter-spacing:.02em;text-transform:none}
.lr-t{width:100%;border-collapse:collapse;font-size:11px}
.lr-t th{text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.06em;color:#6b7280;border-bottom:1px solid #9ca3af;padding:4px 6px;font-weight:700}
.lr-t td{padding:4px 6px;border-bottom:1px solid #eef0f2;vertical-align:top}
.lr-t .r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.lr-t .m{color:#6b7280;font-size:10px}
.lr-t tfoot td{font-weight:800;border-top:1px solid #9ca3af;border-bottom:0;padding-top:6px}
.lr-t .hl td{background:#ecfdf5;font-weight:700}
.lr-empty{color:#6b7280;font-style:italic;font-size:11px;margin:4px 0}
.lr-note{font-size:9px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:8px;margin-top:14px}
#lr-print-root{display:none}
@media print{
  @page{size:A4 portrait;margin:12mm 12mm 14mm;@bottom-center{content:"LABORATE · Relatório financeiro · página " counter(page) " de " counter(pages);font-size:8px;color:#6b7280}}
  html,body{background:#fff!important}
  body>*:not(#lr-print-root){display:none!important}
  #lr-print-root{display:block!important}
  #lr-print-root .lr-doc{box-shadow:none;border-radius:0;padding:0;max-width:none}
  #lr-print-root,#lr-print-root *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .lr-head,.lr-kpis,.lr-cols{break-inside:avoid}
  .lr-doc h2{break-after:avoid}
  .lr-t tr{break-inside:avoid}
  .lr-t thead{display:table-header-group}
  .lr-t tfoot{display:table-row-group}
  .lr-newpage{break-before:page}
}
@media (max-width:760px){
  .lr-kpis{grid-template-columns:repeat(2,1fr)}
  .lr-cols{grid-template-columns:1fr}
  .lr-head{flex-direction:column;align-items:flex-start}
  .lr-title{text-align:left}
}
`

function sum(list: number[]) {
  return list.reduce((acc, n) => acc + n, 0)
}

function ReportDocument({ r }: { r: Report }) {
  const s = r.summary
  const prev = r.previous
  const margin = s.revenueTotal > 0 ? (s.result / s.revenueTotal) * 100 : 0

  const origins: [string, string, number][] = [
    ['Exames (laboratório)', `${s.labOrders} OS`, s.examsRevenue],
    ['Consultas médicas', `${s.consultations} consulta(s)`, s.consultationsRevenue],
    ['Home Care – exames', `${s.homeCareOrders} OS`, s.homeCareExamsRevenue],
    ['Home Care – taxas de coleta', '', s.collectionFees],
    ['Home Care – deslocamento', '', s.travelFees],
    ['Receitas lançadas', `${r.manualRevenues.length} lançamento(s)`, s.manualRevenue],
  ]

  const expenseRows: [string, number][] = [
    ...r.expensesByCategory.map((c) => [c.category, c.amount] as [string, number]),
    ['Reembolsos Home Care (pendentes)', s.reimbursementsPending],
    ['Reembolsos Home Care (pagos)', s.reimbursementsPaid],
  ].filter(([, v]) => Number(v) > 0) as [string, number][]

  const kpis: { l: string; v: string; d: string; cls?: string }[] = [
    { l: 'Faturamento bruto', v: brl(s.revenueTotal), d: delta(s.revenueTotal, prev?.revenueTotal, prev?.label) },
    { l: 'Despesas totais', v: brl(s.expensesTotal), d: delta(s.expensesTotal, prev?.expensesTotal, prev?.label) },
    {
      l: 'Resultado líquido',
      v: brl(s.result),
      d: delta(s.result, prev?.result, prev?.label),
      cls: s.result >= 0 ? 'lr-pos' : 'lr-neg',
    },
    { l: 'Margem líquida', v: pct(margin), d: s.revenueTotal > 0 ? 'resultado ÷ faturamento' : '' },
    { l: 'Atendimentos (OS)', v: String(s.services), d: delta(s.services, prev?.services, prev?.label) },
    { l: 'Ticket médio', v: brl(s.averageTicket), d: 'faturamento ÷ atendimentos' },
  ]

  return (
    <div className="lr-doc">
      <div className="lr-head">
        <div className="lr-brand">
          <div className="lr-mark">L</div>
          <div>
            <div className="lr-name">LABORATE</div>
            <div className="lr-sub">Gestão Médica e Laboratorial</div>
          </div>
        </div>
        <div className="lr-title">
          <div className="k">Relatório financeiro mensal</div>
          <div className="p">{r.label}</div>
          <div className="g">Gerado em {fmtDateTime(r.generatedAt)}</div>
        </div>
      </div>

      <div className="lr-kpis">
        {kpis.map((k) => (
          <div key={k.l} className="lr-kpi">
            <div className="l">{k.l}</div>
            <div className={`v ${k.cls || ''}`}>{k.v}</div>
            <div className="d">{k.d}</div>
          </div>
        ))}
      </div>

      <div className="lr-cols">
        <div>
          <h2>Receita por origem</h2>
          <table className="lr-t">
            <tbody>
              {origins.map(([name, note, value]) => (
                <tr key={name}>
                  <td>
                    {name}
                    {note && <div className="m">{note}</div>}
                  </td>
                  <td className="r m">{s.revenueTotal > 0 ? pct((value / s.revenueTotal) * 100) : ''}</td>
                  <td className="r">{brl(value)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>Total</td>
                <td className="r lr-pos">{brl(s.revenueTotal)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div>
          <h2>Despesas</h2>
          {expenseRows.length === 0 ? (
            <p className="lr-empty">Nenhuma despesa neste mês.</p>
          ) : (
            <table className="lr-t">
              <tbody>
                {expenseRows.map(([name, value]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td className="r m">{s.expensesTotal > 0 ? pct((value / s.expensesTotal) * 100) : ''}</td>
                    <td className="r">{brl(value)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Total</td>
                  <td className="r lr-neg">{brl(s.expensesTotal)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>

      {r.partners.length > 0 && (
        <div className="lr-sec">
          <h2>Rateio do resultado entre os sócios</h2>
          <table className="lr-t">
            <thead>
              <tr>
                <th>Sócio</th>
                <th className="r">Participação</th>
                <th className="r">{r.label}</th>
                <th className="r">Acumulado {r.year.year}</th>
              </tr>
            </thead>
            <tbody>
              {r.partners.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td className="r">{pct(p.percentage)}</td>
                  <td className={`r ${p.monthAmount >= 0 ? '' : 'lr-neg'}`}>{brl(p.monthAmount)}</td>
                  <td className={`r ${p.yearAmount >= 0 ? '' : 'lr-neg'}`}>{brl(p.yearAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="lr-sec">
        <h2>
          Ordens de serviço concluídas <span>({r.orders.length})</span>
        </h2>
        {r.orders.length === 0 ? (
          <p className="lr-empty">Nenhuma OS concluída neste mês.</p>
        ) : (
          <table className="lr-t">
            <thead>
              <tr>
                <th>Data</th>
                <th>Paciente</th>
                <th>Itens</th>
                <th className="r">Exames</th>
                <th className="r">Consulta</th>
                <th className="r">Total</th>
              </tr>
            </thead>
            <tbody>
              {r.orders.map((o) => (
                <tr key={o.id}>
                  <td className="r" style={{ textAlign: 'left' }}>{fmtDate(o.date)}</td>
                  <td>{o.patient}</td>
                  <td className="m">{o.description}</td>
                  <td className="r">{brl(o.examsTotal)}</td>
                  <td className="r">{o.consultationFee > 0 ? brl(o.consultationFee) : '-'}</td>
                  <td className="r">{brl(o.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Total</td>
                <td className="r">{brl(sum(r.orders.map((o) => o.examsTotal)))}</td>
                <td className="r">{brl(sum(r.orders.map((o) => o.consultationFee)))}</td>
                <td className="r">{brl(sum(r.orders.map((o) => o.total)))}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      <div className="lr-sec">
        <h2>
          Home Care concluídos <span>({r.homeCare.length})</span>
        </h2>
        {r.homeCare.length === 0 ? (
          <p className="lr-empty">Nenhum Home Care concluído neste mês.</p>
        ) : (
          <table className="lr-t">
            <thead>
              <tr>
                <th>Data</th>
                <th>Paciente e local</th>
                <th>Exames</th>
                <th className="r">Coleta</th>
                <th className="r">Desloc.</th>
                <th className="r">Reemb.</th>
                <th className="r">Total</th>
              </tr>
            </thead>
            <tbody>
              {r.homeCare.map((h) => (
                <tr key={h.id}>
                  <td className="r" style={{ textAlign: 'left' }}>{fmtDate(h.date)}</td>
                  <td>
                    {h.patient}
                    <div className="m">
                      {h.place} · coleta por {h.lab}
                    </div>
                  </td>
                  <td className="m">
                    {h.exams} ({brl(h.examsTotal)})
                  </td>
                  <td className="r">{brl(h.collectionFee)}</td>
                  <td className="r">{brl(h.travelFee)}</td>
                  <td className="r">{brl(h.reimbursementsPending + h.reimbursementsPaid)}</td>
                  <td className="r">{brl(h.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Total</td>
                <td className="r">{brl(sum(r.homeCare.map((h) => h.collectionFee)))}</td>
                <td className="r">{brl(sum(r.homeCare.map((h) => h.travelFee)))}</td>
                <td className="r">
                  {brl(sum(r.homeCare.map((h) => h.reimbursementsPending + h.reimbursementsPaid)))}
                </td>
                <td className="r">{brl(sum(r.homeCare.map((h) => h.total)))}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      <div className="lr-sec">
        <h2>
          Receitas lançadas <span>({r.manualRevenues.length})</span>
        </h2>
        {r.manualRevenues.length === 0 ? (
          <p className="lr-empty">Nenhuma receita lançada para este mês.</p>
        ) : (
          <table className="lr-t">
            <thead>
              <tr>
                <th>Descrição</th>
                <th className="r">Valor</th>
              </tr>
            </thead>
            <tbody>
              {r.manualRevenues.map((m) => (
                <tr key={m.id}>
                  <td>{m.description}</td>
                  <td className="r">{brl(m.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td className="r">{brl(sum(r.manualRevenues.map((m) => m.amount)))}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      <div className="lr-sec">
        <h2>
          Despesas lançadas <span>({r.expenses.length})</span>
        </h2>
        {r.expenses.length === 0 ? (
          <p className="lr-empty">Nenhuma despesa lançada neste mês.</p>
        ) : (
          <table className="lr-t">
            <thead>
              <tr>
                <th>Data</th>
                <th>Descrição</th>
                <th>Categoria</th>
                <th className="r">Valor</th>
              </tr>
            </thead>
            <tbody>
              {r.expenses.map((e) => (
                <tr key={e.id}>
                  <td className="r" style={{ textAlign: 'left' }}>{fmtDate(e.date)}</td>
                  <td>{e.description}</td>
                  <td className="m">{e.category}</td>
                  <td className="r">{brl(e.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Total</td>
                <td className="r">{brl(sum(r.expenses.map((e) => e.amount)))}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      <div className="lr-sec lr-newpage">
        <h2>
          Resumo mês a mês <span>({r.year.year})</span>
        </h2>
        <table className="lr-t">
          <thead>
            <tr>
              <th>Mês</th>
              <th className="r">OS</th>
              <th className="r">Exames</th>
              <th className="r">Consultas</th>
              <th className="r">Home Care</th>
              <th className="r">Lançadas</th>
              <th className="r">Receita</th>
              <th className="r">Despesas</th>
              <th className="r">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {r.year.rows.map((m) => (
              <tr key={m.key} className={m.key === r.month ? 'hl' : ''}>
                <td>{m.name}</td>
                <td className="r">{m.services}</td>
                <td className="r">{brl(m.examsRevenue)}</td>
                <td className="r">{brl(m.consultationsRevenue)}</td>
                <td className="r">{brl(m.homeCareRevenue)}</td>
                <td className="r">{brl(m.manualRevenue)}</td>
                <td className="r">{brl(m.revenueTotal)}</td>
                <td className="r">{brl(m.expensesTotal)}</td>
                <td className={`r ${m.result >= 0 ? '' : 'lr-neg'}`}>{brl(m.result)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total {r.year.year}</td>
              <td className="r">{r.year.totals.services}</td>
              <td className="r">{brl(r.year.totals.examsRevenue)}</td>
              <td className="r">{brl(r.year.totals.consultationsRevenue)}</td>
              <td className="r">{brl(r.year.totals.homeCareRevenue)}</td>
              <td className="r">{brl(r.year.totals.manualRevenue)}</td>
              <td className="r">{brl(r.year.totals.revenueTotal)}</td>
              <td className="r">{brl(r.year.totals.expensesTotal)}</td>
              <td className={`r ${r.year.totals.result >= 0 ? 'lr-pos' : 'lr-neg'}`}>{brl(r.year.totals.result)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="lr-note">
          Considera apenas OS concluídas, agrupadas pela data do atendimento (ou da coleta, no Home Care), no horário de
          Brasília. As despesas incluem os reembolsos do Home Care. Receitas lançadas entram no mês de referência
          escolhido.
        </p>
      </div>
    </div>
  )
}

export default function MonthlyReport({ month }: { month: string }) {
  const [report, setReport] = useState<Report | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState('')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setError('')
      setDetail('')
      try {
        const res = await fetch(`/api/reports/monthly?month=${month}`)
        const data = await res.json().catch(() => ({}))
        if (cancelled) return
        if (!res.ok) {
          setError(data.error || 'Não foi possível gerar o relatório.')
          setDetail(data.detail || '')
          return
        }
        setReport({
          ...data,
          previous: data.previous ?? null,
          manualRevenues: data.manualRevenues ?? [],
          partners: data.partners ?? [],
          expensesByCategory: data.expensesByCategory ?? [],
        })
      } catch {
        if (!cancelled) setError('Erro de conexão ao gerar o relatório.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [month])

  const handleExport = () => {
    if (!report) return
    const blob = new Blob([buildCsv(report)], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `relatorio-financeiro-${report.month}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handlePrint = () => {
    if (!report) return
    const previousTitle = document.title
    document.title = `LABORATE - Relatório financeiro - ${report.label}`
    const restore = () => {
      document.title = previousTitle
    }
    window.addEventListener('afterprint', restore, { once: true })
    window.print()
  }

  return (
    <div className="space-y-4">
      <style>{CSS}</style>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-600">
          Relatório de <strong>{report?.label || month}</strong>. Troque o mês no topo da página.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={!report}
            className="rounded-lg border border-green-600 bg-white px-5 py-2.5 text-sm font-bold text-green-700 shadow-sm transition hover:bg-green-50 disabled:opacity-50"
          >
            Exportar Excel
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={!report}
            className="rounded-lg bg-green-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-green-700 disabled:opacity-50"
          >
            Imprimir / Salvar PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          <p>{error}</p>
          {detail && <p className="mt-1 break-words text-xs font-normal">Motivo: {detail}</p>}
        </div>
      )}

      {loading && !report && <p className="text-sm text-neutral-500">Gerando relatório...</p>}

      {report && (
        <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
          <ReportDocument r={report} />
        </div>
      )}

      {mounted &&
        report &&
        createPortal(
          <div id="lr-print-root">
            <ReportDocument r={report} />
          </div>,
          document.body
        )}
    </div>
  )
}
