import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  SERVICES,
  TIME_SLOTS,
  HORARIOS_ESPECIALES_BASE,
  SERVICES as SERVICIOS_BASE,
  serviciosDe,
  slotsDeFranja,
  problemaConPrecios,
  problemaConHorario,
  slotsDelDia,
  ZONAS,
  DEPOSIT_PERCENT,
  depositAmount,
  motivoParaNoTomarlo,
  zonaDeBarrio,
  viaticoDeBarrio,
} from '../lib/constants.ts'

/* Acá vive la plata. Todo lo que se prueba en este archivo decide cuánto
   se le cobra a alguien, así que se prueba solo — sin navegador, sin
   credenciales y sin tocar el calendario.
   `lib/constants.ts` sólo importa tipos y el formateo de fechas, así que
   corre sin credenciales ni red. */

describe('la seña', () => {
  test('es la mitad del servicio', () => {
    assert.equal(DEPOSIT_PERCENT, 50)
    assert.equal(depositAmount(16000), 8000)
    assert.equal(depositAmount(19000), 9500)
    assert.equal(depositAmount(40000), 20000)
  })

  test('redondea al peso, no deja centavos', () => {
    assert.equal(depositAmount(15001), 7501)
    assert.equal(depositAmount(15003), 7502)
    assert.ok(Number.isInteger(depositAmount(12345)))
  })

  test('sin precio no hay seña', () => {
    assert.equal(depositAmount(0), 0)
  })

  test('nunca supera al servicio', () => {
    for (const lista of Object.values(SERVICES)) {
      for (const s of lista) {
        assert.ok(
          depositAmount(s.price) < s.price,
          `la seña de "${s.name}" no puede ser igual o mayor al servicio`,
        )
      }
    }
  })
})

describe('los viáticos por zona', () => {
  test('un barrio de la banda cero no paga traslado', () => {
    assert.equal(viaticoDeBarrio('Belgrano'), 0)
    assert.equal(viaticoDeBarrio('Núñez'), 0)
  })

  test('Palermo va sin viático aunque mida más de 5 km', () => {
    // Decisión de la casa, no de la tabla de distancias.
    assert.equal(viaticoDeBarrio('Palermo'), 0)
    assert.equal(zonaDeBarrio('Palermo')?.id, 'z0')
  })

  test('cada banda cobra más que la anterior', () => {
    const cobrables = ZONAS.filter(z => !z.aConvenir)
    for (let i = 1; i < cobrables.length; i++) {
      assert.ok(
        cobrables[i].viatico > cobrables[i - 1].viatico,
        `la banda "${cobrables[i].nombre}" no cobra más que la anterior`,
      )
    }
  })

  test('un barrio que no está en la tabla no inventa un precio', () => {
    assert.equal(viaticoDeBarrio('Ushuaia'), 0)
    assert.equal(zonaDeBarrio('Ushuaia'), null)
  })

  test('sin barrio no hay viático', () => {
    assert.equal(viaticoDeBarrio(null), 0)
    assert.equal(zonaDeBarrio(null), null)
  })

  test('ningún barrio está en dos bandas a la vez', () => {
    // Si estuviera, el precio dependería del orden del arreglo.
    const vistos = new Map<string, string>()
    for (const z of ZONAS) {
      for (const b of z.barrios) {
        const antes = vistos.get(b)
        assert.equal(antes, undefined, `"${b}" está en "${antes}" y también en "${z.nombre}"`)
        vistos.set(b, z.nombre)
      }
    }
  })

  test('ninguna banda quedó vacía', () => {
    for (const z of ZONAS) {
      if (z.aConvenir) continue
      assert.ok(z.barrios.length > 0, `la banda "${z.nombre}" no tiene barrios`)
    }
  })
})

describe('el catálogo', () => {
  test('todo servicio tiene precio y duración usables', () => {
    for (const [donde, lista] of Object.entries(SERVICES)) {
      assert.ok(lista.length > 0, `no hay servicios para "${donde}"`)
      for (const s of lista) {
        assert.ok(s.price > 0, `"${s.name}" no tiene precio`)
        assert.ok(s.duration > 0, `"${s.name}" no tiene duración`)
        assert.ok(s.name.trim().length > 0, 'hay un servicio sin nombre')
      }
    }
  })

  test('no hay dos servicios con el mismo nombre en la misma modalidad', () => {
    /* /api/booking busca el servicio por nombre dentro de la modalidad para
       no creerle el precio al cliente. Si hubiera dos con el mismo nombre,
       `find` se quedaría con el primero y el precio dependería del orden. */
    for (const [donde, lista] of Object.entries(SERVICES)) {
      const nombres = lista.map(s => s.name)
      assert.equal(new Set(nombres).size, nombres.length, `nombres repetidos en "${donde}"`)
    }
  })

  test('los horarios están ordenados y no se repiten', () => {
    for (const [donde, slots] of Object.entries(TIME_SLOTS)) {
      assert.ok(slots.length > 0, `no hay horarios para "${donde}"`)
      assert.equal(new Set(slots).size, slots.length, `horarios repetidos en "${donde}"`)
      const ordenados = [...slots].sort()
      assert.deepEqual(slots, ordenados, `los horarios de "${donde}" no están en orden`)
    }
  })

  test('todo horario tiene forma HH:MM válida', () => {
    for (const slots of Object.values(TIME_SLOTS)) {
      for (const s of slots) {
        assert.match(s, /^([01]\d|2[0-3]):[0-5]\d$/, `"${s}" no es una hora válida`)
      }
    }
  })
})

