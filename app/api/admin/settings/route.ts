import { NextRequest, NextResponse } from 'next/server'
import { getSettings, getSettingsParaEscribir, saveSettings } from '@/lib/googleCalendar'

// La autenticación la resuelve proxy.ts
export async function GET() {
  const settings = await getSettings()
  return NextResponse.json({ maxDailyBookings: settings.maxDailyBookings })
}

/* Esta ruta guarda sólo el tope. Antes mezclaba el cuerpo entero con lo
   guardado, y ahora en lo guardado también viven precios y horarios: se
   podían pisar sin pasar por las validaciones de /api/admin/catalogo. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const maxDailyBookings = body?.maxDailyBookings
    if (typeof maxDailyBookings !== 'number' || !Number.isInteger(maxDailyBookings) || maxDailyBookings < 1 || maxDailyBookings > 30) {
      return NextResponse.json({ error: 'Valor inválido (1-30)' }, { status: 400 })
    }
    const current = await getSettingsParaEscribir()
    await saveSettings({ ...current, maxDailyBookings })
    return NextResponse.json({ maxDailyBookings })
  } catch (err) {
    console.error('[admin/settings] error:', err)
    return NextResponse.json({ error: 'Error al guardar' }, { status: 500 })
  }
}
