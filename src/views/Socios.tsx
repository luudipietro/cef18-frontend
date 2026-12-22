import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Categoria, SocioResumen } from '../api/tipos'
import { useSesion } from '../auth/AuthContext'
import { CarnetMini } from '../components/CarnetMini'
import { CampoMes } from '../components/Campos'
import { Confirmacion } from '../components/Confirmacion'
import { LeyendaTemporada, Temporada } from '../components/Temporada'
import { MESES, dinero, dni, estadoSeguro, hoyISO } from '../utils/formato'
import { esTactil } from '../utils/pantalla'

type Vista = 'carnets' | 'lista'
type Orden = 'apellido' | 'categoria' | 'numero'
const CLAVE_VISTA = 'cef18.vista-socios'
const CLAVE_ORDEN = 'cef18.orden-socios'
/** Se traen todos los socios, pero se dibujan de a tandas a medida que se baja: con cientos, la pantalla no se traba. */
const TANDA = 60

function Estado({ s }: { s: SocioResumen }) {
  const seguro = estadoSeguro(s.seguro_pagadas, s.seguro_cuotas)
  return (
    <span className="badges">
      {!s.activo ? <span className="badge gris">DE BAJA</span>
        : s.deuda > 0 ? <span className="badge debe">DEBE {dinero(s.deuda)}</span> : <span className="badge ok">AL DÍA</span>}
      {seguro && <span className={`badge seguro-${seguro.clase}`}>{seguro.texto}</span>}
    </span>
  )
}

