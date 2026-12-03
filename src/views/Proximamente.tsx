const MODULOS = {
  profes: { num: '3', titulo: 'Liquidación a profesores', texto: 'Cálculo mensual de lo que corresponde a cada profesor según lo efectivamente cobrado en su categoría. Se desarrolla en la próxima iteración.' },
  caja: { num: '4', titulo: 'Caja diaria', texto: 'Ingresos y egresos del día, cierre y arqueo. Se desarrolla en una iteración posterior.' },
}

export function Proximamente({ modulo }: { modulo: keyof typeof MODULOS }) {
  const m = MODULOS[modulo]
  return (
    <section className="pagina proximamente">
      <div className="dorsal-gigante">{m.num}</div>
      <div>
        <h1>{m.titulo}</h1>
        <p>{m.texto}</p>
        <span className="badge debe">PRÓXIMA ITERACIÓN</span>
      </div>
    </section>
  )
}
