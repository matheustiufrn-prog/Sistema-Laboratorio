import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

// Mostra, só para o administrador, o que o servidor publicado realmente carregou:
// versão (commit) em execução e quais tabelas o cliente do banco conhece.
export async function GET() {
  const session = await getSession()
  if (session?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 })
  }

  const models = Object.keys(Prisma.ModelName)

  const client = prisma as unknown as { labReport?: { count: () => Promise<number> } }
  let labReports: number | string = 'indisponível'
  try {
    labReports = client.labReport ? await client.labReport.count() : 'o cliente não tem labReport'
  } catch (error) {
    labReports = 'erro: ' + (error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200))
  }

  return NextResponse.json({
    ambiente: process.env.VERCEL_ENV ?? 'local',
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local',
    mensagemDoCommit: process.env.VERCEL_GIT_COMMIT_MESSAGE ?? null,
    prismaCliente: Prisma.prismaVersion?.client ?? null,
    modelos: models,
    temLabReport: models.includes('LabReport'),
    laudosNoBanco: labReports,
  })
}