/* Las reglas de cuándo se puede tomar un turno. Vivían sólo en el calendario
   del navegador, así que un POST a mano metía un turno un domingo o en el
   pasado. Se prueban acá porque son la última palabra: si esto se rompe, el
   agujero vuelve sin que se note. */
describe('cuándo se puede tomar un turno', () => {
  /* Un lunes y un domingo cualesquiera, lejos en el futuro para que no los
     tumbe la regla del pasado. Se construyen en UTC porque es la zona en la
     que se decide el día del evento. */
  const lunes = new Date('2027-03-01T15:00:00.000Z')
  const domingo = new Date('2027-02-28T15:00:00.000Z')

  test('un lunes en un horario de la grilla se puede', () => {
    assert.equal(motivoParaNoTomarlo(lunes, '11:00', 'local'), null)
  })

  test('los domingos no', () => {
    assert.equal(domingo.getUTCDay(), 0)
    assert.equal(motivoParaNoTomarlo(domingo, '11:00', 'local'), 'Los domingos no hay turnos')
  })

  test('un horario que no está en la grilla, tampoco', () => {
    assert.equal(motivoParaNoTomarlo(lunes, '03:00', 'local'), 'Ese horario no existe')
    // 08:30 existe a domicilio pero no en el local: la grilla es por modalidad.
    assert.equal(motivoParaNoTomarlo(lunes, '08:30', 'local'), 'Ese horario no existe')
    assert.equal(motivoParaNoTomarlo(lunes, '08:30', 'domicilio'), null)
  })

  test('el pasado, tampoco', () => {
    const ayer = new Date(Date.now() - 1000 * 60 * 60 * 24)
    // Se busca un día que no caiga domingo, para probar la regla del pasado.
    if (ayer.getUTCDay() === 0) ayer.setUTCDate(ayer.getUTCDate() - 1)
    assert.equal(motivoParaNoTomarlo(ayer, '11:00', 'local'), 'Ese horario ya pasó')
  })

  test('una fecha inválida no explota', () => {
    assert.equal(motivoParaNoTomarlo(new Date('nada'), '11:00', 'local'), 'Esa fecha no existe')
  })
})

/* Los días con horario especial: pisan la grilla sólo ese día. */
describe('horarios especiales', () => {
  test('el 24 y el 31 de diciembre de 2026 van de 7 a 16 en el local', () => {
    for (const ds of ['2026-12-24', '2026-12-31']) {
      const local = slotsDelDia(ds, 'local')
      assert.equal(local[0], '07:00')
      assert.equal(local[local.length - 1], '16:00')
      const dom = slotsDelDia(ds, 'domicilio')
      assert.equal(dom[0], '07:00')
      assert.equal(dom[dom.length - 1], '16:00')
    }
  })

  test('el viernes 18 de diciembre de 2026 sólo hay turnos de 9 a 12', () => {
    assert.deepEqual(slotsDelDia('2026-12-18', 'local'), ['09:00', '09:30', '10:00', '10:30', '11:00'])
    assert.deepEqual(slotsDelDia('2026-12-18', 'domicilio'), ['09:00', '10:00'])
  })

  test('el 23 y el 30 de diciembre de 2026 el local llega hasta las 19', () => {
    for (const ds of ['2026-12-23', '2026-12-30']) {
      const local = slotsDelDia(ds, 'local')
      assert.equal(local[0], TIME_SLOTS.local[0])
      assert.equal(local[local.length - 1], '19:00')
      assert.deepEqual(slotsDelDia(ds, 'domicilio'), TIME_SLOTS.domicilio)
    }
  })

  test('un día cualquiera sigue con la grilla de siempre', () => {
    assert.deepEqual(slotsDelDia('2026-12-22', 'local'), TIME_SLOTS.local)
    assert.deepEqual(slotsDelDia('2026-12-22', 'domicilio'), TIME_SLOTS.domicilio)
  })

  test('las grillas especiales están ordenadas, sin repetidos y con forma HH:MM', () => {
    for (const fecha of Object.keys(HORARIOS_ESPECIALES_BASE)) {
      for (const slots of [slotsDelDia(fecha, 'local'), slotsDelDia(fecha, 'domicilio')]) {
        assert.equal(new Set(slots).size, slots.length)
        assert.deepEqual(slots, [...slots].sort())
        for (const s of slots) assert.match(s, /^([01]\d|2[0-3]):[0-5]\d$/)
      }
    }
  })

  test('el 24 se puede tomar a las 7 y no a las 17', () => {
    const nochebuena = new Date('2026-12-24T12:00:00-03:00')
    const ahora = Date.now
    Date.now = () => new Date('2026-12-01T00:00:00-03:00').getTime()
    try {
      assert.equal(motivoParaNoTomarlo(nochebuena, '07:00', 'local'), null)
      assert.equal(motivoParaNoTomarlo(nochebuena, '17:00', 'local'), 'Ese horario no existe')
      assert.equal(motivoParaNoTomarlo(nochebuena, '16:30', 'local'), 'Ese horario no existe')
    } finally {
      Date.now = ahora
    }
  })
})

