// A cada troca de página este componente é recriado, e isso dispara a animação de entrada
// (definida em globals.css, classe nova-page).
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="nova-page">{children}</div>
}
