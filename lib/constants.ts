import type { Location, Service } from '@/types/booking'
import { diaBA } from './format.ts'

/* Precios vigentes desde el 2 de diciembre de 2026: Corte $22.000, Corte y
   barba $26.000, domicilio $45.000. Antes (desde el 19 de octubre) eran
   $19.000, $23.000 y $45.000.
   Los turnos ya reservados guardan su precio en el evento del calendario, así
   que Cobros sigue sumando lo que se cobró de verdad. */
export const SERVICES: Record<Location, Service[]> = {
  local: [
    { name: 'Corte', duration: 40, price: 22000 },
    { name: 'Corte y barba', duration: 60, price: 26000 },
  ],
  domicilio: [
    { name: 'Corte (incluye barba)', duration: 120, price: 45000 },
  ],
}

export const TIME_SLOTS: Record<Location, string[]> = {
  local: [
    '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
    '17:00', '17:30', '18:00', '18:30',
  ],
  domicilio: ['08:30', '10:00', '11:30', '13:00', '14:30', '16:00', '17:30', '19:00', '20:00'],
}

export const BLOCKED_SLOTS: string[] = []

/* ─── Precios y horarios que Santiago cambia desde el panel ────────
 *
 * Lo de arriba (SERVICES y TIME_SLOTS) es la base. Desde Ajustes, en el
 * panel, Santiago pisa dos cosas sin tocar código: el precio de cada
 * servicio y el horario de un día puntual. Eso se guarda en el evento de
 * configuración del calendario (ver `getCatalogo` en googleCalendar.ts) y
 * llega a estas funciones como parámetro; las funciones son puras para que
 * se puedan probar y usar igual en el servidor y en el navegador. */

/** De qué hora a qué hora se toman turnos: el primero y el último. */
export type Franja = { desde: string; hasta: string }

/** Un día con otro horario. La modalidad que no aparece sigue normal. */
export type HorarioEspecial = Partial<Record<Location, Franja>>

/** Por fecha, "2026-12-24". */
export type HorariosEspeciales = Record<string, HorarioEspecial>

/** Precio por nombre de servicio, por modalidad. Lo que falta es el de base. */
export type Precios = Partial<Record<Location, Record<string, number>>>

/* Los días especiales que se cargaron a mano antes de que existiera la
   pantalla. Valen mientras Santiago no guarde nada desde el panel: la
   primera vez que guarda, lo guardado pasa a ser la lista entera (y estos
   días aparecen ahí para que los pueda editar o quitar).

   - 18/12: se recibe el hermano de Santiago, sólo de 9 a 12.
   - 23/12 y 30/12: la tarde del local se estira, último turno a las 19.
   - 24/12 y 31/12: de 7 a 17, último turno a las 16. */
export const HORARIOS_ESPECIALES_BASE: HorariosEspeciales = {
  '2026-12-18': { local: { desde: '09:00', hasta: '11:00' }, domicilio: { desde: '09:00', hasta: '10:00' } },
  '2026-12-23': { local: { desde: '11:00', hasta: '19:00' } },
  '2026-12-24': { local: { desde: '07:00', hasta: '16:00' }, domicilio: { desde: '07:00', hasta: '16:00' } },
  '2026-12-30': { local: { desde: '11:00', hasta: '19:00' } },
  '2026-12-31': { local: { desde: '07:00', hasta: '16:00' }, domicilio: { desde: '07:00', hasta: '16:00' } },
}

const aMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const aHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/* Los turnos que salen de una franja.

   En el local, uno cada media hora, como la grilla de siempre.

   A domicilio Santiago viaja y cada turno le ocupa dos horas, así que no se
   inventa una cadencia nueva: se toman los horarios de siempre que caen
   dentro de la franja y se suman las dos puntas. Con 7 a 16 da 7:00, 8:30,
   10:00 … 16:00; con 9 a 10, 9:00 y 10:00 (tomar uno tapa el otro). */
export function slotsDeFranja(location: Location, franja: Franja): string[] {
  const desde = aMin(franja.desde)
  const hasta = aMin(franja.hasta)
  if (!(desde <= hasta)) return []
  if (location === 'local') {
    const out: string[] = []
    for (let m = desde; m <= hasta; m += 30) out.push(aHora(m))
    return out
  }
  const dentro = TIME_SLOTS.domicilio.filter(t => aMin(t) > desde && aMin(t) < hasta)
  return Array.from(new Set([franja.desde, ...dentro, franja.hasta])).sort()
}

