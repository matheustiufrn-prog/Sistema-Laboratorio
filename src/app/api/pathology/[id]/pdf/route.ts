import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'
import { pdfResponse } from '@/lib/pdfResponse'
import { buildRequestPdf } from '@/lib/pathologyPdf'
import { kindInfo, protocolOf, type PathologyKind } from '@/lib/pathologyConfig'

type Ctx = { params: Promise<{ id: string }> }

// ?type=request  -> requisição (guia de envio da amostra), gerada na hora
// ?type=report   -> laudo liberado (PDF guardado)
// ?inline=1      -> abre no navegador em vez de baixar
export async function GET(request: Request, { params }: Ctx) {
  try {
    const session = await getSession()
    if (!session || (session.role !== 'ADMIN' && session.role !== 'USER')) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 })
    }

    const { id } = await params
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') === 'report' ? 'report' : 'request'
    const inline = searchParams.get('inline') === '1'

    const row = await prisma.pathologyRequest.findUnique({
      where: { id },
      include: {
        patient: { select: { fullName: true, cpf: true, birthDate: true, gender: true } },
        report: { select: { pdf: true } },
      },
    })

    if (!row) {
      return NextResponse.json({ error: 'Solicitação não encontrada.' }, { status: 404 })
    }

    const protocol = protocolOf(row.kind, row.number, row.createdAt)

    if (type === 'report') {
      if (!row.report) {
        return NextResponse.json({ error: 'Esta solicitação ainda não tem laudo liberado.' }, { status: 404 })
      }
      return pdfResponse(row.report.pdf, `laudo-${protocol}.pdf`, inline)
    }

    const info = kindInfo(row.kind)
    if (!info) {
      return NextResponse.json({ error: 'Tipo de exame inválido.' }, { status: 400 })
    }

    const bytes = await buildRequestPdf({
      protocol,
      kind: row.kind as PathologyKind,
      patient: {
        fullName: row.patient.fullName,
        cpf: row.patient.cpf,
        birthDate: row.patient.birthDate ? String(row.patient.birthDate) : null,
        gender: row.patient.gender,
      },
      requester: {
        name: row.requesterName,
        specialty: row.requesterSpecialty,
        registration: row.requesterRegistration,
      },
      urgency: row.urgency,
      createdAt: row.createdAt,
      collectedAt: row.collectedAt,
      receivedAt: row.receivedAt,
      clinicalInfo: row.clinicalInfo,
      hypothesis: row.hypothesis,
      requestText: row.requestText,
      details: (row.details ?? {}) as Record<string, unknown>,
    })

    return pdfResponse(bytes, `solicitacao-${protocol}.pdf`, inline)
  } catch (error) {
    console.error('ERRO AO GERAR PDF DE PATOLOGIA:', error)
    return NextResponse.json({ error: 'Erro ao gerar o PDF.' }, { status: 500 })
  }
}
