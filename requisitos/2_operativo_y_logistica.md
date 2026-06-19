# Requisitos Operativos y de Logística - Vive Travel

Este documento detalla el comportamiento, reglas de negocio e interfaces asociadas a la logística del viaje, seguimiento de pasajeros y alertas automatizadas.

---

## 1. Datos de Pasajeros y Documentos de Viaje
*   **Acompañantes y Titular**: Se capturan nombre completo, número de cédula o pasaporte y fecha de nacimiento.
*   **Vencimiento de Pasaporte**: No se valida ni se captura la fecha de vencimiento del pasaporte de forma obligatoria.
*   **Edad y Clasificación**: El CRM calcula automáticamente la edad del pasajero a la fecha de inicio del viaje y lo clasifica en: Adulto (12+ años), Niño (2-11 años) o Bebé (menor de 2 años).
*   **Notas de Preferencias**: Campo de texto libre opcional para restricciones médicas, dietas, alergias y preferencias de cama por pasajero.
*   **Gestión de Archivos Adjuntos**: Sección unificada de carga de documentos por reserva, donde la asesora sube archivos (PDF o imágenes) y los etiqueta con categorías (ej. "Cédula - Juan", "Seguro de Viaje", "Tiquetes de Avión", "Voucher de Hotel").
*   **Estado**: APROBADO

## 2. Detalles de Vuelos y Hospedajes
*   **Vuelos (Campos Estructurados)**: Aerolínea, número de vuelo, fecha y hora de salida/regreso, origen y destino.
*   **Hoteles (Campos Estructurados)**: Nombre del hotel, tipo de habitación, régimen de alimentación y fechas de check-in/check-out.
*   **Estado**: APROBADO

## 3. Tareas Logísticas Automáticas y Alertas (Resend)
*   **Generación de Tareas**: Al confirmar una reserva, el sistema crea tareas con vencimientos automáticos para la asesora:
    1.  *Subir Vouchers*: Vence 7 días antes de la fecha de inicio del viaje.
    2.  *Check-in de Vuelo*: Vence el día del inicio del viaje (alertas a las 48h y 24h previas).
    3.  *Llamada de Conformidad*: Vence el día de regreso del viaje para recolectar la retroalimentación del cliente.
*   **Notificaciones Automáticas por Correo (Resend.com)**:
    *   *Expiración de Reserva*: A las 240 horas sin saldo, correo automático al cliente y a la asesora.
    *   *Retiro de Bóveda*: Al solicitar un retiro, correo automático a Jean con los datos de la transferencia.
    *   *Alertas de Viajes*: Correo a la asesora 48 y 24 horas antes del inicio del viaje (para check-in), alerta de viaje en curso, y alerta de check-out/conformidad al regreso.
*   **Estado**: APROBADO
