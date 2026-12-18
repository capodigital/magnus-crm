import Link from 'next/link'

import { codes, plans } from '@/lib/billing/plans'
import { publicSite } from '@/configs/publicSite'

import SalesPreview from './SalesPreview'
import styles from './public-site.module.css'

const features = [
  {
    icon: 'tabler-brand-whatsapp',
    title: 'Conversaciones de WhatsApp',
    text: 'Responde desde la bandeja de tu equipo y consulta el historial del cliente antes de escribir.'
  },
  {
    icon: 'tabler-address-book',
    title: 'Una ficha por cliente',
    text: 'Encuentra los datos de contacto, las propuestas y las últimas conversaciones en la misma ficha.'
  },
  {
    icon: 'tabler-target-arrow',
    title: 'Oportunidades de venta',
    text: 'Organiza tus ventas por etapas y comprueba quién se encarga de cada oportunidad.'
  },
  {
    icon: 'tabler-calendar-event',
    title: 'Agenda de seguimiento',
    text: 'Registra lo acordado en cada llamada y programa la próxima reunión o tarea.'
  },
  {
    icon: 'tabler-mail',
    title: 'Campañas por correo',
    text: 'Agrupa a tus contactos por interés y programa correos para quienes aceptaron recibirlos.'
  },
  {
    icon: 'tabler-writing',
    title: 'Propuestas con IA',
    text: 'Convierte tus notas en un primer borrador. Ajusta los detalles y revisa el texto antes de compartirlo.'
  }
] as const

