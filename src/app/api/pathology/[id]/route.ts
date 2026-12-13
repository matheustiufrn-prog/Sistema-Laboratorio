import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'
import { parseDateInput } from '@/lib/dates'
import { REQUEST_GROUPS, cleanValues, kindInfo, protocolOf, type PathologyKind } from '@/lib/pathologyConfig'

type Ctx = { params: Promise<{ id: string }> }

const clip = (v: unknown, max: number) => String(v ?? '').replace(/\r/g, '').trim().slice(0, max)

export async function GET(_request: Request, { params }: Ctx) {
  try {
    const session = await getSession()
    if (!session || (session.role !== 'ADMIN' && session.role !== 'USER')) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 })
    }

    const { id } = await params
    const row = await prisma.pathologyRequest.findUnique({
      where: { id },
      include: {
        patient: { select: { id: true, fullName: true, cpf: true, birthDate: true, gender: true } },
        report: { select: { id: true, releasedAt: true, pathologistName: true, labResultId: true } },
      },
    })

    if (!row) {
      return NextResponse.json({ error: 'Solicitação não encontrada.' }, { status: 404 })
    }

    return NextResponse.json({ ...row, protocol: protocolOf(row.kind, row.number, row.createdAt) })
  } catch (error) {
    console.error('ERRO AO ABRIR SOLICITAÇÃO DE PATOLOGIA:', error)
    return NextResponse.json({ error: 'Erro ao abrir a solicitação.' }, { status: 500 })
  }
}

// action: "receive" (amostra recebida), "cancel", "reopen" (só administrador) ou "update" (corrigir dados)
export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const session = await getSession()
    if (!session || (session.role !== 'ADMIN' && session.role !== 'USER')) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()

    const current = await prisma.pathologyRequest.findUnique({
      where: { id },
      select: { id: true, kind: true, status: true, receivedAt: true, report: { select: { id: true } } },
    })
    if (!current) {
      return NextResponse.json({ error: 'Solicitação não encontrada.' }, { status: 404 })
    }

    const action = String(body.action || '')

    if (action === 'receive') {
      if (current.status !== 'SOLICITADO') {
        return NextResponse.json({ error: 'Só é possível receber uma solicitação com status "Solicitado".' }, { status: 400 })
      }
      await prisma.pathologyRequest.update({ where: { id }, data: { status: 'RECEBIDO', receivedAt: new Date() } })
      return NextResponse.json({ success: true })
    }

    if (action === 'cancel') {
      if (current.status === 'LIBERADO' || current.report) {
        return NextResponse.json({ error: 'Esta solicitação já tem laudo liberado. Exclua o laudo antes de cancelar.' }, { status: 400 })
      }
      await prisma.pathologyRequest.update({ where: { id }, data: { status: 'CANCELADO' } })
      return NextResponse.json({ success: true })
    }

    if (action === 'reopen') {
      if (session.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Somente o administrador pode reabrir.' }, { status: 403 })
      }
      if (current.status !== 'CANCELADO') {
        return NextResponse.json({ error: 'Só é possível reabrir uma solicitação cancelada.' }, { status: 400 })
      }
      await prisma.pathologyRequest.update({
        where: { id },
        data: { status: current.receivedAt ? 'RECEBIDO' : 'SOLICITADO' },
      })
      return NextResponse.json({ success: true })
    }

    if (action === 'update') {
      if (current.status === 'LIBERADO' || current.status === 'CANCELADO') {
        return NextResponse.json({ error: 'Não é possível alterar uma solicitação liberada ou cancelada.' }, { status: 400 })
      }

      const info = kindInfo(current.kind)
      if (!info) {
        return NextResponse.json({ error: 'Tipo de exame inválido.' }, { status: 400 })
      }

      const data: Prisma.PathologyRequestUpdateInput = {}

      if (body.urgency !== undefined) data.urgency = body.urgency === 'URGENTE' ? 'URGENTE' : 'ROTINA'
      if (body.clinicalInfo !== undefined) data.clinicalInfo = clip(body.clinicalInfo, 3000) || null
      if (body.hypothesis !== undefined) data.hypothesis = clip(body.hypothesis, 500) || null

      if (body.requestText !== undefined) {
        const text = clip(body.requestText, 3000) || null
        if (info.id !== 'PREVENTIVO' && !text) {
          return NextResponse.json({ error: 'Descreva o que o médico quer que seja analisado.' }, { status: 400 })
        }
        data.requestText = text
      }

      if (body.collectedAt !== undefined) {
        const collectedAt = body.collectedAt ? parseDateInput(body.collectedAt) : null
        if (body.collectedAt && !collectedAt) {
          return NextResponse.json({ error: 'Data da coleta inválida.' }, { status: 400 })
        }
        data.collectedAt = collectedAt
      }

      if (body.details !== undefined) {
        data.details = cleanValues(REQUEST_GROUPS[info.id as PathologyKind], body.details) as unknown as Prisma.InputJsonValue
      }

      await prisma.pathologyRequest.update({ where: { id }, data })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  } catch (error) {
    console.error('ERRO AO ATUALIZAR SOLICITAÇÃO DE PATOLOGIA:', error)
    return NextResponse.json({ error: 'Erro ao atualizar a solicitação.' }, { status: 500 })
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const session = await getSession()
    if (session?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Somente o administrador pode excluir solicitações.' }, { status: 403 })
    }

    const { id } = await params
    const row = await prisma.pathologyRequest.findUnique({
      where: { id },
      select: { id: true, report: { select: { labResultId: true } } },
    })
    if (!row) {
      return NextResponse.json({ error: 'Solicitação não encontrada.' }, { status: 404 })
    }

    await prisma.pathologyRequest.delete({ where: { id } })
    if (row.report?.labResultId) {
      await prisma.labResult.deleteMany({ where: { id: row.report.labResultId } })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('ERRO AO EXCLUIR SOLICITAÇÃO DE PATOLOGIA:', error)
    return NextResponse.json({ error: 'Erro ao excluir a solicitação.' }, { status: 500 })
  }
}
