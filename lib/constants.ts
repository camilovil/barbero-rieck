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

/* Días con otro horario. Pisan la grilla de TIME_SLOTS sólo ese día y sólo
   para la modalidad que se nombra; la que no aparece sigue con la de siempre.

   24 y 31 de diciembre de 2026: Santiago trabaja de 7 a 17, último turno a
   las 16 (pedido del 13 de diciembre). A domicilio se sigue la cadencia de
   hora y media hacia atrás desde las 8:30, así que arranca a las 7:00 y el
   último sale a las 16:00. */
const NOCHEBUENA_Y_FIN_DE_AÑO: Record<Location, string[]> = {
  local: [
    '07:00', '07:30', '08:00', '08:30', '09:00', '09:30',
    '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
    '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00',
  ],
  domicilio: ['07:00', '08:30', '10:00', '11:30', '13:00', '14:30', '16:00'],
}

/* Viernes 18 de diciembre de 2026: se recibe el hermano de Santiago y sólo
   atiende de 9 a 12 (pedido del 15 de diciembre). Mismo criterio que arriba:
   el último turno del local sale a las 11 y termina a las 12. A domicilio un
   turno ocupa dos horas, así que entran el de las 9 y el de las 10, y tomar
   uno tapa el otro. */
const VIERNES_18_DE_DICIEMBRE: Record<Location, string[]> = {
  local: ['09:00', '09:30', '10:00', '10:30', '11:00'],
  domicilio: ['09:00', '10:00'],
}

/* 23 y 30 de diciembre de 2026: Santiago estira la tarde en el local y el
   último turno sale a las 19 (pedido del 19 de diciembre). La mañana arranca
   como siempre. A domicilio no se toca: su grilla ya llega hasta las 20. */
const VISPERAS_DE_FIESTAS: Partial<Record<Location, string[]>> = {
  local: [...TIME_SLOTS.local, '19:00'],
}

export const HORARIOS_ESPECIALES: Record<string, Partial<Record<Location, string[]>>> = {
  '2026-12-18': VIERNES_18_DE_DICIEMBRE,
  '2026-12-23': VISPERAS_DE_FIESTAS,
  '2026-12-30': VISPERAS_DE_FIESTAS,
  '2026-12-24': NOCHEBUENA_Y_FIN_DE_AÑO,
  '2026-12-31': NOCHEBUENA_Y_FIN_DE_AÑO,
}

/** La grilla de un día puntual ("2026-12-24" o un Date de la agenda). */
export function slotsDelDia(dia: string | Date, location: Location): string[] {
  const ds = typeof dia === 'string' ? dia : diaBA(dia)
  return HORARIOS_ESPECIALES[ds]?.[location] ?? TIME_SLOTS[location]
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
): string | null {
  if (Number.isNaN(date.getTime())) return 'Esa fecha no existe'
  const ds = diaBA(date)
  if (!slotsDelDia(ds, location).includes(time)) return 'Ese horario no existe'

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
