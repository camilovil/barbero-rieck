import { NextRequest, NextResponse } from 'next/server'
import { getCatalogo, getSettingsParaEscribir, saveSettings } from '@/lib/googleCalendar'
import {
  HORARIOS_ESPECIALES_BASE,
  SERVICES,
  TIME_SLOTS,
  problemaConHorario,
  problemaConPrecios,
  serviciosDe,
  type HorarioEspecial,
  type HorariosEspeciales,
  type Precios,
} from '@/lib/constants'
import { diaBA } from '@/lib/format'

/* Lo que Santiago cambia desde Ajustes: el precio de cada servicio y el
   horario de días puntuales. Se guarda en el evento de configuración del
   calendario, junto al tope de turnos. La autenticación la resuelve
   proxy.ts, como todo /api/admin. */

/** Sólo los días de hoy en adelante: los pasados no deciden nada. */
function proximos(especiales: HorariosEspeciales): HorariosEspeciales {
  const hoy = diaBA(new Date())
  return Object.fromEntries(
    Object.entries(especiales)
      .filter(([fecha]) => fecha >= hoy)
      .sort(([a], [b]) => a.localeCompare(b)),
  )
}

function respuesta(precios: Precios | undefined, especiales: HorariosEspeciales) {
  return {
    servicios: {
      local: serviciosDe('local', precios),
      domicilio: serviciosDe('domicilio', precios),
    },
    /** Los precios de base, para mostrar cuál era el original. */
    base: SERVICES,
    /** La grilla de siempre, para decir qué es «horario normal». */
    normal: {
      local: { desde: TIME_SLOTS.local[0], hasta: TIME_SLOTS.local[TIME_SLOTS.local.length - 1] },
      domicilio: { desde: TIME_SLOTS.domicilio[0], hasta: TIME_SLOTS.domicilio[TIME_SLOTS.domicilio.length - 1] },
    },
    especiales: proximos(especiales),
  }
}

export async function GET() {
  const { precios, especiales } = await getCatalogo()
  return NextResponse.json(respuesta(precios, especiales))
}

/* Tres operaciones, una por pedido:
     { precios }                       cambia los precios
     { fecha, horario }                pone o reemplaza el horario de un día
     { quitar: fecha }                 devuelve ese día al horario normal */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })
  }

  try {
    if ('precios' in body) {
      const problema = problemaConPrecios(body.precios)
      if (problema) return NextResponse.json({ error: problema }, { status: 400 })

      const actual = await getSettingsParaEscribir()
      const precios = body.precios as Precios
      await saveSettings({ ...actual, precios })
      const especiales = actual.horariosEspeciales ?? HORARIOS_ESPECIALES_BASE
      return NextResponse.json(respuesta(precios, especiales))
    }

    if (typeof body.fecha === 'string' || typeof body.quitar === 'string') {
      const actual = await getSettingsParaEscribir()
      /* La primera vez que se guarda, los días cargados a mano en el código
         pasan a ser parte de la lista: si no, desaparecerían al guardar. */
      const especiales: HorariosEspeciales = { ...(actual.horariosEspeciales ?? HORARIOS_ESPECIALES_BASE) }

      if (typeof body.quitar === 'string') {
        delete especiales[body.quitar]
      } else {
        const fecha = body.fecha as string
        if (fecha < diaBA(new Date())) {
          return NextResponse.json({ error: 'Esa fecha ya pasó' }, { status: 400 })
        }
        const problema = problemaConHorario(fecha, body.horario)
        if (problema) return NextResponse.json({ error: problema }, { status: 400 })
        // Se guarda sólo lo que se conoce: local y domicilio, desde y hasta.
        const h = body.horario as HorarioEspecial
        const limpio: HorarioEspecial = {}
        if (h.local) limpio.local = { desde: h.local.desde, hasta: h.local.hasta }
        if (h.domicilio) limpio.domicilio = { desde: h.domicilio.desde, hasta: h.domicilio.hasta }
        especiales[fecha] = limpio
      }

      const guardar = proximos(especiales)
      await saveSettings({ ...actual, horariosEspeciales: guardar })
      return NextResponse.json(respuesta(actual.precios, guardar))
    }

    return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })
  } catch (err) {
    console.error('[admin/catalogo] error:', err)
    return NextResponse.json({ error: 'No se pudo guardar. Probá de nuevo en un rato.' }, { status: 500 })
  }
}