const LandingPage = () => (
  <>
    <script
      type='application/ld+json'
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: publicSite.name,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          url: publicSite.url,
          description: 'Gestión de clientes, oportunidades, conversaciones, campañas y seguimiento comercial.',
          provider: { '@type': 'Organization', name: publicSite.operator, email: publicSite.contactEmail }
        })
      }}
    />
    <main id='contenido'>
      <section className={styles.shell} aria-labelledby='product-title'>
        <div className={styles.hero}>
          <div className={styles.heroCopy}>
            <span className={styles.eyebrowPill}>CRM para equipos comerciales</span>
            <h1 id='product-title' className={styles.heroTitle}>
              De un mensaje
              <span className={styles.heroHighlight}>a una venta.</span>
            </h1>
            <p className={styles.heroText}>
              Con Magnus CRM, tu equipo responde por WhatsApp, prepara propuestas y sabe cuándo volver a contactar a
              cada cliente.
            </p>
            <div className={styles.heroActions}>
              <Link href='/register' className={styles.buttonPrimary}>
                Crear mi cuenta <i className='tabler-arrow-right' aria-hidden />
              </Link>
              <Link href='#funciones' className={styles.buttonSecondary}>
                Ver funciones
              </Link>
            </div>
            <p className={styles.privacyNote}>
              Consulta nuestra <Link href='/privacy-policy'>política de privacidad</Link>.
            </p>
          </div>
          <SalesPreview />
        </div>
      </section>

      <section id='funciones' className={styles.section} aria-labelledby='features-title'>
        <div className={styles.shell}>
          <div className={styles.sectionHeader}>
            <h2 id='features-title' className={styles.sectionTitle}>
              El trabajo de tu equipo, en un solo lugar.
            </h2>
            <p className={styles.sectionText}>
              Desde la primera pregunta hasta la propuesta final, cada persona sabe qué se habló y qué queda por hacer.
            </p>
          </div>
          <div className={styles.featureGrid}>
            {features.map(feature => (
              <article key={feature.title} className={styles.featureCard}>
                <span className={styles.featureIndex} aria-hidden='true'>
                  <i className={feature.icon} />
                </span>
                <h3 className={styles.featureTitle}>{feature.title}</h3>
                <p className={styles.featureText}>{feature.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id='google' className={styles.section} aria-labelledby='google-title'>
        <div className={styles.shell}>
          <div className={styles.sectionHeader}>
            <h2 id='google-title' className={styles.sectionTitle}>
              ¿Qué datos compartes con Magnus?
            </h2>
            <p className={styles.sectionText}>Regístrate con tu correo y contraseña o utiliza tu cuenta de Google.</p>
          </div>
          <div className={styles.conversionPanel}>
            <div className={styles.conversionChecklist}>
              <div className={styles.checkItem}>
                <span className={styles.checkDot} aria-hidden='true'>
                  1
                </span>
                <div>
                  <h3>Google identifica tu cuenta</h3>
                  <p className={styles.sectionText}>
                    Recibimos tu nombre, correo verificado, foto de perfil e identificador de Google para crear o
                    reconocer tu cuenta y permitirte entrar de forma segura. Nunca recibimos tu contraseña de Google.
                  </p>
                </div>
              </div>
              <div className={styles.checkItem}>
                <span className={styles.checkDot} aria-hidden='true'>
                  2
                </span>
                <div>
                  <h3>El acceso se limita a tu identidad</h3>
                  <p className={styles.sectionText}>
                    No solicitamos acceso a Gmail, Google Drive, Calendar ni a tus contactos de Google. Las campañas se
                    envían desde el CRM, sin leer ni enviar mensajes desde tu cuenta de Gmail.
                  </p>
                </div>
              </div>
              <div className={styles.checkItem}>
                <span className={styles.checkDot} aria-hidden='true'>
                  3
                </span>
                <div>
                  <h3>Tú controlas la conexión</h3>
                  <p className={styles.sectionText}>
                    Puedes revocar el acceso desde tu cuenta de Google o solicitar la eliminación de tus datos. Consulta
                    nuestra <Link href='/data-deletion'>guía de eliminación</Link>.
                  </p>
                </div>
              </div>
            </div>
            <aside className={styles.ctaCard}>
              <h3 className={styles.ctaTitle}>IA para tu trabajo comercial</h3>
              <p className={styles.ctaText}>
                La asistencia de Magnus CRM genera texto para propuestas y emails cuando la solicitas. No genera
                imágenes ni utiliza los datos obtenidos del acceso con Google para generar contenido o entrenar modelos.
              </p>
              <p className={styles.ctaText}>
                Lee qué información se procesa y con qué finalidad en la{' '}
                <Link href='/privacy-policy'>política de privacidad</Link>.
              </p>
              <p className={styles.ctaText}>
                ¿Necesitas ayuda? <a href={`mailto:${publicSite.contactEmail}`}>{publicSite.contactEmail}</a>
              </p>
            </aside>
          </div>
        </div>
      </section>
      <section id='planes' className={styles.shell} aria-label='Planes de Magnus CRM'>
        <h2 className={styles.sectionTitle}>Un plan para cada equipo</h2>
        <div className={styles.prices}>
          {codes.map(code => {
            const p = plans[code]

            return (
              <article key={code}>
                <h3>{p.name}</h3>
                <p>
                  <strong>{p.usd} USD</strong> / mes
                  <span className={styles.taxes}>Más impuestos aplicables</span>
                </p>
                <p>
                  {p.users} usuarios · {p.phones} {p.phones === 1 ? 'número' : 'números'} de WhatsApp
                </p>
                <p>
                  Bandeja compartida,{' '}
                  {p.advanced
                    ? 'automatizaciones por etapa e informes completos.'
                    : 'automatizaciones de bienvenida e informes básicos.'}
                </p>
                <Link href='/register' className={styles.buttonPrimary}>
                  Crear mi cuenta
                </Link>
              </article>
            )
          })}
        </div>
        <p className={styles.priceNote}>
          Cuota mensual por empresa con renovación automática. Verás el total en Stripe antes de pagar. Meta factura
          directamente a tu empresa los mensajes de WhatsApp de pago.
        </p>
      </section>
      <section className={styles.shell} aria-label='Empieza con Magnus CRM'>
        <div className={styles.invitation}>
          <div>
            <h2 className={styles.sectionTitle}>Organiza tu próxima venta.</h2>
            <p>Crea el espacio de tu empresa y añade tu primer cliente.</p>
            <Link href='/register' className={styles.buttonSecondary}>
              Crear mi cuenta <i className='tabler-arrow-right' aria-hidden />
            </Link>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src='/images/illustrations/auth/magnus-login.webp' alt='' width={1200} height={1200} loading='lazy' />
        </div>
      </section>
    </main>
  </>
)

export default LandingPage
