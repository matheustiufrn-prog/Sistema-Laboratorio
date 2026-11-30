#!/usr/bin/env bash
# Confere, no seu computador, se o que vai para a Vercel está completo.
# Uso (dentro da pasta do projeto):  bash scripts/verify-deploy.sh
set -u

if [ ! -f package.json ] || [ ! -d prisma ]; then
  echo "Rode dentro da pasta do projeto (onde fica o package.json)."
  exit 1
fi

PROBLEMS=0
ok()   { echo "   ok       $1"; }
warn() { echo "   PROBLEMA $1"; PROBLEMS=$((PROBLEMS + 1)); }

BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo main)"
git fetch -q origin 2>/dev/null || echo "   (não consegui consultar o GitHub agora; conferindo só o que está local)"

echo "== 1. O modelo LabReport está no schema, no commit e no GitHub?"
LOCAL=$(grep -c '^model LabReport' prisma/schema.prisma 2>/dev/null || true)
INHEAD=$(git show "HEAD:prisma/schema.prisma" 2>/dev/null | grep -c '^model LabReport' || true)
REMOTE=$(git show "origin/$BRANCH:prisma/schema.prisma" 2>/dev/null | grep -c '^model LabReport' || true)
[ "${LOCAL:-0}" -ge 1 ]  && ok "schema local" || warn "o schema local NÃO tem LabReport"
[ "${INHEAD:-0}" -ge 1 ] && ok "último commit" || warn "o último commit NÃO tem LabReport (faça git add e git commit)"
[ "${REMOTE:-0}" -ge 1 ] && ok "GitHub (origin/$BRANCH)" || warn "o GitHub NÃO tem LabReport (faça git push)"

echo "== 2. Há alterações que ainda não foram enviadas?"
PENDING="$(git status --short 2>/dev/null | grep -v '^?? \.backup' || true)"
if [ -n "$PENDING" ]; then
  warn "arquivos alterados e não commitados:"
  echo "$PENDING" | head -15 | sed 's/^/             /'
else
  ok "nenhum arquivo pendente"
fi
AHEAD="$(git rev-list --count "origin/$BRANCH..HEAD" 2>/dev/null || echo 0)"
if [ "${AHEAD:-0}" -gt 0 ]; then
  warn "$AHEAD commit(s) ainda não enviados ao GitHub (faça git push)"
else
  ok "nenhum commit pendente de envio"
fi

echo "== 3. O git está ignorando algum arquivo essencial?"
IGN=0
for f in prisma/schema.prisma package.json package-lock.json scripts/check-prisma.mjs; do
  if [ -f "$f" ] && git check-ignore -q "$f"; then
    warn "$f está no .gitignore e NÃO vai para a Vercel"
    IGN=1
  fi
done
[ "$IGN" -eq 0 ] && ok "nenhum arquivo essencial ignorado"

echo "== 4. package.json"
grep -q '"pdf-lib"' package.json && ok "pdf-lib está nas dependências" || warn "falta o pdf-lib (rode: npm install pdf-lib)"
BUILD="$(grep -E '"build"' package.json | head -1)"
echo "$BUILD" | grep -q "prisma generate" && ok "o build gera o cliente do banco" || warn "o build não roda prisma generate"
echo "$BUILD" | grep -q "check-prisma" && ok "o build confere as tabelas (check-prisma)" || warn "o build ainda não confere as tabelas"

echo "== 5. De onde o sistema importa o cliente do banco"
if grep -qE '^[[:space:]]*output[[:space:]]*=' prisma/schema.prisma; then
  warn "o generator do schema tem 'output': o cliente é gerado fora de node_modules ($(grep -E '^[[:space:]]*output' prisma/schema.prisma | head -1 | tr -s ' '))"
else
  ok "generator sem 'output' (cliente em node_modules, como o sistema espera)"
fi
IMPORTS="$(grep -rn "PrismaClient" src --include=*.ts --include=*.tsx 2>/dev/null | grep "import" || true)"
echo "$IMPORTS" | sed 's/^/   /'
OTHER="$(echo "$IMPORTS" | grep -v "@prisma/client" | grep -v '^$' || true)"
if [ -n "$OTHER" ]; then
  warn "PrismaClient importado de outro lugar que não @prisma/client (pode ser uma cópia desatualizada)"
else
  ok "todos os imports usam @prisma/client"
fi

echo "== 6. Cliente gerado neste computador"
node scripts/check-prisma.mjs || warn "o cliente gerado aqui está incompleto (rode: npx prisma generate)"
if [ -f node_modules/.prisma/client/index.d.ts ]; then
  COUNT=$(grep -c "labReport" node_modules/.prisma/client/index.d.ts || true)
  [ "${COUNT:-0}" -ge 1 ] && ok "node_modules/.prisma/client conhece labReport" || warn "node_modules/.prisma/client NÃO conhece labReport (rode: npx prisma generate)"
else
  warn "não achei node_modules/.prisma/client (rode: npx prisma generate)"
fi
echo "   versões instaladas:"
npm ls @prisma/client prisma --depth=0 2>/dev/null | sed 's/^/   /' | head -6

echo ""
if [ "$PROBLEMS" -eq 0 ]; then
  echo "Tudo certo para publicar."
else
  echo "Foram encontrados $PROBLEMS problema(s) acima. Corrija e rode de novo."
  exit 1
fi
