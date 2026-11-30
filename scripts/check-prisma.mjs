// Confere, a cada build, se o cliente do banco gerado conhece todas as tabelas do sistema.
// Se faltar alguma, o build FALHA aqui, com uma mensagem clara, em vez de publicar um
// sistema que quebra depois com "Cannot read properties of undefined".
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'

const require = createRequire(import.meta.url)

const REQUIRED = [
  'User',
  'Patient',
  'Professional',
  'MedicalRecord',
  'Exam',
  'Order',
  'OrderItem',
  'Expense',
  'HomeCareOrder',
  'HomeCareItem',
  'HomeCareReimbursement',
  'LabResult',
  'LabReport',
  'ManualRevenue',
  'Partner',
]

let generated = []
try {
  const { Prisma } = require('@prisma/client')
  generated = Object.keys(Prisma.ModelName ?? {})
} catch (error) {
  console.error('[check-prisma] não consegui carregar o cliente do banco:', error?.message ?? error)
  process.exit(1)
}

const schemaPath = 'prisma/schema.prisma'
const inSchema = existsSync(schemaPath)
  ? [...readFileSync(schemaPath, 'utf8').matchAll(/^model\s+(\w+)\s*\{/gm)].map((m) => m[1])
  : []

console.log('[check-prisma] modelos no schema.prisma :', inSchema.join(', ') || '(arquivo não encontrado)')
console.log('[check-prisma] modelos no cliente gerado:', generated.join(', ') || '(nenhum)')

const missingInSchema = REQUIRED.filter((m) => !inSchema.includes(m))
const missingInClient = REQUIRED.filter((m) => !generated.includes(m))

if (missingInSchema.length > 0) {
  console.error('')
  console.error('[check-prisma] ERRO: o prisma/schema.prisma não tem: ' + missingInSchema.join(', '))
  console.error('[check-prisma] Se isso aparecer na Vercel, o arquivo enviado ao GitHub está diferente do que você usa no computador.')
  console.error('[check-prisma] Rode: git add prisma/schema.prisma && git commit -m "schema" && git push')
  process.exit(1)
}

if (missingInClient.length > 0) {
  console.error('')
  console.error('[check-prisma] ERRO: o cliente gerado não conhece: ' + missingInClient.join(', '))
  console.error('[check-prisma] O schema está certo, mas o cliente ficou desatualizado (cache).')
  console.error('[check-prisma] Na Vercel: Redeploy sem "Use existing Build Cache" ou defina VERCEL_FORCE_NO_BUILD_CACHE=1.')
  process.exit(1)
}

console.log('[check-prisma] ok: schema e cliente gerado conhecem todas as tabelas do sistema.')
