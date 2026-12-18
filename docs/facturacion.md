# Facturación de Magnus y consumo de WhatsApp

## Modelo comercial

La suscripción corresponde a la empresa. El propietario contrata una cuota mensual en dólares en Stripe. Cada cliente conecta su propio número y gestiona sus pagos en [Meta](https://business.facebook.com/latest/billing_hub/payment_methods/). La integración no comparte líneas de crédito ni envía consumos, teléfonos o conversaciones a Stripe. Para una empresa existente hay que confirmar quién financia la cuenta de WhatsApp antes de ofrecerle este modelo.

| Plan | USD/mes | Usuarios | Números | Automatización e informe |
|---|---:|---:|---:|---|
| Starter | 29 | 2 | 1 | Alta de contacto y resumen |
| Business | 59 | 5 | 2 | También cambios de etapa, destinos y CSV |
| Pro | 99 | 15 | 5 | También cambios de etapa, destinos y CSV |

Los importes son precios base. Stripe muestra el total con los impuestos aplicables antes del pago. Las tarifas de WhatsApp se pagan por separado a Meta.

Los tres planes incluyen la bandeja compartida. Los usuarios incluyen al propietario y se cuentan todos los números vinculados, incluso en pausa. El límite se comprueba al añadir usuarios, al conectar números, al contratar y al enviar. Si se reduce el plan desde Stripe sin retirar excedentes, Magnus conserva los datos y bloquea los envíos hasta resolver el exceso. Las automatizaciones por etapa son las de correo que ya existen en el CRM.

## Producción en Vercel

La preparación y la activación se hacen por separado. La primera publicación debe conservar `BILLING_ENABLED=false`. Con esta opción se puede verificar el webhook sin ofrecer altas de pago.

1. Comprueba en Stripe que la cuenta real corresponde a Magnus, que admite cobros y que la modalidad de Managed Payments es la elegida. En la raíz, guarda la clave del servidor en `STRIPE_SECRET_KEY` dentro de `.env.stripe.production.local`, excluido de Git. Mantén separadas las claves de prueba. Comprueba que la terminal no tenga variables que sustituyan el archivo. Para preparar el entorno se necesita consultar la cuenta y gestionar productos, precios, configuraciones del portal y destinos de webhook.
2. Ejecuta `npm run stripe:production`. Sin argumentos solo consulta. Indica el identificador de la cuenta y se detiene ante una configuración incompleta. Contrasta el identificador con el de Magnus antes de escribir.
3. Para crear los recursos que falten, usa `npm run stripe:production -- --prepare=acct_…` sustituyendo el identificador. El comando comprueba la cuenta, crea o reutiliza el catálogo mensual y el portal, y registra el destino `https://crm.magnusecosystems.com/api/billing/webhook`. Guarda la configuración en el archivo local sin imprimir los secretos. Si el destino ya existe, guarda su secreto de firma en `STRIPE_WEBHOOK_SECRET` antes de continuar. Los precios nuevos usan [impuestos adicionales](https://docs.stripe.com/api/prices/create) y el comando se detiene si encuentra precios reales incompatibles. Repite la consulta del paso 2 para verificar.
4. En el proyecto `magnus-crm` de Vercel, configura estas variables solo en **Production**. Usa valores sensibles para las dos claves. La clave del servicio necesita gestionar clientes y sesiones de Checkout y del portal, y consultar precios, suscripciones y facturas. Mantén las credenciales fuera de Git y de las variables públicas.

| Variable | Valor para la primera publicación |
|---|---|
| `NEXT_PUBLIC_APP_URL` | `https://crm.magnusecosystems.com` |
| `BILLING_ENABLED`, `ALLOW_TEST_PAYMENTS` | `false` en ambas |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Clave del servidor y firma del destino de producción |
| `STRIPE_PRICE_STARTER_MONTHLY`, `STRIPE_PRICE_BUSINESS_MONTHLY`, `STRIPE_PRICE_PRO_MONTHLY` | Los tres precios de la cuenta real |
| `STRIPE_PORTAL_CONFIGURATION_ID` | Configuración del portal real |

5. Revisa el esquema y las empresas existentes según los pasos de preparación. Publica con las altas desactivadas. Una petición sin firma a la ruta de Stripe debe devolver HTTP 400. Un 503 indica que faltan credenciales o el entorno es incorrecto. Verifica además la entrega firmada en Stripe y su respuesta HTTP 200 antes de activar las altas. Comprueba que los permisos y los planes manuales sean correctos. El comando local no verifica los valores remotos.
6. Una vez autorizada la activación, cambia únicamente `BILLING_ENABLED` a `true` y vuelve a publicar. [Vercel aplica las variables a despliegues nuevos](https://vercel.com/docs/environment-variables). Si hay incidencias, restablece `false` y publica de nuevo. Conserva el webhook para las suscripciones ya contratadas.

## Preparación y despliegue

1. En un entorno de prueba aislado, instala las dependencias, regenera el cliente con `npx prisma generate` y aplica las migraciones antes de servir la nueva versión. Para bases con historial de Prisma al día usa `npm run db:migrate:deploy`. El cambio aditivo está en `prisma/migrations/20261217_direct_billing/migration.sql`. Verifica el historial de la base de destino si se creó con db push. No uses reset en producción.
2. Para reconstruir entregas previas desde los estados de WhatsApp ejecuta `npm run db:backfill:whatsapp-usage` con DATABASE_URL del destino. La variable de entorno tiene prioridad sobre el archivo .env. Se puede repetir. Los estados sin precios se muestran como pendientes de valoración. Ejecuta de nuevo tras el cambio de versión para incluir los estados recibidos durante el despliegue.
3. Mantén BILLING_ENABLED=false durante la preparación. La medición funciona sin Stripe. Revisa **Administración → Suscripciones** antes de activarlo. Marca explícitamente las empresas internas exentas, incluida la de Magnus si procede. El valor heredado META_ONLY significa cuota de CRM exenta. PLATFORM_PLUS_META significa cuota de CRM más consumo que el cliente paga a Meta por separado. Respeta los planes manuales activos y convierte nombres libres al catálogo antes de activar la validación.
4. Usa una cuenta o catálogo específico de Magnus y una base separada por entorno. Guarda en el servidor STRIPE_SECRET_KEY de prueba. Con `npm run stripe:setup -- --test` se crean o reutilizan tres precios y una configuración de portal en el entorno de prueba. En producción el comando explícito es `npm run stripe:setup -- --live` con clave de producción. Estos comandos escriben en Stripe y no crean cargos. No reutilices los precios de Inventario Fácil. Configura los cuatro identificadores impresos en el entorno correspondiente. El portal permite consultar facturas, actualizar el medio de pago, cancelar al final del período y cambiar de precio con prorrateo inmediato.
5. Registra el destino HTTPS `/api/billing/webhook` en Stripe para eventos completos de la cuenta. Selecciona `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed` e `invoice.payment_action_required`. Guarda el secreto de firma del destino en STRIPE_WEBHOOK_SECRET. En local se puede usar Stripe CLI con `stripe listen --all-snapshot --forward-to localhost:3000/api/billing/webhook` y su secreto temporal. Verifica NEXT_PUBLIC_APP_URL con el origen del CRM, sin ruta.
6. En Vercel Production solo se admiten claves reales. En vistas previas aisladas con una base de pruebas se admite `ALLOW_TEST_PAYMENTS=true` para usar una clave de prueba. Las claves reales se rechazan en desarrollo y en vistas previas. En el sitio real sigue la secuencia de verificación y activación de la sección anterior.
7. Prueba como propietario la contratación de cada plan, la vuelta a Facturación, una renovación, un pago fallido, la recuperación, un cambio de precio y la cancelación en el entorno de prueba. Repite una notificación desde Stripe y verifica que el estado coincide. Comprueba que el portal solo muestra la empresa activa. En producción confirma el alta del destino antes de admitir clientes.

### Managed Payments

Checkout respeta la configuración de la cuenta de Stripe. Con [Managed Payments](https://docs.stripe.com/payments/managed-payments) Stripe gestiona los métodos de pago y el texto del formulario. Magnus explica la renovación y el pago separado a Meta antes de la redirección. Al crear productos se utiliza el código de [SaaS para empresas](https://docs.stripe.com/payments/managed-payments/eligibility) `txcd_10103001`. Comprueba la clasificación en los productos existentes y confirma la modalidad de cobro en producción antes del lanzamiento. El comando de preparación conserva los productos ya existentes.

Los precios nuevos usan `tax_behavior=exclusive`. Si un precio existente hereda [la configuración fiscal de la cuenta](https://docs.stripe.com/payments/managed-payments/set-up), la comprobación consulta Stripe Tax y exige el entorno real, estado activo e impuestos adicionales (`exclusive`). En ese caso la clave de preparación necesita permiso de lectura de la configuración de Stripe Tax. Repite `npm run stripe:production` tras cualquier cambio en la configuración fiscal.

Algunos [métodos de pago diferidos](https://docs.stripe.com/billing/subscriptions/overview) pueden activar una suscripción antes del cobro. Para conceder acceso de pago, Magnus exige la suscripción activa y su última factura pagada. Las pruebas gratuitas explícitas mantienen su propio estado.

## Acceso y operaciones

- En **Facturación** los propietarios y administradores gestionan el presupuesto de su empresa. Solo el propietario accede al portal financiero. Los miembros, agentes y lectores no ven las cifras. El superadministrador consulta cualquier empresa en **Administración → Consumo de WhatsApp**, puede establecer su máximo y volver a sincronizar Stripe. Los datos de tarjeta se gestionan en las páginas de pago correspondientes.
- Cada empresa usa su propio cliente de Stripe. El servidor valida precio, moneda, periodicidad, titular, entorno y firma. Solo el webhook firmado o la sincronización con la API de Stripe acreditan la suscripción. Una redirección de éxito no da acceso. Los eventos se deduplican y se vuelve a consultar la suscripción bajo bloqueo para evitar actualizaciones fuera de orden.
- Los pagos vencidos, impagos y cancelaciones efectivas restringen las escrituras de las rutas CRM protegidas y los envíos. La consulta, el acceso a la facturación y la entrada de mensajes continúan. El fin de la renovación programada se respeta hasta su fecha. Deshabilitar nuevas contrataciones no cancela suscripciones ya contratadas en Stripe.
- En cada número, **Consultar Meta** obtiene el estado actual de la cuenta, incluida la incidencia de pago 141006 y la verificación 141010. La conexión inicial también intenta consultarlo. Una consulta sin incidencias no demuestra la titularidad de una tarjeta. Verifica el método en Meta y conserva la fecha de consulta como referencia.

## Medición y protección

Magnus contabiliza una entrega por número e identificador de mensaje. La lectura sirve como confirmación si faltó la entrega. Se usa la clasificación de Meta en el [webhook de estados](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status) y el mercado del destinatario. Los informes usan meses UTC. El CSV contiene agregados, sin destinatarios ni textos de mensajes.

Los importes son estimaciones en diezmilésimas de USD con la [tarifa base de Meta de octubre de 2026](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing). Se conserva la estimación en el historial. Antes del 1 de enero de 2027 revisa especialmente Colombia, India e Indonesia y versiona los precios de src/lib/billing/rates.ts por fecha. No se aplican ajustes de volumen, impuestos, tipo de cambio ni tarifas especiales por IA. El consumo externo, los estados tardíos, las ventanas gratuitas y los husos horarios pueden originar diferencias. Para conciliación prevalece la factura de Meta.

Se aplica el menor de los límites configurados por empresa y plataforma. El campo vacío elimina el límite de quien edita. Cero admite solo respuestas cuyo coste se prevé cero. Los avisos del panel aparecen al llegar al 50, 80, 90 y 100 por ciento. Una reserva bajo bloqueo protege frente a envíos simultáneos durante 24 horas. Los fallos liberan la reserva y la entrega registra la categoría real. Con límite activo, los importes desconocidos frenan nuevos envíos potencialmente de pago hasta su revisión. La previsión considera las primeras mil respuestas de servicio por número y mes, salvo evidencia de cobro. Una plantilla se reserva a tarifa base aunque más tarde pueda resultar gratuita. El límite no controla envíos fuera de Magnus ni garantiza la cifra de la factura.

## Validación

Ejecuta `npm run test:billing` con DATABASE_URL apuntando a una base de pruebas local preparada. Esta prueba usa Stripe simulado y firmas del SDK. Ejecuta también `npm run test:admin`, `npm run test:whatsapp-embedded-signup`, `npm run test:whatsapp-token-vault`, `npx tsc --noEmit` y la compilación de Next.js.

### Ciclo de prueba conectado a Stripe

1. En `.env.stripe.local`, excluido de Git, guarda `STRIPE_SECRET_KEY` del entorno de prueba de Magnus y `STRIPE_SANDBOX_DATABASE_URL` de una base PostgreSQL local aislada con las migraciones aplicadas. Usa `localhost` o `127.0.0.1`. Revisa que el terminal no tenga variables del mismo nombre que las sustituyan.
2. Ejecuta `npm run test:stripe:sandbox` en desarrollo. El comando rechaza claves reales y conserva en Stripe los tres precios mensuales y la configuración del portal para reutilizarlos. Crea una empresa temporal, verifica las sesiones de Checkout de los tres planes y las cierra sin pagar. También comprueba que el propietario puede abrir el portal.
3. En otro cliente de prueba se contrata Starter por API con [métodos de prueba](https://docs.stripe.com/testing). El comando envía dos veces una notificación firmada localmente al controlador de Magnus y verifica una sola alta. Un [reloj de Stripe](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage) permite verificar la renovación, un impago, su recuperación y la baja al final del período. Al terminar, el comando intenta eliminar los datos temporales y avisa si falla la limpieza.
4. Completa la prueba de extremo a extremo desde **Facturación** en un entorno de pruebas con el destino del paso 5 configurado. Termina el pago en el formulario de Stripe, vuelve a Magnus y comprueba en Stripe que el evento llegó al destino con respuesta HTTP 200. Verifica el plan y la fecha de renovación en el CRM. Este recorrido comprueba la redirección del navegador y la entrega externa del webhook, que quedan fuera del guion automático.

Referencias de Stripe para [Checkout](https://docs.stripe.com/api/checkout/sessions/create), [el portal](https://docs.stripe.com/customer-management/integrate-customer-portal) y [los eventos de suscripción](https://docs.stripe.com/billing/subscriptions/webhooks).