/** La grilla de un día puntual ("2026-12-24" o un Date de la agenda). */
export function slotsDelDia(
  dia: string | Date,
  location: Location,
  especiales: HorariosEspeciales = HORARIOS_ESPECIALES_BASE,
): string[] {
  const ds = typeof dia === 'string' ? dia : diaBA(dia)
  const franja = especiales[ds]?.[location]
  return franja ? slotsDeFranja(location, franja) : TIME_SLOTS[location]
}

/** Los servicios de una modalidad con el precio vigente. */
export function serviciosDe(location: Location, precios?: Precios): Service[] {
  return SERVICES[location].map(s => {
    const p = precios?.[location]?.[s.name]
    return typeof p === 'number' && Number.isFinite(p) && p > 0 ? { ...s, price: p } : s
  })
}

/* ─── Lo que se acepta guardar ───
   El panel ya no deja mandar cualquier cosa, pero la ruta es la que decide:
   un precio en cero dejaría la seña en cero y el turno confirmado sin pagar
   (la misma trampa que se cerró en commit 590720f). */
export const PRECIO_MINIMO = 1000
export const PRECIO_MAXIMO = 1_000_000

/** null si los precios están bien; si no, qué está mal, para Santiago. */
export function problemaConPrecios(precios: unknown): string | null {
  if (!precios || typeof precios !== 'object') return 'Faltan los precios'
  for (const [loc, lista] of Object.entries(precios as Record<string, unknown>)) {
    if (loc !== 'local' && loc !== 'domicilio') return 'Modalidad desconocida'
    if (!lista || typeof lista !== 'object') return 'Faltan los precios'
    for (const [nombre, precio] of Object.entries(lista as Record<string, unknown>)) {
      if (!SERVICES[loc].some(s => s.name === nombre)) return `«${nombre}» no es un servicio`
      if (typeof precio !== 'number' || !Number.isInteger(precio)) return `El precio de ${nombre} tiene que ser un número entero`
      if (precio < PRECIO_MINIMO || precio > PRECIO_MAXIMO) {
        return `El precio de ${nombre} tiene que estar entre $${PRECIO_MINIMO.toLocaleString('es-AR')} y $${PRECIO_MAXIMO.toLocaleString('es-AR')}`
      }
    }
  }
  return null
}

const HORA = /^([01]\d|2[0-3]):(00|30)$/

/** null si el horario de ese día se puede guardar; si no, por qué. */
export function problemaConHorario(fecha: string, horario: unknown): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(new Date(`${fecha}T12:00:00-03:00`).getTime())) {
    return 'Esa fecha no existe'
  }
  if (new Date(`${fecha}T12:00:00-03:00`).getUTCDay() === 0) return 'Los domingos no hay turnos'
  if (!horario || typeof horario !== 'object') return 'Falta el horario'
  const entradas = Object.entries(horario as Record<string, unknown>)
  if (entradas.length === 0) return 'Elegí un horario especial para el local o a domicilio'
  for (const [loc, franja] of entradas) {
    if (loc !== 'local' && loc !== 'domicilio') return 'Modalidad desconocida'
    const f = franja as Partial<Franja> | null
    if (!f || typeof f.desde !== 'string' || typeof f.hasta !== 'string' || !HORA.test(f.desde) || !HORA.test(f.hasta)) {
      return 'Los horarios van en punto o y media (por ejemplo 09:00 o 09:30)'
    }
    if (aMin(f.desde) > aMin(f.hasta)) {
      return `${loc === 'local' ? 'En el local' : 'A domicilio'}, el último turno no puede ser antes que el primero`
    }
  }
  return null
}

/* Las reglas de cuándo se puede tomar un turno, del lado del servidor.
   Vivían sólo en el calendario del navegador: los domingos y los días pasados
   se dibujaban deshabilitados y ahí terminaba todo. Un POST a mano —o una
   pestaña abierta desde ayer— metía un turno un domingo a las tres de la
   mañana en la agenda de Santiago. Es la misma clase de agujero que el precio
   que decidía el navegador (commit 590720f): lo que el cliente manda es una
   propuesta, no un permiso.

   El día se mira en hora de Buenos Aires, que es la que hablan la agenda y
   los mails (ver la nota de `diaDeAgenda` en format.ts). Mirarlo en otra zona
   haría que la validación y el evento hablaran de días distintos justo en los
   bordes, que es donde estas cosas fallan.

   Devuelve el motivo del rechazo, ya escrito para el cliente, o null si el
   turno se puede tomar. */
