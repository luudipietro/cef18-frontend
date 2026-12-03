import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  titulo: string
  children: ReactNode
  textoConfirmar: string
  onConfirmar: () => void
  onCancelar: () => void
  ocupado?: boolean
  enfocarBoton?: boolean   // false si el contenido tiene un campo que debe recibir el foco
  peligro?: boolean
  ancho?: boolean
}

/** Diálogo de confirmación: Enter confirma, Esc cancela. */
export function Confirmacion({ titulo, children, textoConfirmar, onConfirmar, onCancelar, ocupado, enfocarBoton = true, peligro, ancho }: Props) {
  const boton = useRef<HTMLButtonElement>(null)

  const cancelar = useRef(onCancelar)
  useEffect(() => { cancelar.current = onCancelar })

  // El foco va al botón solo al abrir el diálogo (no en cada render)
  useEffect(() => {
    if (enfocarBoton) boton.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cancelar.current() }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="modal-fondo" onClick={onCancelar}>
      <div className={`modal${ancho ? ' ancho' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-titulo" onClick={(e) => e.stopPropagation()}>
        <h2 id="modal-titulo">{titulo}</h2>
        <div className="modal-cuerpo">{children}</div>
        <div className="acciones">
          <button className="btn-secundario" onClick={onCancelar}>Cancelar <kbd>Esc</kbd></button>
          <button ref={boton} className={peligro ? 'btn-peligro' : 'btn-principal'} onClick={onConfirmar} disabled={ocupado}>{textoConfirmar} <kbd>↵</kbd></button>
        </div>
      </div>
    </div>
  )
}
