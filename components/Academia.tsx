import Image from 'next/image'
import { ACADEMIA_WHATSAPP_VISIBLE, MODULOS_ACADEMIA, PLANES_ACADEMIA, linkAcademia } from '@/lib/academia'
import styles from './Academia.module.css'

/* La academia en la portada. No reserva ni cobra: cada llamado abre
   WhatsApp con Santiago, que es donde se arregla la inscripción. */
export default function Academia() {
  return (
    <section id="academia" className={styles.academia} aria-labelledby="academia-titulo">
      <div className={styles.inner}>
        <div className={styles.intro}>
          <div className={styles.photo}>
            <Image
              src="/academia-santi.webp"
              alt="Santiago Rieck perfilando una barba en el estudio de Belgrano"
              fill
              sizes="(max-width: 639px) 88vw, (max-width: 1023px) 40vw, 420px"
            />
            <span className={styles.photoCaption}>Santiago Rieck — Estudio Belgrano</span>
          </div>

          <div className={styles.introCopy}>
            <p className={styles.label}>Barber Höhle Academy</p>
            <h2 id="academia-titulo" className={styles.title}>
              Aprendé barbería <span>de verdad.</span>
            </h2>
            <p className={styles.lead}>
              Formación para principiantes —online grabado o presencial 1 a 1— y masterclass para
              barberos que ya cortan. Técnica real, práctica directa y certificado incluido.
            </p>

            <ul className={styles.features}>
              <li><b>A tu medida</b><span>Online por 30 días o presencial 1 a 1 en el estudio.</span></li>
              <li><b>Máquinas incluidas</b><span>Practicás con las de Santi o traés tu equipo.</span></li>
              <li><b>Soporte directo</b><span>Dudas y consultas por mensaje en todas las modalidades.</span></li>
            </ul>

            <a className={`btn-cta ${styles.cta}`} href={linkAcademia()} target="_blank" rel="noopener noreferrer">
              Reservar mi lugar por WhatsApp
            </a>
            <p className={styles.ctaNote}>Cupos limitados · Respuesta directa de Santiago · {ACADEMIA_WHATSAPP_VISIBLE}</p>
          </div>
        </div>

        <div className={styles.plansHead}>
          <p className={styles.label}>Modalidades y valores</p>
          <p className={styles.plansNote}>Todas incluyen certificado firmado por Santiago.</p>
        </div>

        <div className={styles.plans}>
          {PLANES_ACADEMIA.map(plan => (
            <article key={plan.id} className={styles.plan}>
              <p className={styles.planLevel}>{plan.nivel}</p>
              <h3>{plan.nombre}</h3>
              <p className={styles.planPrice}>{plan.precio}</p>
              <p className={styles.planDetail}>{plan.detalle}</p>
              {plan.descripcion && <p className={styles.planText}>{plan.descripcion}</p>}
              <ul className={styles.planList}>
                {plan.incluye.map(item => <li key={item}>{item}</li>)}
              </ul>
              <a
                className={styles.planLink}
                href={linkAcademia(plan)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Consultar por WhatsApp por ${plan.nombre}, se abre en una pestaña nueva`}
              >
                Consultar por WhatsApp
              </a>
            </article>
          ))}
        </div>

        <div className={styles.modules}>
          <div className={styles.modulesHead}>
            <p className={styles.label}>Principiantes</p>
            <h3>Mismos 4 módulos, dos formas de cursar.</h3>
            <p>Online con un video por módulo, o presencial con los mismos temas dados en vivo. No incluye color ni tintura.</p>
          </div>
          <ol className={styles.moduleList}>
            {MODULOS_ACADEMIA.map((m, i) => (
              <li key={m.titulo}>
                <span className={styles.moduleNumber}>0{i + 1}</span>
                <div>
                  <b>{m.titulo}</b>
                  <p>{m.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <ol className={styles.steps} aria-label="Cómo inscribirte">
          <li><span>01</span><b>Escribís por WhatsApp</b><p>Elegís online, inicial 1 a 1 o masterclass.</p></li>
          <li><span>02</span><b>Coordinamos fechas o acceso</b><p>Las fechas en el estudio, o el acceso online por 30 días.</p></li>
          <li><span>03</span><b>Arrancás a cortar en serio</b><p>Con soporte por mensaje y certificado al terminar.</p></li>
        </ol>
      </div>
    </section>
  )
}
