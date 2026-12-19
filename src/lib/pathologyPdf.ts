import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { PDFFont, PDFPage } from 'pdf-lib'
import { LAB_INFO } from '@/lib/labPdf'
import {
  REPORT_GROUPS,
  REQUEST_GROUPS,
  URGENCY_LABEL,
  filledGroups,
  kindInfo,
  type PathologyKind,
} from '@/lib/pathologyConfig'

export interface PathologyPdfBase {
  protocol: string
  kind: PathologyKind
  patient: {
    fullName: string
    cpf?: string | null
    birthDate?: string | null
    gender?: string | null
  }
  requester: { name: string; specialty?: string | null; registration?: string | null }
  urgency: string
  createdAt: Date
  collectedAt?: Date | null
  receivedAt?: Date | null
  clinicalInfo?: string | null
  hypothesis?: string | null
  requestText?: string | null
  details: Record<string, unknown>
}

export interface PathologyReportPdfInput extends PathologyPdfBase {
  pathologist: { name: string; specialty?: string | null; registration?: string | null }
  releasedAt: Date
  macroscopy?: string | null
  microscopy?: string | null
  diagnosis?: string | null
  notes?: string | null
  fields: Record<string, unknown>
}

const PAGE_W = 595.28
const PAGE_H = 841.89
const M = 40
const TZ = 'America/Fortaleza'
const LH = 11.5
const BOTTOM = 62
const CONTENT_W = PAGE_W - 2 * M

const DARK = rgb(0.02, 0.37, 0.18)
const LIGHT = rgb(0.92, 0.97, 0.94)
const GRAY = rgb(0.4, 0.4, 0.4)
const TEXT = rgb(0.1, 0.1, 0.1)
const WHITE = rgb(1, 1, 1)
const LINE = rgb(0.8, 0.9, 0.84)

const EXTRA = new Set([0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026, 0x20ac])

// As fontes padrão do PDF só aceitam o conjunto WinAnsi: troca o que não for suportado.
function safe(input: string) {
  const s = String(input ?? '')
    .replace(/\u03bc/g, '\u00b5')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\r/g, '')

  return Array.from(s)
    .map((ch) => {
      const c = ch.codePointAt(0) ?? 63
      if (ch === '\n' || (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || EXTRA.has(c)) return ch
      return '?'
    })
    .join('')
}

const oneLine = (s: string) => safe(s).replace(/\s+/g, ' ').trim()

const dateFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' })
const dateTimeFmt = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TZ,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const fmtDate = (d: Date) => dateFmt.format(d)
const fmtDateTime = (d: Date) => dateTimeFmt.format(d).replace(',', '')

function parseBirth(birth?: string | null) {
  if (!birth) return null
  const d = new Date(birth.length === 10 ? `${birth}T12:00:00-03:00` : birth)
  return Number.isNaN(d.getTime()) ? null : d
}

function ageFrom(d: Date) {
  const now = new Date()
  let years = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) years--
  return years >= 0 ? `${years} anos` : ''
}

const who = (p: { name: string; specialty?: string | null; registration?: string | null }) =>
  [p.name, p.specialty, p.registration].filter(Boolean).join(' - ')

