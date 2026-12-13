// Assinatura do sistema. Para trocar o texto, edite as duas linhas abaixo.
const AUTHOR = 'Matheus Costa'
const PREFIX = 'Criado por'

export default function Signature({ className = '' }: { className?: string }) {
  return (
    <p className={`nova-signature text-center text-[11px] font-medium tracking-wide text-neutral-400 ${className}`}>
      {PREFIX} <span className="nova-signature-name font-bold">{AUTHOR}</span>
    </p>
  )
}
