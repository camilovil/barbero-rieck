'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  PRECIO_MAXIMO,
  PRECIO_MINIMO,
  slotsDeFranja,
  type Franja,
  type HorarioEspecial,
  type HorariosEspeciales,
} from '@/lib/constants'
import type { Location, Service } from '@/types/booking'

/* Ajustes que Santiago maneja solo: el precio de cada servicio y el horario
   de días puntuales (víspera de fiestas, un día que sale temprano). Antes
   había que pedírselo a Camilo por WhatsApp y esperar un deploy.

   Lo guarda /api/admin/catalogo, que valida todo de nuevo: lo que se chequea
   acá es para avisar antes, no para proteger. */

type Catalogo = {
  servicios: Record<Location, Service[]>
  base: Record<Location, Service[]>
  normal: Record<Location, Franja>
  especiales: HorariosEspeciales
}

const MODALIDADES: { key: Location; label: string }[] = [
  { key: 'local', label: 'En el local' },
  { key: 'domicilio', label: 'A domicilio' },
]

/* Las horas que se pueden elegir: en punto y y media, de 6 a 22. Es la misma
   regla que acepta la ruta, así no hay forma de elegir algo que rebote. */
const HORAS = Array.from({ length: (22 - 6) * 2 + 1 }, (_, i) => {
  const m = 6 * 60 + i * 30
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${m % 60 === 0 ? '00' : '30'}`
})

const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())

function fechaLegible(fecha: string, conAño = false): string {
  const s = new Date(`${fecha}T12:00:00-03:00`).toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    weekday: 'long', day: 'numeric', month: 'long', ...(conAño ? { year: 'numeric' } : {}),
  })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const esDomingo = (fecha: string) => new Date(`${fecha}T12:00:00-03:00`).getUTCDay() === 0
const money = (n: number) => `$${n.toLocaleString('es-AR')}`

function resumenFranja(loc: Location, f: Franja): string {
  const n = slotsDeFranja(loc, f).length
  return `${f.desde} a ${f.hasta} · ${n} ${n === 1 ? 'turno' : 'turnos'}`
}

export default function AjustesCatalogo({ avisar }: { avisar: (texto: string, error?: boolean) => void }) {
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null)
  const [errorLectura, setErrorLectura] = useState(false)

  useEffect(() => {
    fetch('/api/admin/catalogo')
      .then(r => { if (!r.ok) throw new Error(); return r.json() })
      .then((c: Catalogo) => setCatalogo(c))
      .catch(() => setErrorLectura(true))
  }, [])

  if (errorLectura) {
    return (
      <section style={{ marginTop: 44 }}>
        <h2 className="rotulo rotulo-rule">Precios y horarios especiales</h2>
        <p className="nota">No se pudieron leer los precios y horarios. Recargá la página antes de cambiarlos.</p>
      </section>
    )
  }

  if (!catalogo) {
    return (
      <section style={{ marginTop: 44 }}>
        <h2 className="rotulo rotulo-rule">Precios</h2>
        <p className="nota">Cargando…</p>
      </section>
    )
  }

  return (
    <>
      {/* La key vuelve a armar el formulario con lo guardado cada vez que
          cambian los precios, sin un efecto que copie estado. */}
      <Precios key={JSON.stringify(catalogo.servicios)} catalogo={catalogo} onGuardado={setCatalogo} avisar={avisar} />
      <Horarios catalogo={catalogo} onGuardado={setCatalogo} avisar={avisar} />
    </>
  )
}

/* ─── Precios ─────────────────────────────────────────────────────── */

function Precios({ catalogo, onGuardado, avisar }: {
  catalogo: Catalogo
  onGuardado: (c: Catalogo) => void
  avisar: (texto: string, error?: boolean) => void
}) {
  /* Lo que se está escribiendo, como texto: un input numérico vacío no es
     cero, es «todavía no puse nada», y no hay que guardarlo así. */
  const inicial = useMemo(() => {
    const out: Record<string, string> = {}
    for (const { key } of MODALIDADES) {
      for (const s of catalogo.servicios[key]) out[`${key}|${s.name}`] = String(s.price)
    }
    return out
  }, [catalogo])
  const [valores, setValores] = useState(inicial)
  const [guardando, setGuardando] = useState(false)

  const cambiados = Object.keys(valores).filter(k => valores[k] !== inicial[k])
  const invalido = Object.entries(valores).find(([, v]) => {
    const n = Number(v)
    return v.trim() === '' || !Number.isInteger(n) || n < PRECIO_MINIMO || n > PRECIO_MAXIMO
  })

  async function guardar() {
    if (invalido || cambiados.length === 0) return
    setGuardando(true)
    const precios: Record<Location, Record<string, number>> = { local: {}, domicilio: {} }
    for (const [k, v] of Object.entries(valores)) {
      const [loc, nombre] = k.split('|') as [Location, string]
      precios[loc][nombre] = Number(v)
    }
    try {
      const res = await fetch('/api/admin/catalogo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ precios }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error)
      onGuardado(data)
      avisar(cambiados.length === 1 ? 'Precio guardado. Ya se ve en la web.' : 'Precios guardados. Ya se ven en la web.')
    } catch (err) {
      avisar((err as Error).message || 'No se pudieron guardar los precios. Probá de nuevo.', true)
    }
    setGuardando(false)
  }

  return (
    <section style={{ marginTop: 44, maxWidth: 560 }}>
      <h2 className="rotulo rotulo-rule">Precios</h2>

      {MODALIDADES.map(({ key, label }) => (
        <div key={key} style={{ marginBottom: 22 }}>
          <div className="rotulo" style={{ marginBottom: 6 }}>{label}</div>
          {catalogo.servicios[key].map(s => {
            const id = `precio-${key}-${s.name}`.replace(/\W+/g, '-')
            const k = `${key}|${s.name}`
            const n = Number(valores[k])
            const mal = valores[k]?.trim() === '' || !Number.isInteger(n) || n < PRECIO_MINIMO || n > PRECIO_MAXIMO
            return (
              <div
                key={s.name}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14,
                  padding: '10px 0', borderBottom: '1px solid var(--border-soft)',
                }}
              >
                <label htmlFor={id} style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 14, color: 'var(--text)' }}>{s.name}</span>
                  <span className="rotulo">{s.duration} min</span>
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <span className="mono" aria-hidden="true" style={{ color: 'var(--text-meta)' }}>$</span>
                  <input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min={PRECIO_MINIMO}
                    max={PRECIO_MAXIMO}
                    step={500}
                    value={valores[k] ?? ''}
                    onChange={e => setValores(v => ({ ...v, [k]: e.target.value }))}
                    aria-invalid={mal || undefined}
                    className="w-input mono"
                    style={{ width: 120, textAlign: 'right' }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      ))}

      <p className="nota" role={invalido ? 'alert' : undefined}>
        {invalido
          ? `Cada precio tiene que ser un número entero entre ${money(PRECIO_MINIMO)} y ${money(PRECIO_MAXIMO)}, sin puntos.`
          : 'Los turnos ya reservados conservan el precio con el que se sacaron. La seña se calcula sola sobre el precio nuevo.'}
      </p>

      <button
        onClick={guardar}
        disabled={guardando || !!invalido || cambiados.length === 0}
        className="btn-outline"
        style={{ width: '100%', marginTop: 16 }}
      >
        {guardando
          ? 'Guardando…'
          : cambiados.length === 0
          ? 'Sin cambios'
          : cambiados.length === 1 ? 'Guardar el precio nuevo' : `Guardar ${cambiados.length} precios nuevos`}
      </button>
    </section>
  )
}

/* ─── Horarios especiales ─────────────────────────────────────────── */

type Modo = 'normal' | 'especial'

function Horarios({ catalogo, onGuardado, avisar }: {
  catalogo: Catalogo
  onGuardado: (c: Catalogo) => void
  avisar: (texto: string, error?: boolean) => void
}) {
  const [fecha, setFecha] = useState('')
  const [modo, setModo] = useState<Record<Location, Modo>>({ local: 'normal', domicilio: 'normal' })
  const [franja, setFranja] = useState<Record<Location, Franja>>(catalogo.normal)
  const [guardando, setGuardando] = useState(false)
  const [quitando, setQuitando] = useState<string | null>(null)

  const yaTiene = fecha ? catalogo.especiales[fecha] : undefined

  /* Al elegir una fecha que ya tiene horario especial, el formulario se
     llena con lo guardado: se viene a corregirlo, no a empezar de cero. */
  function elegirFecha(f: string, desde?: HorarioEspecial) {
    setFecha(f)
    const h = desde ?? catalogo.especiales[f]
    setModo({ local: h?.local ? 'especial' : 'normal', domicilio: h?.domicilio ? 'especial' : 'normal' })
    setFranja({ local: h?.local ?? catalogo.normal.local, domicilio: h?.domicilio ?? catalogo.normal.domicilio })
  }

  const horario: HorarioEspecial = {}
  if (modo.local === 'especial') horario.local = franja.local
  if (modo.domicilio === 'especial') horario.domicilio = franja.domicilio

  const problema = !fecha
    ? null
    : fecha < hoy()
    ? 'Esa fecha ya pasó.'
    : esDomingo(fecha)
    ? 'Los domingos no hay turnos.'
    : Object.keys(horario).length === 0
    ? 'Elegí «Especial» en el local, a domicilio o en los dos.'
    : (Object.entries(horario) as [Location, Franja][]).find(([, f]) => f.desde > f.hasta)
    ? 'El último turno no puede ser antes que el primero.'
    : null

  async function guardar() {
    if (!fecha || problema) return
    setGuardando(true)
    try {
      const res = await fetch('/api/admin/catalogo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fecha, horario }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error)
      onGuardado(data)
      avisar(`Horario del ${fechaLegible(fecha).toLowerCase()} guardado. Ya se ve en la web.`)
      setFecha('')
      setModo({ local: 'normal', domicilio: 'normal' })
    } catch (err) {
      avisar((err as Error).message || 'No se pudo guardar el horario. Probá de nuevo.', true)
    }
    setGuardando(false)
  }

  async function quitar(f: string) {
    if (!window.confirm(`¿Volver el ${fechaLegible(f).toLowerCase()} al horario normal?`)) return
    setQuitando(f)
    try {
      const res = await fetch('/api/admin/catalogo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quitar: f }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error)
      onGuardado(data)
      if (fecha === f) setFecha('')
      avisar(`El ${fechaLegible(f).toLowerCase()} vuelve al horario normal.`)
    } catch (err) {
      avisar((err as Error).message || 'No se pudo quitar. Probá de nuevo.', true)
    }
    setQuitando(null)
  }

  const dias = Object.entries(catalogo.especiales)

  return (
    <section style={{ marginTop: 44, maxWidth: 560 }}>
      <h2 className="rotulo rotulo-rule">Horarios especiales</h2>
      <p className="nota" style={{ marginTop: 0, marginBottom: 16 }}>
        Para un día con otro horario: que arranca antes, que termina más tarde o que sale temprano.
        Para no atender, usá «Bloquear días u horarios».
      </p>

      <label className="field-label" htmlFor="especial-fecha">Día</label>
      <input
        id="especial-fecha"
        type="date"
        value={fecha}
        min={hoy()}
        onChange={e => elegirFecha(e.target.value)}
        className="w-input mono"
      />
      {yaTiene && <p className="nota">Este día ya tiene horario especial. Al guardar, lo reemplazás.</p>}

      {fecha && (
        <div style={{ marginTop: 18 }}>
          {MODALIDADES.map(({ key, label }) => (
            <fieldset key={key} style={{ border: 0, padding: 0, margin: '0 0 18px' }}>
              <legend className="field-label" style={{ padding: 0 }}>{label}</legend>
              <div className="seg" role="group" aria-label={`Horario ${label.toLowerCase()}`}>
                <button
                  type="button"
                  aria-pressed={modo[key] === 'normal'}
                  onClick={() => setModo(m => ({ ...m, [key]: 'normal' }))}
                >
                  Normal · {catalogo.normal[key].desde}–{catalogo.normal[key].hasta}
                </button>
                <button
                  type="button"
                  aria-pressed={modo[key] === 'especial'}
                  onClick={() => setModo(m => ({ ...m, [key]: 'especial' }))}
                >
                  Especial
                </button>
              </div>

              {modo[key] === 'especial' && (
                <>
                  <div style={{ display: 'flex', gap: 14, marginTop: 12 }}>
                    {(['desde', 'hasta'] as const).map(campo => (
                      <div key={campo} style={{ flex: 1, minWidth: 0 }}>
                        <label className="field-label" htmlFor={`${key}-${campo}`}>
                          {campo === 'desde' ? 'Primer turno' : 'Último turno'}
                        </label>
                        <select
                          id={`${key}-${campo}`}
                          value={franja[key][campo]}
                          onChange={e => setFranja(f => ({ ...f, [key]: { ...f[key], [campo]: e.target.value } }))}
                          className="w-input mono"
                        >
                          {HORAS.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                  {franja[key].desde <= franja[key].hasta && (
                    <p className="nota">
                      {key === 'domicilio'
                        ? `Turnos: ${slotsDeFranja(key, franja[key]).join(', ')}. Cada uno ocupa dos horas.`
                        : `${resumenFranja(key, franja[key])}, uno cada media hora.`}
                    </p>
                  )}
                </>
              )}
            </fieldset>
          ))}

          {problema && <p className="nota" role="alert" style={{ color: 'var(--peligro)' }}>{problema}</p>}

          <button
            onClick={guardar}
            disabled={guardando || !!problema}
            className="btn-outline"
            style={{ width: '100%', marginTop: 4 }}
          >
            {guardando ? 'Guardando…' : `Guardar horario del ${fechaLegible(fecha).toLowerCase()}`}
          </button>
        </div>
      )}

      <div style={{ marginTop: 32 }}>
        <div className="rotulo" style={{ color: 'var(--text)', marginBottom: 6 }}>
          Próximos días con horario especial ({dias.length})
        </div>
        {dias.length === 0 ? (
          <p className="nota">Ninguno. Todos los días van con el horario normal.</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {dias.map(([f, h]) => (
              <li
                key={f}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                  padding: '10px 0', borderBottom: '1px solid var(--border-soft)',
                }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13, color: 'var(--text)' }}>{fechaLegible(f)}</span>
                  <span className="rotulo" style={{ display: 'block', marginTop: 3, lineHeight: 1.6 }}>
                    Local {h.local ? `${h.local.desde}–${h.local.hasta}` : 'normal'}
                    {' · '}
                    Domicilio {h.domicilio ? `${h.domicilio.desde}–${h.domicilio.hasta}` : 'normal'}
                  </span>
                </span>
                <span style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button
                    onClick={() => { elegirFecha(f, h); document.getElementById('especial-fecha')?.focus() }}
                    className="btn-ghost"
                    aria-label={`Editar el horario del ${fechaLegible(f).toLowerCase()}`}
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => quitar(f)}
                    disabled={quitando === f}
                    className="btn-ghost"
                    aria-label={`Quitar el horario especial del ${fechaLegible(f).toLowerCase()}`}
                  >
                    {quitando === f ? 'Quitando…' : 'Quitar'}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
