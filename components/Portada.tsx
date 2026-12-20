import Link from 'next/link'
import Image from 'next/image'
import { serviciosDe, TIME_SLOTS } from '@/lib/constants'
import { getCatalogo } from '@/lib/googleCalendar'
import styles from './Portada.module.css'
import SunsetBrand from './SunsetBrand'
import Academia from './Academia'
import { PLANES_ACADEMIA } from '@/lib/academia'

/* Portada de campaña. Precios y horarios vienen del catálogo real;
   todos los llamados a reservar abren el flujo existente. */
/* El precio más bajo de la academia, sacado de los planes para que no
   quede un número viejo acá cuando cambien. */
const PRECIO_DESDE = Math.min(...PLANES_ACADEMIA.map(p => Number(p.precio.replace(/\D/g, ''))))

export default async function Portada() {
  // Los precios vigentes: los que Santiago puso desde el panel, o los de base.
  const { precios } = await getCatalogo()
  const servicios = [
    ...serviciosDe('local', precios).map(s => ({ ...s, donde: 'En el studio' })),
    ...serviciosDe('domicilio', precios).map(s => ({ ...s, donde: 'A domicilio' })),
  ]

  return (
    <main className={styles.home}>
      <section className={styles.hero} aria-labelledby="sunset-titulo">
        <Image className={styles.art} src="/sunset-barbershop.webp" alt="" fill sizes="100vw" preload />
        <div className={styles.scrim} aria-hidden="true" />

        <header className={styles.header}>
          <Link href="/" className={styles.brand} aria-label="Barber Höhle — inicio">
            <SunsetBrand />
          </Link>
          <nav className={styles.nav} aria-label="Navegación principal">
            <a href="#servicios" className={styles.navLink}>Servicios</a>
            <a href="#academia" className={styles.navLink}>Academia</a>
            <a href="#la-casa" className={styles.navLink}>La casa</a>
            <Link href="/reservar" className={styles.navCta}>Pedir turno</Link>
          </nav>
        </header>

        <div className={styles.heroBody}>
          <div className={styles.copy}>
            <h1 id="sunset-titulo" className={styles.title}>
              Nuevo look.<br />Misma<br /><span>esencia.</span>
            </h1>
            <p className={styles.description}>
              Elegí tu horario. Santiago se encarga del corte.
            </p>
            <Link href="/reservar" className={`btn-cta ${styles.cta}`}>
              Reservar mi turno
            </Link>
            <p className={styles.ctaNote}>Sin cuenta. Sin vueltas. A tu estilo.</p>
            <a href="#academia" className={styles.academy}>
              <span className={styles.academyIcon} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 9 12 4 2 9l10 5 10-5Z" />
                  <path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
                  <path d="M22 9v6" />
                </svg>
              </span>
              <span className={styles.academyText}>
                <span className={styles.academyEyebrow}><b>Nuevo</b> Barber Höhle Academy</span>
                <span className={styles.academyTitle}>Aprendé barbería con Santi</span>
                <span className={styles.academyMeta}><span className={styles.academyMetaLong}>Cursos y masterclass · d</span><span className={styles.academyMetaShort}>D</span>esde USD {PRECIO_DESDE}</span>
              </span>
              <span className={styles.academyArrow} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 5v14M6 13l6 6 6-6" />
                </svg>
              </span>
            </a>
          </div>
          <div className={styles.sceneCaption}>
            <span className={styles.sceneLine} aria-hidden="true" />
            <span>Otro clima.<br /><b>La misma casa.</b></span>
          </div>
        </div>

        <div className={styles.heroFoot}>
          <span>Belgrano, Buenos Aires</span>
          <span className={styles.hours}>Lun – Sáb / {TIME_SLOTS.local[0]} – {TIME_SLOTS.local[TIME_SLOTS.local.length - 1]}</span>
          <a href="#servicios">Conocé los servicios</a>
        </div>
      </section>

      <div className={styles.strip} aria-hidden="true">
        <span>Buen corte. Buena vida.</span><span className={styles.stripDivider} /><span>Barber Höhle</span><span className={styles.stripDivider} /><span>Buen corte. Buena vida.</span><span className={styles.stripDivider} /><span>Barber Höhle</span>
      </div>

      <section id="servicios" className={styles.services} aria-labelledby="servicios-titulo">
        <div className={styles.sectionHead}>
          <div>
            <p className={styles.sectionLabel}>Los servicios</p>
            <h2 id="servicios-titulo">Elegí tu próximo look.</h2>
          </div>
          <p>Corte, barba y buena mano.<br />En el studio o donde estés.</p>
        </div>
        <div className={styles.serviceGrid}>
          {servicios.map((servicio, i) => (
            <article className={styles.service} key={`${servicio.donde}-${servicio.name}`}>
              <div className={styles.serviceTop}>
                <span className={styles.serviceNumber}>0{i + 1}</span>
                <span className={styles.serviceLocation}>{servicio.donde}</span>
              </div>
              <h3>{servicio.name}</h3>
              <div className={styles.serviceBottom}>
                <span className={styles.price}>${servicio.price.toLocaleString('es-AR')}</span>
                <span className={styles.duration}>{servicio.duration} min</span>
              </div>
            </article>
          ))}
        </div>
        <div className={styles.servicesFoot}>
          <span>Tu estilo, en buenas manos.</span>
          <Link href="/reservar" className="btn-cta">Elegir mi turno</Link>
        </div>
      </section>

      <Academia />
    </main>
  )
}