export function motivoParaNoTomarlo(
  date: Date,
  time: string,
  location: Location,
  especiales?: HorariosEspeciales,
): string | null {
  if (Number.isNaN(date.getTime())) return 'Esa fecha no existe'
  const ds = diaBA(date)
  if (!slotsDelDia(ds, location, especiales).includes(time)) return 'Ese horario no existe'

  // El mediodía: preguntar por el día de la semana lejos de los bordes.
  if (new Date(`${ds}T12:00:00-03:00`).getUTCDay() === 0) return 'Los domingos no hay turnos'

  const inicio = new Date(`${ds}T${time}:00-03:00`)
  if (inicio.getTime() < Date.now()) return 'Ese horario ya pasó'

  return null
}

/* ─── Viáticos a domicilio ─────────────────────────────────────────
 *
 * Santiago cobra el traslado cuando tiene que salir de los 5 km del
 * estudio. Los kilómetros NO se miden en cada reserva —eso obliga a
 * geocodificar la dirección y a pagarle a Google— sino que el radio ya
 * está resuelto acá: cada barrio quedó de un lado o del otro cuando se
 * armó esta tabla, y el cliente sólo elige de una lista.
 *
 * Cambiar montos o mover un barrio de zona se hace en este arreglo y en
 * ningún otro lado. Santiago confirmó esta tabla —los montos y los cuatro
 * barrios del límite, uno por uno— el 31 de agosto de 2026. */
export const VIATICO_POR_BANDA = 10000

export type Zona = {
  id: string
  nombre: string
  barrios: string[]
  /** Lo que se suma al total. Cero para lo que entra en los 5 km. */
  viatico: number
  /** Fuera de la grilla: el monto lo arregla Santiago, no la web. */
  aConvenir?: boolean
}

/* Cada barrio cayó en su banda midiendo desde el estudio en línea recta y
   agregando un 25%, que es lo que el callejero le suma a esa recta cuando
   uno maneja de verdad. Es una estimación, no un GPS: los cuatro que
   quedaron pegados al límite —Vicente López 4,9 · Villa Pueyrredón 5,0 ·
   Paternal 5,1 · Palermo 5,7— se le mostraron a Santiago uno por uno, con
   lo que cambiaba en cada caso, y los dejó como estaban.

   Mover un barrio de banda es mover un nombre de un arreglo al otro. */
export const ZONAS: Zona[] = [
  {
    id: 'z0',
    nombre: 'Hasta 5 km · sin viático',
    barrios: [
      'Belgrano', 'Coghlan', 'Núñez', 'Colegiales', 'Saavedra',
      'Villa Ortúzar', 'Villa Urquiza', 'Chacarita', 'Parque Chas',
      'Vicente López',
      /* Palermo mide 5,7 km y por la regla caería en la banda siguiente, pero
         va sin viático por decisión de la casa: es de donde más viene la
         gente y no se le cobra el traslado. */
      'Palermo',
    ],
    viatico: 0,
  },
  {
    id: 'z1',
    nombre: 'De 5 a 10 km',
    barrios: [
      'Villa Pueyrredón', 'Paternal', 'Agronomía', 'Villa Crespo',
      'Villa del Parque', 'Olivos', 'Villa Devoto', 'Caballito', 'Almagro',
      'Recoleta',
    ],
    viatico: VIATICO_POR_BANDA,
  },
  {
    id: 'z2',
    nombre: 'De 10 a 15 km',
    barrios: [
      'Floresta', 'Flores', 'Martínez', 'Boedo', 'Microcentro',
      'San Isidro', 'Puerto Madero', 'Liniers', 'San Telmo', 'Mataderos',
    ],
    viatico: VIATICO_POR_BANDA * 2,
  },
  {
    id: 'z3',
    nombre: 'De 15 a 20 km',
    barrios: ['Barracas', 'La Boca', 'Beccar', 'Villa Lugano', 'San Fernando'],
    viatico: VIATICO_POR_BANDA * 3,
  },
  {
    /* Sin esta salida, el que vive en un barrio que no está en la lista no
       puede reservar. Reserva igual: la seña es sobre el servicio, y el
       traslado se arregla aparte. */
    id: 'fuera',
    nombre: 'Más lejos',
    barrios: ['No está mi barrio'],
    viatico: 0,
    aConvenir: true,
  },
]

