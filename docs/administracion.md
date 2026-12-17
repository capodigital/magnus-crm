# Administración de Magnus CRM

La ruta `/admin` del dominio principal exige una sesión activa con el rol global `SUPER_ADMIN`. El CRM vuelve a consultar el rol en la base de datos. Los roles `ADMIN` y `OWNER` de una empresa solo se aplican en esa empresa.

El botón **Administración** abre el panel global. **Vista de cliente** vuelve al CRM de la misma cuenta. Si tiene acceso a varias empresas activas, el menú del avatar permite cambiar de empresa. La selección se guarda en una cookie de sesión y el servidor la comprueba contra los accesos vigentes. Cambiar de empresa invalida cualquier conexión con Meta que estuviera a medio autorizar.

## Operaciones

- En **Empresas** puedes crear una empresa con un propietario que ya tenga cuenta, renombrarla, suspenderla, archivarla, reactivarla o añadir usuarios existentes. La suspensión y el archivo bloquean el acceso a ese espacio y la entrada de mensajes de WhatsApp. Los datos se conservan.
- En **Usuarios** puedes editar el nombre, suspender o reactivar la cuenta completa, cambiar un rol de empresa o retirar un acceso. Los propietarios y el rol global están protegidos frente a cambios de rol desde el panel.
- En **Suscripciones** puedes registrar el plan, la modalidad de facturación, el estado y la fecha de fin de período. Los datos se ven en **Facturación**. Las empresas gestionadas por Stripe se sincronizan desde el proveedor y no admiten cambios manuales del plan. Consulta [Facturación y consumo](facturacion.md) para la activación y los límites.
- En **WhatsApp** puedes consultar el registro, la calidad y la autorización de cada número. La pausa detiene el envío y la recepción en Magnus y conserva la vinculación en Meta. Los mensajes recibidos durante la pausa no se importan. Cada empresa autoriza su número desde **Configuración → Integraciones → WhatsApp**.

Las escrituras del panel validan la sesión y el origen y registran la cuenta, acción, identificador de destino y fecha en `platform_admin_events` en la misma transacción. Los tokens de WhatsApp y las contraseñas se excluyen de las consultas del panel.

## Instalación y pruebas

La migración aditiva `20261217_platform_admin` requiere el esquema anterior de Magnus. En una base existente revisa primero qué migraciones están aplicadas. Si la migración ya está registrada, no vuelvas a ejecutar su SQL. En una base de desarrollo vacía crea el esquema actual con Prisma.

Con `DATABASE_URL` apuntando a PostgreSQL local de pruebas, ejecuta `npm run test:admin`. El script crea datos temporales y verifica controles de rol, suscripciones, cambios de acceso, registro de acciones y pausas de WhatsApp. Las pruebas de conexión sin llamadas a Meta están en `npm run test:whatsapp-embedded-signup` y `npm run test:whatsapp-token-vault`.
