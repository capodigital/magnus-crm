'use client'

import { useState } from 'react'

import styles from './sales-preview.module.css'

const steps = [
  { label: 'WhatsApp', icon: 'tabler-brand-whatsapp', action: 'Ver oportunidad' },
  { label: 'Venta', icon: 'tabler-target-arrow', action: 'Ver seguimiento' },
  { label: 'Agenda', icon: 'tabler-calendar-event', action: 'Volver al chat' }
]

export default function SalesPreview() {
  const [step, setStep] = useState(0)

  return (
    <section className={styles.preview} aria-label='Ejemplo interactivo de una venta'>
      <header className={styles.top}>
        <span className={styles.avatar} aria-hidden>
          LS
        </span>
        <div>
          <strong>Lucía Soto</strong>
          <span>Estudio Litoral</span>
        </div>
        <small>Ejemplo</small>
      </header>
      <div className={styles.controls} role='group' aria-label='Explora el proceso de venta'>
        {steps.map(({ label, icon }, index) => (
          <button key={label} type='button' onClick={() => setStep(index)} aria-pressed={step === index}>
            <i className={icon} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <div className={styles.body} aria-live='polite' aria-atomic='true'>
        {step === 0 ? (
          <>
            <p className={styles.bubble}>
              Hola, ¿me envías una propuesta para renovar nuestra tienda online?<time>9:12</time>
            </p>
            <p className={styles.reply}>
              ¡Claro, Lucía! Te la envío hoy. ¿La revisamos mañana a las 10?<time>9:15</time>
            </p>
            <p className={styles.bubble}>
              Perfecto, nos vemos mañana.<time>9:16</time>
            </p>
          </>
        ) : step === 1 ? (
          <div className={styles.record}>
            <span>Oportunidad comercial</span>
            <strong>Rediseño de tienda online</strong>
            <div className={styles.track} aria-hidden>
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className={styles.fields}>
              <div>
                <span>Etapa</span>
                <b>Propuesta</b>
              </div>
              <div>
                <span>Responsable</span>
                <b>Daniel Ruiz</b>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.record}>
            <span>Mañana · 10:00</span>
            <strong>Reunión con Lucía Soto</strong>
            <p>
              Revisar la propuesta de la tienda online y acordar una fecha de entrega con el equipo de Estudio Litoral.
            </p>
          </div>
        )}
      </div>
      <footer className={styles.bottom}>
        <span>Paso {step + 1} de 3</span>
        <button type='button' onClick={() => setStep((step + 1) % steps.length)}>
          {steps[step].action}
          <i className='tabler-arrow-right' aria-hidden />
        </button>
      </footer>
    </section>
  )
}