/** El barrio que eligió el cliente, con lo que cuesta llegar hasta ahí. */
export function zonaDeBarrio(barrio: string | null): Zona | null {
  if (!barrio) return null
  return ZONAS.find(z => z.barrios.includes(barrio)) ?? null
}

export function viaticoDeBarrio(barrio: string | null): number {
  return zonaDeBarrio(barrio)?.viatico ?? 0
}

export const BARBER_NAME = 'Santiago Rieck'
export const BARBER_ADDRESS = 'Congreso 1865, Belgrano, CABA'

/* La voz de la portada. Va acá y no escrita en el componente porque
   son datos de la casa, como la dirección: el día que Santiago se mude
   o abra los domingos, se cambia en un solo lugar.

   El sistema de diseño trae estas líneas ambientadas en Rosario
   —«ROSARIO · UN SILLÓN», «CENTRO · PICHINCHA · MAR – SÁB»—, que son
   el ejemplo del diseñador y no la casa: el estudio está en Belgrano y
   abre de lunes a sábado. Las versalitas las pone el CSS. */
export const CASA_LEMA = 'Belgrano · un sillón'
export const CASA_KICKER = 'Belgrano · un sillón · turnos de a uno'
export const CASA_META = ['Belgrano', 'CABA', 'Lun – Sáb']

export const INSTAGRAM_HANDLE = '@santii_barber07'
export const INSTAGRAM_URL = 'https://www.instagram.com/santii_barber07'

/* Cómo se nombra cada modalidad en TODA la app: interfaz, mails,
   WhatsApp y la descripción del evento de calendario. Antes cada
   archivo inventaba la suya — "Estudio", "En el local", "En local",
   "Barbería Rieck" — y no coincidían entre sí. */
export const LOCATION_LABELS: Record<Location, string> = {
  local: 'Studio Höhle',
  domicilio: 'A domicilio',
}

// Horas mínimas de anticipación para poder cancelar
export const CANCELLATION_MIN_HOURS = 24

/* Seña: la mitad del servicio, y el rato que le guardamos el horario a quien
   todavía no la pagó. Pasado ese rato el turno se cae y el horario vuelve a
   estar libre — si no, cualquiera que abandone la pantalla de pago se queda
   con el turno para siempre.

   El plazo era de 20 minutos cuando la seña se pagaba con tarjeta y entraba
   sola. Con transferencia el reloj mide otra cosa: el cliente tiene que
   abrir el homebanking, transferir, sacar la captura y mandársela a
   Santiago, y él tiene que verla y confirmar. Veinte minutos hacían que un
   turno pagado se cayera antes de que nadie lo mirara.

   Son 36 y no 24 horas porque el que decide es Santiago, no un webhook: con
   un día justo, el que transfiere a la noche depende de que él mire el
   WhatsApp antes de la misma hora del día siguiente, y si no lo hace se cae
   un turno pagado. Media jornada de más le da margen a él sin regalar el
   horario: lo que se paga a cambio es que una reserva que nadie va a pagar
   tape el horario medio día más. */
export const DEPOSIT_PERCENT = 50
export const DEPOSIT_HOLD_MINUTES = 36 * 60

export function depositAmount(price: number): number {
  return Math.round((price * DEPOSIT_PERCENT) / 100)
}

/* El mismo plazo, dicho para una persona. Existe para que cambiar el número
   de arriba no deje seis pantallas diciendo «20 minutos» cuando ya son
   veinticuatro horas: la constante es una, y el texto sale de ella. */
export const DEPOSIT_HOLD_LABEL: string =
  DEPOSIT_HOLD_MINUTES % 1440 === 0
    ? DEPOSIT_HOLD_MINUTES === 1440
      ? '24 horas'
      : `${DEPOSIT_HOLD_MINUTES / 1440} días`
    : DEPOSIT_HOLD_MINUTES % 60 === 0
      ? `${DEPOSIT_HOLD_MINUTES / 60} horas`
      : `${DEPOSIT_HOLD_MINUTES} minutos`