async function render(mode: 'request' | 'report', input: PathologyPdfBase, report?: PathologyReportPdfInput) {
  const info = kindInfo(input.kind)
  const title = mode === 'report' ? info?.reportTitle ?? 'LAUDO' : 'SOLICITAÇÃO DE EXAME'

  const pdf = await PDFDocument.create()
  pdf.setTitle(oneLine(`${title} - ${input.patient.fullName} - ${input.protocol}`))
  pdf.setCreator(LAB_INFO.name)

  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)

  const pages: PDFPage[] = []
  let page!: PDFPage
  let y = 0

  const txt = (p: PDFPage, s: string, x: number, yy: number, size: number, f: PDFFont = font, color = TEXT) => {
    const t = oneLine(s)
    if (t) p.drawText(t, { x, y: yy, size, font: f, color })
  }
  const rtxt = (p: PDFPage, s: string, xr: number, yy: number, size: number, f: PDFFont = font, color = TEXT) => {
    const t = oneLine(s)
    if (t) p.drawText(t, { x: xr - f.widthOfTextAtSize(t, size), y: yy, size, font: f, color })
  }
  const ctxt = (p: PDFPage, s: string, xc: number, yy: number, size: number, f: PDFFont = font, color = TEXT) => {
    const t = oneLine(s)
    if (t) p.drawText(t, { x: xc - f.widthOfTextAtSize(t, size) / 2, y: yy, size, font: f, color })
  }

  const wrap = (text: string, f: PDFFont, size: number, maxWidth: number): string[] => {
    const lines: string[] = []
    for (const paragraph of safe(text).split('\n')) {
      const words = paragraph.split(/\s+/).filter(Boolean)
      if (words.length === 0) {
        lines.push('')
        continue
      }
      let line = ''
      for (const w of words) {
        const test = line ? `${line} ${w}` : w
        if (f.widthOfTextAtSize(test, size) <= maxWidth) {
          line = test
        } else {
          if (line) lines.push(line)
          line = w
        }
      }
      if (line) lines.push(line)
    }
    return lines.length ? lines : ['']
  }

  const letterhead = (p: PDFPage) => {
    p.drawRectangle({ x: 0, y: PAGE_H - 64, width: PAGE_W, height: 64, color: DARK })
    txt(p, LAB_INFO.name, M, PAGE_H - 36, 20, bold, WHITE)
    txt(p, LAB_INFO.subtitle, M, PAGE_H - 52, 9, font, rgb(0.85, 0.95, 0.88))
    rtxt(p, title, PAGE_W - M, PAGE_H - 32, mode === 'report' ? 10 : 11, bold, WHITE)
    rtxt(p, `Protocolo ${input.protocol}`, PAGE_W - M, PAGE_H - 48, 9, font, rgb(0.85, 0.95, 0.88))
    const line = [LAB_INFO.contact, LAB_INFO.cnes ? `CNES ${LAB_INFO.cnes}` : ''].filter(Boolean).join('  |  ')
    if (line) txt(p, line, M, PAGE_H - 78, 8, font, GRAY)
  }

  const addPage = () => {
    page = pdf.addPage([PAGE_W, PAGE_H])
    pages.push(page)
    letterhead(page)
    y = PAGE_H - 96
  }

  const ensure = (h: number) => {
    if (y - h < BOTTOM) addPage()
  }

  const sectionTitle = (text: string) => {
    ensure(40)
    page.drawRectangle({ x: M, y: y - 17, width: CONTENT_W, height: 17, color: LIGHT, borderColor: LINE, borderWidth: 0.6 })
    page.drawRectangle({ x: M, y: y - 17, width: 4, height: 17, color: DARK })
    txt(page, text.toUpperCase(), M + 11, y - 12, 8.5, bold, DARK)
    y -= 24
  }

  const paragraph = (text: string, size = 9.5, f: PDFFont = font) => {
    for (const l of wrap(text, f, size, CONTENT_W - 4)) {
      ensure(LH + 2)
      txt(page, l, M + 2, y - 9, size, f)
      y -= LH
    }
    y -= 6
  }

  // linhas "Rótulo: valor", com o rótulo em negrito numa coluna fixa
  const LABEL_W = 170
  const pairs = (rows: { label: string; value: string }[]) => {
    for (const r of rows) {
      const lines = wrap(r.value || '-', font, 9, CONTENT_W - LABEL_W - 8)
      const labelLines = wrap(r.label, bold, 8.5, LABEL_W - 6)
      const n = Math.max(lines.length, labelLines.length)
      ensure(n * LH + 4)
      labelLines.forEach((l, i) => txt(page, l, M + 2, y - 9 - i * LH, 8.5, bold, GRAY))
      lines.forEach((l, i) => txt(page, l, M + LABEL_W, y - 9 - i * LH, 9, font))
      y -= n * LH + 3
      page.drawLine({ start: { x: M, y: y + 1 }, end: { x: PAGE_W - M, y: y + 1 }, thickness: 0.3, color: rgb(0.9, 0.9, 0.9) })
    }
    y -= 8
  }

  addPage()

  // ---- Caixa de identificação ------------------------------------------------
  const birth = parseBirth(input.patient.birthDate)
  const cells: [string, string][] = [
    ['PACIENTE', input.patient.fullName],
    ['CPF', input.patient.cpf || '-'],
    ['NASCIMENTO', birth ? `${fmtDate(birth)} (${ageFrom(birth)})` : '-'],
    ['SEXO', input.patient.gender || '-'],
    ['MÉDICO SOLICITANTE', who(input.requester)],
    ['URGÊNCIA', URGENCY_LABEL[input.urgency] ?? input.urgency],
    ['DATA DA SOLICITAÇÃO', fmtDate(input.createdAt)],
    ['DATA DA COLETA', input.collectedAt ? fmtDate(input.collectedAt) : '-'],
    ['AMOSTRA RECEBIDA EM', input.receivedAt ? fmtDateTime(input.receivedAt) : '-'],
    mode === 'report' && report ? ['DATA DA LIBERAÇÃO', fmtDateTime(report.releasedAt)] : ['PROTOCOLO', input.protocol],
  ]
  const colW = [255, 230]
  const rows: { cells: { label: string; lines: string[] }[]; h: number }[] = []
  for (let i = 0; i < cells.length; i += 2) {
    const row = [cells[i], cells[i + 1]].map(([label, value], idx) => ({
      label,
      lines: wrap(value, idx === 0 && i === 0 ? bold : font, 9, colW[idx] - 8),
    }))
    const maxLines = Math.max(...row.map((c) => c.lines.length))
    rows.push({ cells: row, h: 8 + LH * maxLines + 6 })
  }
  const boxH = rows.reduce((s, r) => s + r.h, 0) + 6
  const boxTop = y
  page.drawRectangle({
    x: M,
    y: boxTop - boxH,
    width: CONTENT_W,
    height: boxH,
    color: LIGHT,
    borderColor: LINE,
    borderWidth: 0.6,
  })
  let ry = boxTop - 4
  rows.forEach((row, ri) => {
    row.cells.forEach((cell, idx) => {
      const x = M + 8 + (idx === 0 ? 0 : colW[0])
      txt(page, cell.label, x, ry - 9, 6.5, bold, GRAY)
      cell.lines.forEach((l, li) => txt(page, l, x, ry - 9 - LH * (li + 1), 9, ri === 0 && idx === 0 ? bold : font))
    })
    ry -= row.h
  })
  y = boxTop - boxH - 18

  ctxt(page, title, PAGE_W / 2, y, 12.5, bold, DARK)
  y -= 14
  ctxt(page, info?.name ?? '', PAGE_W / 2, y, 8.5, font, GRAY)
  y -= 18

  // ---- Informações da solicitação -------------------------------------------------
  const requestBlock = () => {
    if (input.requestText) {
      sectionTitle(mode === 'report' ? 'Solicitação do médico' : info?.requestLabel ?? 'Solicitação')
      paragraph(input.requestText)
    }
    if (input.clinicalInfo) {
      sectionTitle('Informações clínicas')
      paragraph(input.clinicalInfo)
    }
    if (input.hypothesis) {
      sectionTitle('Hipótese diagnóstica')
      paragraph(input.hypothesis)
    }
    for (const g of filledGroups(REQUEST_GROUPS[input.kind], input.details)) {
      sectionTitle(mode === 'report' ? `Amostra: ${g.title}` : g.title)
      pairs(g.rows.map((r) => ({ label: r.field.label, value: r.text })))
    }
  }

  const signature = (label: string, name: string, extra?: string) => {
    ensure(70)
    y -= 26
    const w = 230
    const x = (PAGE_W - w) / 2
    page.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: 0.7, color: TEXT })
    ctxt(page, name, PAGE_W / 2, y - 11, 9.5, bold)
    if (extra) ctxt(page, extra, PAGE_W / 2, y - 23, 8.5, font, GRAY)
    ctxt(page, label, PAGE_W / 2, y - (extra ? 35 : 23), 8, font, GRAY)
    y -= 48
  }

  if (mode === 'request' || !report) {
    requestBlock()
    signature(
      'Médico solicitante',
      input.requester.name,
      [input.requester.specialty, input.requester.registration].filter(Boolean).join(' - ')
    )
    ensure(60)
    y -= 6
    sectionTitle('Recebimento da amostra (uso do laboratório)')
    pairs([
      { label: 'Data e hora do recebimento', value: '______________________________' },
      { label: 'Condição da amostra', value: '______________________________' },
      { label: 'Responsável pelo recebimento', value: '______________________________' },
    ])
  } else {
    // ---- Laudo ---------------------------------------------------------------------
    if (info?.macroscopy && report.macroscopy) {
      sectionTitle('Descrição macroscópica')
      paragraph(report.macroscopy)
    }
    if (info?.microscopy && report.microscopy) {
      sectionTitle('Descrição microscópica')
      paragraph(report.microscopy)
    }

    for (const g of filledGroups(REPORT_GROUPS[input.kind], report.fields)) {
      sectionTitle(g.title)
      pairs(g.rows.map((r) => ({ label: r.field.label, value: r.text })))
    }

    if (report.diagnosis) {
      sectionTitle(info?.diagnosisLabel ?? 'Diagnóstico')
      const lines = wrap(report.diagnosis, bold, 10.5, CONTENT_W - 16)
      const h = lines.length * 14 + 14
      ensure(h + 6)
      page.drawRectangle({
        x: M,
        y: y - h,
        width: CONTENT_W,
        height: h,
        color: rgb(0.97, 0.99, 0.97),
        borderColor: DARK,
        borderWidth: 0.9,
      })
      lines.forEach((l, i) => txt(page, l, M + 8, y - 15 - i * 14, 10.5, bold, TEXT))
      y -= h + 12
    }

    if (report.notes) {
      sectionTitle(info?.notesLabel ?? 'Observações')
      paragraph(report.notes)
    }

    // Assinatura logo depois do resultado; os dados da solicitação e da amostra vêm abaixo, como referência.
    signature(
      'Responsável pelo laudo',
      report.pathologist.name,
      [report.pathologist.specialty, report.pathologist.registration].filter(Boolean).join(' - ')
    )

    ensure(50)
    txt(page, 'DADOS DA SOLICITAÇÃO E DA AMOSTRA (REFERÊNCIA)', M, y - 8, 7.5, bold, GRAY)
    y -= 18
    requestBlock()
  }

  // ---- Rodapé em todas as páginas -------------------------------------------------
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: 46 }, end: { x: PAGE_W - M, y: 46 }, thickness: 0.5, color: rgb(0.75, 0.75, 0.75) })
    const left = LAB_INFO.technicalResponsible ? `Responsável técnico: ${LAB_INFO.technicalResponsible}` : LAB_INFO.name
    txt(p, left, M, 34, 7.5, font, GRAY)
    rtxt(p, `Protocolo ${input.protocol}  |  Página ${i + 1} de ${pages.length}`, PAGE_W - M, 34, 7.5, font, GRAY)
    if (mode === 'report') {
      ctxt(p, 'Documento emitido eletronicamente. A conferência é feita com o protocolo acima.', PAGE_W / 2, 22, 7, font, GRAY)
    }
  })

  return pdf.save()
}

export async function buildRequestPdf(input: PathologyPdfBase): Promise<Uint8Array> {
  return render('request', input)
}

export async function buildPathologyReportPdf(input: PathologyReportPdfInput): Promise<Uint8Array> {
  return render('report', input, input)
}
