import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'
import { parseDateInput } from '@/lib/dates'
import { REQUEST_GROUPS, cleanValues, kindInfo, protocolOf } from '@/lib/pathologyConfig'

const STATUSES = ['SOLICITADO', 'RECEBIDO', 'LIBERADO', 'CANCELADO']

const clip = (v: unknown, max: number) => String(v ?? '').replace(/\r/g, '').trim().slice(0, max)

const allowed = (role?: string) => role === 'ADMIN' || role === 'USER'

export async function GET(request: Request) {
  try {
    const session = await getSession()
    if (!session || !allowed(session.role)) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const kind = searchParams.get('kind')
    const status = searchParams.get('status')
    const patientId = searchParams.get('patientId')

    const where: Prisma.PathologyRequestWhereInput = {}
    if (kind && kindInfo(kind)) where.kind = kind
    if (patientId) where.patientId = patientId
    if (status) {
      const list = status.split(',').filter((s) => STATUSES.includes(s))
      if (list.length > 0) where.status = { in: list }
    }

    const rows = await prisma.pathologyRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        number: true,
        kind: true,
        status: true,
        urgency: true,
        createdAt: true,
        collectedAt: true,
        receivedAt: true,
        requesterName: true,
        requestText: true,
        clinicalInfo: true,
        hypothesis: true,
        details: true,
        patient: { select: { id: true, fullName: true } },
        report: { select: { id: true, releasedAt: true, pathologistName: true, labResultId: true } },
      },
    })

    return NextResponse.json(rows.map((r) => ({ ...r, protocol: protocolOf(r.kind, r.number, r.createdAt) })))
  } catch (error) {
    console.error('ERRO AO LISTAR SOLICITAÇÕES DE PATOLOGIA:', error)
    return NextResponse.json({ error: 'Erro ao listar as solicitações.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession()
    if (!session || !allowed(session.role)) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 })
    }

    const body = await request.json()

    const info = kindInfo(String(body.kind || ''))
    if (!info) {
      return NextResponse.json({ error: 'Escolha o tipo de exame.' }, { status: 400 })
    }

    const patient = await prisma.patient.findUnique({
      where: { id: String(body.patientId || '') },
      select: { id: true },
    })
    if (!patient) {
      return NextResponse.json({ error: 'Selecione um paciente cadastrado.' }, { status: 400 })
    }

    const requester = await prisma.professional.findUnique({ where: { id: String(body.requesterId || '') } })
    if (!requester || !requester.active) {
      return NextResponse.json({ error: 'Selecione o médico solicitante.' }, { status: 400 })
    }

    const collectedAt = body.collectedAt ? parseDateInput(body.collectedAt) : null
    if (body.collectedAt && !collectedAt) {
      return NextResponse.json({ error: 'Data da coleta inválida.' }, { status: 400 })
    }

    const requestText = clip(body.requestText, 3000) || null
    if (info.id !== 'PREVENTIVO' && !requestText) {
      return NextResponse.json({ error: 'Descreva o que o médico quer que seja analisado.' }, { status: 400 })
    }

    const details = cleanValues(REQUEST_GROUPS[info.id], body.details)
    const urgency = body.urgency === 'URGENTE' ? 'URGENTE' : 'ROTINA'

    // O número do protocolo é sequencial; se dois registros chegarem juntos, tenta de novo.
    let created: { id: string; number: number; kind: string; createdAt: Date } | null = null
    for (let attempt = 0; attempt < 5 && !created; attempt++) {
      const last = await prisma.pathologyRequest.findFirst({
        orderBy: { number: 'desc' },
        select: { number: true },
      })

      try {
        created = await prisma.pathologyRequest.create({
          data: {
            number: (last?.number ?? 0) + 1,
            kind: info.id,
            status: 'SOLICITADO',
            patientId: patient.id,
            requesterId: requester.id,
            requesterName: requester.name,
            requesterSpecialty: requester.specialty,
            requesterRegistration: requester.registration,
            urgency,
            clinicalInfo: clip(body.clinicalInfo, 3000) || null,
            hypothesis: clip(body.hypothesis, 500) || null,
            requestText,
            details: details as unknown as Prisma.InputJsonValue,
            collectedAt,
          },
          select: { id: true, number: true, kind: true, createdAt: true },
        })
      } catch (error) {
        if ((error as { code?: string }).code !== 'P2002') throw error
      }
    }

    if (!created) {
      return NextResponse.json({ error: 'Não foi possível gerar o protocolo. Tente de novo.' }, { status: 500 })
    }

    return NextResponse.json(
      { success: true, request: { ...created, protocol: protocolOf(created.kind, created.number, created.createdAt) } },
      { status: 201 }
    )
  } catch (error) {
    console.error('ERRO AO REGISTRAR SOLICITAÇÃO DE PATOLOGIA:', error)
    return NextResponse.json({ error: 'Erro ao registrar a solicitação.' }, { status: 500 })
  }
}