/** Administrador: genera las cuotas de un mes para todos los socios activos. */
function GenerarCuotas({ onCerrar }: { onCerrar: () => void }) {
  const [periodo, setPeriodo] = useState(() => hoyISO().slice(0, 7))
  const [resultado, setResultado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const nombre = `${MESES[Number(periodo.slice(5, 7)) - 1] ?? ''} ${periodo.slice(0, 4)}`
  const generar = async () => {
    if (resultado) { onCerrar(); return }
    setOcupado(true)
    try {
      const r = await api<{ generados: number; ya_existentes: number }>('/cargos/generar-mensual', { method: 'POST', body: { periodo } })
      setResultado(`Cuotas de ${nombre}: se generaron ${r.generados}; ${r.ya_existentes} socios ya la tenían.`)
    } catch (e) { setResultado((e as Error).message) } finally { setOcupado(false) }
  }
  return (
    <Confirmacion titulo="Generar cuotas del mes" textoConfirmar={resultado ? 'LISTO' : 'GENERAR CUOTAS'} ocupado={ocupado}
      onConfirmar={generar} onCancelar={onCerrar}>
      {resultado ? <p>{resultado}</p> : (
        <>
          <p>Genera la cuota social del mes elegido a todos los socios activos, según su arancel. A quienes ya la
            tengan no se les duplica.</p>
          <label className="campo">Mes
            <CampoMes value={periodo} onChange={setPeriodo} />
          </label>
        </>
      )}
    </Confirmacion>
  )
}

/** Búsqueda de socios. Resultados como carnets o como lista. Quien cobra va directo a cobrarle con Enter. */
export function Socios() {
  const navegar = useNavigate()
  const { puede } = useSesion()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [vista, setVista] = useState<Vista>(() => (localStorage.getItem(CLAVE_VISTA) as Vista) || 'carnets')
  const [orden, setOrden] = useState<Orden>(() => (localStorage.getItem(CLAVE_ORDEN) as Orden) || 'apellido')
  const [generando, setGenerando] = useState(false)
  const [recarga, setRecarga] = useState(0)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [categoriaId, setCategoriaId] = useState('')
  const [conDeuda, setConDeuda] = useState(false)
  const [conBajas, setConBajas] = useState(false)
  const [resultados, setResultados] = useState<SocioResumen[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [foco, setFoco] = useState(0)
  const [visibles, setVisibles] = useState(TANDA)
  const input = useRef<HTMLInputElement>(null)
  const fin = useRef<HTMLDivElement>(null)
  const conTeclado = useRef(false)
  const cobrador = puede('SECRETARIO', 'ADMIN')

  useEffect(() => { api<Categoria[]>('/categorias').then(setCategorias).catch(() => {}) }, [])
  useEffect(() => { localStorage.setItem(CLAVE_VISTA, vista) }, [vista])
  useEffect(() => { localStorage.setItem(CLAVE_ORDEN, orden) }, [orden])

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
      api<SocioResumen[]>('/socios', { params: { q, con_deuda: conDeuda, activos: !conBajas, categoria_id: categoriaId, orden } })
        .then((r) => { if (vigente) { setResultados(r); setFoco(0); setVisibles(TANDA); setError('') } })
        .catch((e) => vigente && setError(e.message))
        .finally(() => vigente && setCargando(false))
    }, 180)
    return () => { vigente = false; clearTimeout(id) }
  }, [q, conDeuda, conBajas, categoriaId, orden, recarga])

  // Al acercarse al final de lo dibujado, se agrega otra tanda
  const hayMas = visibles < resultados.length
  useEffect(() => {
    if (!hayMas || !fin.current) return
    const observador = new IntersectionObserver((e) => { if (e[0].isIntersecting) setVisibles((v) => v + TANDA) }, { rootMargin: '600px' })
    observador.observe(fin.current)
    return () => observador.disconnect()
  }, [hayMas, visibles])

  // Con las flechas, el socio elegido siempre queda a la vista (con el mouse no se mueve la pantalla)
  useEffect(() => {
    if (!conTeclado.current) return
    conTeclado.current = false
    document.querySelector('.carnet-mini.foco, .lista-socios tr.foco')?.scrollIntoView({ block: 'nearest' })
  }, [foco])

  const elegir = (s: SocioResumen) => navegar(cobrador ? `/cobros/${s.id}` : `/socios/${s.id}`)

  // En la grilla de carnets ↑↓ saltan una fila (3 columnas); en la lista, de a uno.
  const salto = vista === 'carnets' ? 3 : 1
  const ultimo = Math.min(visibles, resultados.length) - 1
  const onTeclaBuscador = (e: React.KeyboardEvent) => {
    if (e.key.startsWith('Arrow')) conTeclado.current = true
    if (e.key === 'Enter' && resultados[foco]) { e.preventDefault(); elegir(resultados[foco]) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setFoco((f) => Math.min(f + salto, ultimo)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setFoco((f) => Math.max(f - salto, 0)) }
    else if (e.key === 'ArrowRight' && vista === 'carnets') { e.preventDefault(); setFoco((f) => Math.min(f + 1, ultimo)) }
    else if (e.key === 'ArrowLeft' && vista === 'carnets') { e.preventDefault(); setFoco((f) => Math.max(f - 1, 0)) }
    else if (e.key === 'Escape') setParams({})
  }

  const accion = cobrador ? 'Cobrar' : 'Ver ficha'

  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>Socios</h1>
        <p className="ayuda">Buscá por apellido o DNI · los resultados aparecen mientras escribís · ↑↓ para moverte, Enter para {accion.toLowerCase()}</p>
      </div>
      <div className="buscador-fila">
        <div className="buscador">
          <span className="lupa" aria-hidden>⌕</span>
          <input ref={input} autoFocus={!esTactil()} value={q} placeholder="Apellido o DNI…" aria-label="Buscar socio"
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
        <select className="chip" value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Ordenar por">
          <option value="apellido">Ordenar por apellido</option>
          <option value="categoria">Ordenar por categoría</option>
          <option value="numero">Ordenar por Nº de socio</option>
        </select>
      </div>
      <div className="fila-entre">
        <LeyendaTemporada />
        <div className="fila-derecha">
          <div className="selector-vista" role="group" aria-label="Forma de ver los resultados">
            <button className={vista === 'carnets' ? 'on' : ''} onClick={() => { setVista('carnets'); input.current?.focus() }} aria-pressed={vista === 'carnets'} title="Ver como carnets">▦ Carnets</button>
            <button className={vista === 'lista' ? 'on' : ''} onClick={() => { setVista('lista'); input.current?.focus() }} aria-pressed={vista === 'lista'} title="Ver como lista">☰ Lista</button>
          </div>
          {puede('ADMIN') && <button className="btn-secundario" onClick={() => setGenerando(true)}>Generar cuotas del mes</button>}
          {cobrador && <button className="btn-principal" onClick={() => navegar('/socios/nuevo')}>+ NUEVO SOCIO <kbd>Alt N</kbd></button>}
        </div>
      </div>
      {error && <div className="error" role="alert">{error}</div>}

      {vista === 'carnets' ? (
        <div className="grilla-carnets">
          {resultados.slice(0, visibles).map((s, i) => (
            <CarnetMini key={s.id} socio={s} activo={i === foco} accion={accion}
              onElegir={() => elegir(s)} onEditar={() => navegar(`/socios/${s.id}`)} />
          ))}
        </div>
      ) : resultados.length > 0 && (
        <div className="desliza">
          <table className="lista-socios tabla-socios">
          <thead>
            <tr><th>Nº</th><th>Socio</th><th>DNI</th><th>Categoría</th><th>Arancel</th><th>Cuotas {new Date().getFullYear()}</th><th>Estado</th><th aria-label="Acciones" /></tr>
          </thead>
          <tbody>
            {resultados.slice(0, visibles).map((s, i) => (
              <tr key={s.id} className={`${i === foco ? 'foco' : ''}${s.activo ? '' : ' baja'}${estadoSeguro(s.seguro_pagadas, s.seguro_cuotas)?.clase === 'sin' ? ' sin-seguro' : ''}`}
                onClick={() => elegir(s)} onMouseMove={(e) => { if (e.movementX || e.movementY) setFoco(i) }}>
                <td className="numero">{String(s.numero_socio).padStart(4, '0')}</td>
                <td className="nombre">{s.apellido.toUpperCase()}, {s.nombre}</td>
                <td>{dni(s.dni)}</td>
                <td>{s.categoria}</td>
                <td>{s.arancel}</td>
                <td><Temporada estados={s.temporada} compacta /></td>
                <td><Estado s={s} /></td>
                <td><button className="enlace" onClick={(e) => { e.stopPropagation(); navegar(`/socios/${s.id}`) }} title="Ver / editar ficha">✎</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      {hayMas && <div ref={fin} className="vacio">Mostrando {visibles} de {resultados.length}…</div>}
      {generando && <GenerarCuotas onCerrar={() => { setGenerando(false); setRecarga((r) => r + 1) }} />}
      {!cargando && resultados.length === 0 && (
        <div className="vacio">No hay socios que coincidan con «{q}».{cobrador && ' Podés registrarlo con Alt + N.'}</div>
      )}
    </section>
  )
}
