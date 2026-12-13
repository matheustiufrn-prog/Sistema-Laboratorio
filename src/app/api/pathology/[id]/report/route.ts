import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'
import { buildPathologyReportPdf } from '@/lib/pathologyPdf'
import { REPORT_GROUPS, cleanValues, kindInfo, protocolOf, type PathologyKind } from '@/lib/pathologyConfig'

type Ctx = { params: Promise<{ id: string }> }

const clip = (v: unknown, max: number) => String(v ?? '').replace(/\r/g, '').trim().slice(0, max)

const dayFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza' })

// Libera o laudo: gera o PDF, guarda e (se pedido) publica no portal do paciente.
export async function POST(request: Request, { params }: Ctx) {
  try {
    const session = await getSession()
    if (!session || (session.role !== 'ADMIN' && session.role !== 'USER')) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()

    const req = await prisma.pathologyRequest.findUnique({
      where: { id },
      include: {
        patient: { select: { id: true, fullName: true, cpf: true, birthDate: true, gender: true } },
        report: { select: { id: true } },
      },
    })

    if (!req) {
      return NextResponse.json({ error: 'Solicitação não encontrada.' }, { status: 404 })
    }
    if (req.status === 'CANCELADO') {
      return NextResponse.json({ error: 'Esta solicitação foi cancelada.' }, { status: 400 })
    }
    if (req.report) {
      return NextResponse.json({ error: 'Esta solicitação já tem laudo liberado.' }, { status: 409 })
    }

    const info = kindInfo(req.kind)
    if (!info) {
      return NextResponse.json({ error: 'Tipo de exame inválido.' }, { status: 400 })
    }

    const pathologist = await prisma.professional.findUnique({ where: { id: String(body.pathologistId || '') } })
    if (!pathologist || !pathologist.active) {
      return NextResponse.json({ error: 'Selecione o profissional que assina o laudo.' }, { status: 400 })
    }

    const kind = info.id as PathologyKind
    const fields = cleanValues(REPORT_GROUPS[kind], body.fields)
    const macroscopy = info.macroscopy ? clip(body.macroscopy, 6000) : ''
    const microscopy = info.microscopy ? clip(body.microscopy, 6000) : ''
    const diagnosis = clip(body.diagnosis, 3000)
    const notes = clip(body.notes, 4000)

    if (kind === 'PREVENTIVO') {
      if (!fields.adequacy) {
        return NextResponse.json({ error: 'Informe a adequabilidade da amostra.' }, { status: 400 })
      }
    } else if (info.diagnosisRequired && !diagnosis) {
      return NextResponse.json({ error: 'Escreva o diagnóstico do laudo.' }, { status: 400 })
    }

    const protocol = protocolOf(req.kind, req.number, req.createdAt)
    const releasedAt = new Date()

    const pdfBytes = await buildPathologyReportPdf({
      protocol,
      kind,
      patient: {
        fullName: req.patient.fullName,
        cpf: req.patient.cpf,
        birthDate: req.patient.birthDate ? String(req.patient.birthDate) : null,
        gender: req.patient.gender,
      },
      requester: {
        name: req.requesterName,
        specialty: req.requesterSpecialty,
        registration: req.requesterRegistration,
      },
      urgency: req.urgency,
      createdAt: req.createdAt,
      collectedAt: req.collectedAt,
      receivedAt: req.receivedAt,
      clinicalInfo: req.clinicalInfo,
      hypothesis: req.hypothesis,
      requestText: req.requestText,
      details: (req.details ?? {}) as Record<string, unknown>,
      pathologist: {
        name: pathologist.name,
        specialty: pathologist.specialty,
        registration: pathologist.registration,
      },
      releasedAt,
      macroscopy,
      microscopy,
      diagnosis,
      notes,
      fields,
    })

    const pdf = Buffer.from(pdfBytes)

    // Portal do paciente (opcional): o PDF também fica disponível como resultado.
    let labResultId: string | null = null
    if (body.publish) {
      const labResult = await prisma.labResult.create({
        data: {
          patientId: req.patient.id,
          title: `${info.short} - ${protocol} - ${dayFmt.format(releasedAt)}`,
          notes: `Laudo ${protocol}`,
          fileName: `laudo-${protocol}.pdf`,
          fileSize: pdf.length,
          data: pdf,
        },
        select: { id: true },
      })
      labResultId = labResult.id
    }

    const [report] = await prisma.$transaction([
      prisma.pathologyReport.create({
        data: {
          requestId: req.id,
          pathologistId: pathologist.id,
          pathologistName: pathologist.name,
          pathologistSpecialty: pathologist.specialty,
          pathologistRegistration: pathologist.registration,
          macroscopy: macroscopy || null,
          microscopy: microscopy || null,
          diagnosis: diagnosis || null,
          notes: notes || null,
          fields: fields as unknown as Prisma.InputJsonValue,
          pdf,
          labResultId,
          releasedAt,
        },
        select: { id: true },
      }),
      prisma.pathologyRequest.update({
        where: { id: req.id },
        data: { status: 'LIBERADO', receivedAt: req.receivedAt ?? releasedAt },
      }),
    ])

    return NextResponse.json({ success: true, report: { id: report.id, protocol, requestId: req.id } }, { status: 201 })
  } catch (error) {
    console.error('ERRO AO LIBERAR LAUDO DE PATOLOGIA:', error)
    const detail = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { error: 'Erro ao liberar o laudo.', detail: detail.slice(0, 300) },
      { status: 500 }
    )
  }
}

// Exclui o laudo liberado (só administrador) e devolve a solicitação para "Amostra recebida".
export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const session = await getSession()
    if (session?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Somente o administrador pode excluir laudos.' }, { status: 403 })
    }

    const { id } = await params
    const report = await prisma.pathologyReport.findUnique({
      where: { requestId: id },
      select: { id: true, labResultId: true, request: { select: { receivedAt: true } } },
    })
    if (!report) {
      return NextResponse.json({ error: 'Laudo não encontrado.' }, { status: 404 })
    }

    await prisma.pathologyReport.delete({ where: { id: report.id } })
    if (report.labResultId) {
      await prisma.labResult.deleteMany({ where: { id: report.labResultId } })
    }
    await prisma.pathologyRequest.update({
      where: { id },
      data: { status: report.request.receivedAt ? 'RECEBIDO' : 'SOLICITADO' },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('ERRO AO EXCLUIR LAUDO DE PATOLOGIA:', error)
    return NextResponse.json({ error: 'Erro ao excluir o laudo.' }, { status: 500 })
  }
}
