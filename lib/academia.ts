/* Barber Höhle Academy — la formación que da Santiago.

   La web sólo la ofrece: no se reserva ni se paga acá. Cada botón abre un
   chat de WhatsApp con Santiago con el mensaje ya escrito, y la inscripción
   se arregla ahí. Los textos y los valores salen del folleto de la academia
   (versión del 10 de diciembre de 2026); si cambian, se cambian en este
   archivo y en ningún otro lado.

   El número es el que publica el folleto. No es el de SANTIAGO_WHATSAPP a
   propósito: ese es el de los comprobantes de seña y vive en Vercel; éste
   es parte del producto, igual que los precios. */
export const ACADEMIA_WHATSAPP = '5491169017754'
export const ACADEMIA_WHATSAPP_VISIBLE = '+54 9 11 6901-7754'

export type PlanAcademia = {
  id: string
  nivel: string
  nombre: string
  precio: string
  /** Lo que acompaña al precio: el valor en pesos, las fechas, la jornada. */
  detalle: string
  descripcion?: string
  incluye: string[]
}

export const PLANES_ACADEMIA: PlanAcademia[] = [
  {
    id: 'online',
    nivel: 'Principiante · Online',
    nombre: 'Curso online grabado',
    precio: 'USD 50',
    detalle: 'ARS $80.000 · acceso 1 mes',
    incluye: [
      '4 videos, uno por módulo',
      'Acceso libre durante 30 días',
      'Consultas directas por mensaje',
      'Certificado Barber Höhle',
    ],
  },
  {
    id: 'inicial',
    nivel: 'Principiante · Belgrano',
    nombre: 'Presencial 1 a 1',
    precio: 'USD 100',
    detalle: '4 fechas en el mes, a coordinar',
    incluye: [
      '4 clases en vivo, mano a mano',
      'Máquinas del estudio incluidas',
      'Fecha 4 completa sobre modelo',
      'Certificado Barber Höhle',
    ],
  },
  {
    id: 'masterclass',
    nivel: 'Avanzado · Sólo presencial',
    nombre: 'Masterclass 1 a 1',
    precio: 'USD 150',
    detalle: '1 jornada de 4 horas',
    descripcion: 'Para barberos con base que buscan pulir detalles, acelerar tiempos y llevar su técnica a otro nivel.',
    incluye: [
      'Visagismo, estructuras y criterio',
      'Técnica fina de fade y tijera',
      'Práctica en vivo sobre modelo',
      'Certificado oficial',
    ],
  },
]

export const MODULOS_ACADEMIA = [
  {
    titulo: 'Introducción, visagismo y estructuras',
    texto: 'Herramientas, higiene, diagnóstico del cabello y lectura del rostro para decidir volúmenes y adaptar cada corte.',
  },
  {
    titulo: 'Corte a tijera y fade',
    texto: 'Secciones, líneas guía, distribución del peso, fade por tonalidades y conexiones limpias entre máquina y tijera.',
  },
  {
    titulo: 'Barba integral y terminaciones',
    texto: 'Perfilado según facciones, trabajo a navaja, detalles finos y criterio para asesorar al cliente.',
  },
  {
    titulo: 'Práctica integral sobre modelo',
    texto: 'Un corte completo de principio a fin sobre modelo real, con Santiago al lado corrigiendo todo el proceso.',
  },
]

/** El chat con Santiago, con el mensaje ya escrito. Sin plan, uno general. */
export function linkAcademia(plan?: PlanAcademia): string {
  const mensaje = plan
    ? `Hola Santi! Vi la Barber Höhle Academy en la web y me interesa el ${plan.nombre} (${plan.precio}). ¿Cómo sigo?`
    : 'Hola Santi! Vi la Barber Höhle Academy en la web y quiero reservar mi lugar. ¿Me pasás info?'
  return `https://wa.me/${ACADEMIA_WHATSAPP}?text=${encodeURIComponent(mensaje)}`
}
