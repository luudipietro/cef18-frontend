import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Categoria, SocioResumen } from '../api/tipos'
import { useSesion } from '../auth/AuthContext'
import { CarnetMini } from '../components/CarnetMini'
import { LeyendaTemporada } from '../components/Temporada'

/** Búsqueda de socios con resultados como carnets. En modo "cobro", Enter lleva a cobrar. */
export function Socios({ modo }: { modo: 'socios' | 'cobro' }) {
  const navegar = useNavigate()
  const { puede } = useSesion()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [categoriaId, setCategoriaId] = useState('')
  const [conDeuda, setConDeuda] = useState(false)
  const [conBajas, setConBajas] = useState(false)
  const [resultados, setResultados] = useState<SocioResumen[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [foco, setFoco] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const carnets = useRef<(HTMLButtonElement | null)[]>([])
  const cobrador = puede('SECRETARIO', 'ADMIN')

  useEffect(() => { api<Categoria[]>('/categorias').then(setCategorias).catch(() => {}) }, [])

  useEffect(() => {
    const enfocar = () => input.current?.focus()
    window.addEventListener('cef18:buscar', enfocar)
    return () => window.removeEventListener('cef18:buscar', enfocar)
  }, [])

  // Búsqueda incremental con una pequeña espera entre teclas
  useEffect(() => {
    let vigente = true
    setCargando(true)
    const id = setTimeout(() => {
      api<SocioResumen[]>('/socios', { params: { q, con_deuda: conDeuda, activos: !conBajas, categoria_id: categoriaId } })
        .then((r) => { if (vigente) { setResultados(r); setFoco(0); setError('') } })
        .catch((e) => vigente && setError(e.message))
        .finally(() => vigente && setCargando(false))
    }, 180)
    return () => { vigente = false; clearTimeout(id) }
  }, [q, conDeuda, conBajas, categoriaId])

  const elegir = (s: SocioResumen) => {
    if (modo === 'cobro' || cobrador) navegar(`/cobros/${s.id}`)
    else navegar(`/socios/${s.id}`)
  }

  const onTeclaBuscador = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && resultados[foco]) { e.preventDefault(); elegir(resultados[foco]) }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); setFoco((f) => Math.min(f + (e.key === 'ArrowDown' ? 3 : 1), resultados.length - 1)) }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); setFoco((f) => Math.max(f - (e.key === 'ArrowUp' ? 3 : 1), 0)) }
    else if (e.key === 'Escape') setParams({})
  }

  const accion = modo === 'cobro' || cobrador ? 'Cobrar' : 'Ver ficha'

  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>{modo === 'cobro' ? '¿A quién le cobramos?' : 'Socios'}</h1>
        <p className="ayuda">Buscá por apellido o DNI · los resultados aparecen mientras escribís · ↑↓ para moverte, Enter para {accion.toLowerCase()}</p>
      </div>
      <div className="buscador-fila">
        <div className="buscador">
          <span className="lupa" aria-hidden>⌕</span>
          <input ref={input} autoFocus value={q} placeholder="Apellido o DNI…" aria-label="Buscar socio"
            onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
            onKeyDown={onTeclaBuscador} />
          <span className="buscador-info">{cargando ? 'buscando…' : `${resultados.length} resultado${resultados.length === 1 ? '' : 's'}`}</span>
        </div>
        <select className="chip" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} aria-label="Categoría">
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button className={`chip${conDeuda ? ' on' : ''}`} onClick={() => setConDeuda(!conDeuda)} aria-pressed={conDeuda}>Con deuda</button>
        <button className={`chip${conBajas ? ' on' : ''}`} onClick={() => setConBajas(!conBajas)} aria-pressed={conBajas}>Incluir bajas</button>
      </div>
      <div className="fila-entre">
        <LeyendaTemporada />
        {cobrador && <button className="btn-principal" onClick={() => navegar('/socios/nuevo')}>+ NUEVO SOCIO <kbd>N</kbd></button>}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="grilla-carnets">
        {resultados.map((s, i) => (
          <CarnetMini key={s.id} socio={s} activo={i === foco} accion={accion}
            ref={(el) => { carnets.current[i] = el }}
            onElegir={() => elegir(s)} onEditar={() => navegar(`/socios/${s.id}`)} />
        ))}
        {!cargando && resultados.length === 0 && (
          <div className="vacio">No hay socios que coincidan con «{q}».{cobrador && ' Podés registrarlo con la tecla N.'}</div>
        )}
      </div>
    </section>
  )
}
