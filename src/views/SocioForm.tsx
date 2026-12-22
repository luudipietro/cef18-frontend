import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Arancel, Categoria, EstadoCuenta, Socio } from '../api/tipos'
import { useSesion } from '../auth/AuthContext'
import { CampoFecha } from '../components/Campos'
import { Confirmacion } from '../components/Confirmacion'
import { MESES, dinero, dni, hoyISO } from '../utils/formato'

type Campos = Record<string, string>

const VACIO: Campos = {
  apellido: '', nombre: '', dni: '', fecha_nacimiento: '', genero: 'M', direccion: '',
  telefono: '', email: '', adulto_nombre: '', adulto_telefono: '', categoria_id: '', arancel_id: '',
  modalidad_seguro: 'UNICO', fecha_ingreso: '',
}

/** Alta y modificación de socios. */
export function SocioForm() {
  const { id } = useParams()
  const edicion = !!id
  const navegar = useNavigate()
  const { puede } = useSesion()
  const [c, setC] = useState<Campos>(() => ({ ...VACIO, fecha_ingreso: hoyISO() }))
  const [socio, setSocio] = useState<Socio | null>(null)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [aranceles, setAranceles] = useState<Arancel[]>([])
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [cuotasPendientes, setCuotasPendientes] = useState(0)  // las que se regeneran si cambia el arancel
  const [confirmando, setConfirmando] = useState(false)
  const editable = puede('SECRETARIO', 'ADMIN')

  useEffect(() => {
    api<Categoria[]>('/categorias').then(setCategorias)
    api<Arancel[]>('/aranceles').then((lista) => {
      setAranceles(lista)
      // Alta: arancel «Completa» por defecto (si no existe, el de mayor monto)
      if (!id) {
        const completa = lista.find((x) => x.nombre.trim().toLowerCase() === 'completa') ?? lista[0]
        if (completa) setC((p) => (p.arancel_id ? p : { ...p, arancel_id: String(completa.id) }))
      }
    })
    if (id) {
      api<Socio>(`/socios/${id}`).then((s) => {
        setSocio(s)
        setC({
          ...VACIO, apellido: s.apellido, nombre: s.nombre, dni: s.dni, fecha_nacimiento: s.fecha_nacimiento ?? '',
          genero: s.genero ?? 'M', direccion: s.direccion ?? '',
          telefono: s.telefono ?? '', email: s.email ?? '', adulto_nombre: s.adulto_nombre ?? '',
          adulto_telefono: s.adulto_telefono ?? '', categoria_id: String(s.categoria.id),
          arancel_id: String(s.arancel.id), modalidad_seguro: s.modalidad_seguro, fecha_ingreso: s.fecha_ingreso,
        })
      }).catch((e) => setError(e.message))
      api<EstadoCuenta>(`/socios/${id}/estado-cuenta`)
        .then((e) => setCuotasPendientes(e.pendientes.filter((x) => x.tipo === 'CUOTA' && x.estado === 'PENDIENTE').length))
        .catch(() => setCuotasPendientes(0))
    }
  }, [id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') navegar(-1) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navegar])

  // La categoría se predetermina según el año de nacimiento; después se puede cambiar a mano
  const [categoriaSugerida, setCategoriaSugerida] = useState(false)
  const onNacimiento = (v: string) => {
    const anio = Number(v.slice(0, 4))
    const cat = categorias.find((x) => x.anio_referencia === anio)
    setC((p) => ({ ...p, fecha_nacimiento: v, categoria_id: cat ? String(cat.id) : p.categoria_id }))
    setCategoriaSugerida(!!cat)
  }

  const set = (k: string) => (e: { target: { value: string } }) => setC((p) => ({ ...p, [k]: e.target.value }))

  const cambiaArancel = edicion && !!socio && c.arancel_id !== String(socio.arancel.id)
  const arancelNuevo = aranceles.find((x) => String(x.id) === c.arancel_id)

  // Cambio de la fecha de ingreso: hacia atrás se generan las cuotas que faltaban; hacia adelante se anulan las pendientes
  const mesDe = (iso: string) => iso.slice(0, 7)
  const nombreMes = (p: string) => `${MESES[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`
  const mesAnterior = (p: string) => {
    const [a, m] = [Number(p.slice(0, 4)), Number(p.slice(5, 7))]
    return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
  }
  const avisoIngreso = (() => {
    if (!edicion || !socio || !c.fecha_ingreso || c.fecha_ingreso === socio.fecha_ingreso) return null
    const nuevo = mesDe(c.fecha_ingreso)
    const viejo = mesDe(socio.fecha_ingreso)
    if (nuevo === viejo) return null
    if (nuevo < viejo) {
      const hasta = mesAnterior(viejo)
      return `Se generan las cuotas que falten ${nuevo === hasta ? `de ${nombreMes(nuevo)}` : `de ${nombreMes(nuevo)} a ${nombreMes(hasta)}`} (las anuladas a propósito no se reponen).`
    }
    return `Las cuotas PENDIENTES anteriores a ${nombreMes(nuevo)} se anulan con el motivo del cambio. Las que tienen pagos no cambian.`
  })()

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if ((cambiaArancel && cuotasPendientes > 0) || avisoIngreso) setConfirmando(true)
    else guardar()
  }

  const guardar = async () => {
    setConfirmando(false)
    setError('')
    setGuardando(true)
    const vacioANull = (v: string) => (v.trim() === '' ? null : v.trim())
    const body = {
      dni: c.dni, nombre: c.nombre, apellido: c.apellido, fecha_nacimiento: vacioANull(c.fecha_nacimiento),
      genero: vacioANull(c.genero), telefono: vacioANull(c.telefono), direccion: vacioANull(c.direccion),
      email: vacioANull(c.email), adulto_nombre: vacioANull(c.adulto_nombre),
      adulto_telefono: vacioANull(c.adulto_telefono), categoria_id: Number(c.categoria_id), arancel_id: Number(c.arancel_id),
      modalidad_seguro: c.modalidad_seguro, fecha_ingreso: c.fecha_ingreso || undefined,
    }
    try {
      const s = await api<Socio>(edicion ? `/socios/${id}` : '/socios', { method: edicion ? 'PUT' : 'POST', body })
      navegar(`/cobros/${s.id}`, { state: { recienCreado: !edicion } })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  const cambiarEstado = async () => {
    if (!socio) return
    if (socio.activo && !window.confirm(`¿Dar de baja a ${socio.apellido}, ${socio.nombre}? Su historial se conserva.`)) return
    try {
      const s = await api<Socio>(socio.activo ? `/socios/${socio.id}` : `/socios/${socio.id}/reactivar`,
        { method: socio.activo ? 'DELETE' : 'POST' })
      setSocio(s)
    } catch (err) { setError((err as Error).message) }
  }

  const campo = (k: string, etiqueta: string, { ancho, ...props }: { ancho?: string } & React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={ancho ? `campo ${ancho}` : 'campo'}>
      {etiqueta}
      <input value={c[k]} onChange={set(k)} disabled={!editable} {...props} />
    </label>
  )

  return (
    <section className="pagina">
      <div className="titulo-fila">
        <h1>{edicion ? 'Ficha del socio' : 'Nuevo socio'}</h1>
        {socio && <span className="numero-socio">Nº {String(socio.numero_socio).padStart(4, '0')}</span>}
        {socio && !socio.activo && <span className="badge gris">DE BAJA</span>}
      </div>
      <form className="formulario" onSubmit={enviar}>
        <fieldset>
          <legend>Jugador</legend>
          {campo('apellido', 'Apellido', { required: true, autoFocus: !edicion })}
          {campo('nombre', 'Nombre', { required: true })}
          <label className="campo corto">DNI
            <input value={dni(c.dni)} inputMode="numeric" required disabled={!editable} placeholder="00.000.000"
              onChange={(e) => setC((p) => ({ ...p, dni: e.target.value.replace(/\D/g, '').slice(0, 9) }))} />
          </label>
          <label className="campo corto">Fecha de nacimiento
            <CampoFecha value={c.fecha_nacimiento} onChange={onNacimiento} disabled={!editable} max={hoyISO()} />
          </label>
          <label className="campo corto">Género
            <select value={c.genero} onChange={set('genero')} disabled={!editable}>
              <option value="M">Masculino</option><option value="F">Femenino</option><option value="X">Otro</option>
            </select>
          </label>
          {campo('direccion', 'Dirección', { ancho: 'largo' })}
          {campo('telefono', 'Celular del jugador', { type: 'tel', inputMode: 'tel', autoComplete: 'off' })}
          {campo('email', 'Email', { type: 'email', inputMode: 'email', autoComplete: 'off' })}
        </fieldset>
        <fieldset>
          <legend>Adulto responsable</legend>
          {campo('adulto_nombre', 'Nombre y apellido', { ancho: 'largo' })}
          {campo('adulto_telefono', 'Celular', { type: 'tel', inputMode: 'tel', autoComplete: 'off' })}
        </fieldset>
        <fieldset>
          <legend>Club</legend>
          <label className="campo">Categoría{categoriaSugerida && <span className="sugerencia"> · según el año de nacimiento</span>}
            <select value={c.categoria_id} onChange={(e) => { set('categoria_id')(e); setCategoriaSugerida(false) }} required disabled={!editable}>
              <option value="">Elegir…</option>
              {categorias.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select>
          </label>
          <label className="campo">Arancel (cuota social)
            <select value={c.arancel_id} onChange={set('arancel_id')} required disabled={!editable}>
              <option value="">Elegir…</option>
              {aranceles.map((x) => <option key={x.id} value={x.id}>{x.nombre} — {dinero(x.monto)}</option>)}
            </select>
          </label>
          <label className="campo corto">Fecha de ingreso
            <CampoFecha value={c.fecha_ingreso} onChange={(v) => setC((p) => ({ ...p, fecha_ingreso: v }))} required
              disabled={!editable} />
          </label>
          <div className="campo">Seguro
            <div className="opciones">
              <label><input type="radio" disabled={!editable} checked={c.modalidad_seguro === 'UNICO'} onChange={() => setC((p) => ({ ...p, modalidad_seguro: 'UNICO' }))} /> Pago único</label>
              <label><input type="radio" disabled={!editable} checked={c.modalidad_seguro === 'CUOTAS'} onChange={() => setC((p) => ({ ...p, modalidad_seguro: 'CUOTAS' }))} /> En cuotas</label>
            </div>
          </div>
          {cambiaArancel && (
            <p className="nota">Al guardar, {cuotasPendientes === 0 ? 'no hay cuotas pendientes que cambiar: las próximas se generan'
              : cuotasPendientes === 1 ? 'la cuota pendiente se anula y se vuelve a generar' : `las ${cuotasPendientes} cuotas pendientes se anulan y se vuelven a generar`} con el arancel nuevo. Las cuotas
              pagadas o con pagos parciales no cambian.</p>
          )}
          {avisoIngreso && <p className="nota">Al guardar: {avisoIngreso}</p>}
          {edicion && socio && c.modalidad_seguro !== socio.modalidad_seguro && (
            <p className="nota">Al guardar se reemplazan los cargos del seguro por los de la nueva modalidad. Solo es posible si el
              seguro todavía no tiene pagos (si se cobró por error, primero anulá el cobro).</p>
          )}
        </fieldset>
        {!edicion && <p className="nota">Al confirmar el alta se generan automáticamente el seguro y las cuotas desde el mes de ingreso hasta el mes actual.</p>}
        {error && <div className="error" role="alert">{error}</div>}
        <div className="acciones">
          <button type="button" className="btn-secundario" onClick={() => navegar(-1)}>Volver <kbd>Esc</kbd></button>
          {edicion && socio && editable && (
            <button type="button" className="btn-secundario peligro" onClick={cambiarEstado}>{socio.activo ? 'Dar de baja' : 'Reactivar'}</button>
          )}
          {edicion && socio && <button type="button" className="btn-secundario" onClick={() => navegar(`/cobros/${socio.id}`)}>Estado de cuenta</button>}
          {editable && <button className="btn-principal" disabled={guardando}>{guardando ? 'GUARDANDO…' : edicion ? 'GUARDAR CAMBIOS' : 'DAR DE ALTA ↵'}</button>}
        </div>
      </form>
      {confirmando && socio && (
        <Confirmacion titulo="¿Guardar los cambios?" textoConfirmar="GUARDAR CAMBIOS" onConfirmar={guardar}
          onCancelar={() => setConfirmando(false)} ocupado={guardando}>
          {cambiaArancel && cuotasPendientes > 0 && arancelNuevo && (
            <>
              <p><strong>Arancel:</strong> {socio.arancel.nombre} ({dinero(socio.arancel.monto)}) → <strong>{arancelNuevo.nombre} ({dinero(arancelNuevo.monto)})</strong></p>
              <p>{cuotasPendientes === 1 ? 'La cuota pendiente se anula' : `Las ${cuotasPendientes} cuotas pendientes se anulan`} y se
                vuelve{cuotasPendientes === 1 ? '' : 'n'} a generar con el arancel nuevo (motivo: «Cambio de arancel»). Las pagadas y
                las que tienen pagos parciales no cambian.</p>
            </>
          )}
          {avisoIngreso && <p><strong>Fecha de ingreso:</strong> {avisoIngreso}</p>}
        </Confirmacion>
      )}
    </section>
  )
}