/* Lo que Santiago cambia desde Ajustes. Las funciones reciben lo guardado
   como parámetro; acá se prueba que lo guardado pise a la base y que la
   ruta no acepte nada que rompa la reserva o la seña. */
describe('ajustes del panel: horarios', () => {
  test('una franja del local da un turno cada media hora, con las dos puntas', () => {
    assert.deepEqual(slotsDeFranja('local', { desde: '09:00', hasta: '11:00' }), ['09:00', '09:30', '10:00', '10:30', '11:00'])
  })

  test('a domicilio se usan los horarios de siempre que caen adentro, más las puntas', () => {
    assert.deepEqual(slotsDeFranja('domicilio', { desde: '07:00', hasta: '16:00' }),
      ['07:00', '08:30', '10:00', '11:30', '13:00', '14:30', '16:00'])
    assert.deepEqual(slotsDeFranja('domicilio', { desde: '09:00', hasta: '10:00' }), ['09:00', '10:00'])
  })

  test('una franja al revés no da turnos', () => {
    assert.deepEqual(slotsDeFranja('local', { desde: '12:00', hasta: '09:00' }), [])
  })

  test('lo guardado en el panel pisa a la base, y un día que no está queda normal', () => {
    const guardado = { '2027-01-05': { local: { desde: '08:00', hasta: '09:00' } } }
    assert.deepEqual(slotsDelDia('2027-01-05', 'local', guardado), ['08:00', '08:30', '09:00'])
    assert.deepEqual(slotsDelDia('2027-01-05', 'domicilio', guardado), TIME_SLOTS.domicilio)
    // Con lo guardado, los días de base que no están ahí vuelven a lo normal.
    assert.deepEqual(slotsDelDia('2026-12-24', 'local', guardado), TIME_SLOTS.local)
  })

  test('la validación del turno usa el horario guardado', () => {
    const guardado = { '2027-01-05': { local: { desde: '08:00', hasta: '09:00' } } }
    const dia = new Date('2027-01-05T12:00:00-03:00')
    assert.equal(motivoParaNoTomarlo(dia, '08:30', 'local', guardado), null)
    assert.equal(motivoParaNoTomarlo(dia, '11:00', 'local', guardado), 'Ese horario no existe')
  })

  test('se rechaza lo que no se puede guardar', () => {
    const f = { local: { desde: '09:00', hasta: '12:00' } }
    assert.equal(problemaConHorario('2027-01-05', f), null)
    assert.match(problemaConHorario('2027-01-03', f) ?? '', /domingos/)
    assert.match(problemaConHorario('2027-13-40', f) ?? '', /no existe/)
    assert.match(problemaConHorario('2027-01-05', { local: { desde: '12:00', hasta: '09:00' } }) ?? '', /antes que el primero/)
    assert.match(problemaConHorario('2027-01-05', { local: { desde: '09:15', hasta: '12:00' } }) ?? '', /en punto o y media/)
    assert.match(problemaConHorario('2027-01-05', {}) ?? '', /Elegí/)
    assert.match(problemaConHorario('2027-01-05', { sucursal: { desde: '09:00', hasta: '10:00' } }) ?? '', /desconocida/)
  })
})

describe('ajustes del panel: precios', () => {
  test('sin precios guardados rigen los de base', () => {
    assert.deepEqual(serviciosDe('local'), SERVICIOS_BASE.local)
  })

  test('un precio guardado pisa sólo a su servicio', () => {
    const local = serviciosDe('local', { local: { Corte: 25000 } })
    assert.equal(local.find(s => s.name === 'Corte')?.price, 25000)
    assert.equal(local.find(s => s.name === 'Corte y barba')?.price, SERVICIOS_BASE.local[1].price)
    assert.equal(local.find(s => s.name === 'Corte')?.duration, SERVICIOS_BASE.local[0].duration)
  })

  test('un precio guardado roto no se usa', () => {
    const local = serviciosDe('local', { local: { Corte: 0 } })
    assert.equal(local[0].price, SERVICIOS_BASE.local[0].price)
  })

  test('se rechaza lo que dejaría la seña en cero o no existe', () => {
    assert.equal(problemaConPrecios({ local: { Corte: 25000 }, domicilio: { 'Corte (incluye barba)': 50000 } }), null)
    assert.match(problemaConPrecios({ local: { Corte: 0 } }) ?? '', /entre/)
    assert.match(problemaConPrecios({ local: { Corte: 25000.5 } }) ?? '', /entero/)
    assert.match(problemaConPrecios({ local: { Corte: '25000' } }) ?? '', /entero/)
    assert.match(problemaConPrecios({ local: { Tintura: 25000 } }) ?? '', /no es un servicio/)
    assert.match(problemaConPrecios(null) ?? '', /Faltan/)
  })
})
