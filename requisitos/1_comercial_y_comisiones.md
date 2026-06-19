# Requisitos Comerciales y de Comisiones - Vive Travel

Este documento detalla el comportamiento, reglas de negocio e interfaces asociadas a la gestión comercial, prospectos y comisiones de asesoras.

---

## 1. Captura de Prospectos (Leads)
*   **Campos de Registro**: Nombre completo, teléfono, correo electrónico y canal de adquisición (Facebook, Instagram, TikTok, WhatsApp, etc.).
*   **Freno de Mano**: Durante el bloqueo contable de inicio de mes, las asesoras **sí pueden** capturar nuevos leads en el CRM.
*   **Estado**: APROBADO

## 2. Ventas y Reserva Comercial
*   **Cotizador**: Permite crear cotizaciones personalizadas o basadas en plantillas base. Valida en tiempo real que la comisión no supere el 10% de la utilidad neta.
*   **Estados Comerciales de Reserva**:
    1.  *Cotización (Borrador)*: Creación, sin abonos registrados.
    2.  *Confirmada*: Se recibe el primer abono del cliente.
    3.  *Expirado - Pendiente de Anulación*: Plazo de 240 horas sin saldo vencido.
    4.  *En Viaje*: El cliente se encuentra en las fechas del viaje.
    5.  *Finalizada*: Viaje concluido y tareas logísticas cerradas.
    6.  *Cancelada*: Reserva anulada.
*   **Estado**: APROBADO

## 3. Módulo de Comisiones de Asesoras
*   **Única Asesora**: Cada reserva tiene una única asesora asignada que recibe el 100% de la comisión.
*   **Estructura de Hitos**:
    *   **Hito 1 (40%)**: Se libera para pago cuando la reserva pasa a estado *Confirmada* y el cliente hace su primer abono.
    *   **Hito 2 (60%)**: Se mantiene bloqueado hasta que se cumplan las tareas logísticas obligatorias (vouchers, check-in, retroalimentación).
*   **Tope del 10%**: La comisión configurada nunca podrá superar el 10% de la utilidad real de la reserva.
*   **Cancelación del Viaje**:
    *   *Fuerza Mayor / Cancelación normal*: Si el viaje se cancela, la asesora cobra $0 total. La agencia asume como pérdida operativa el Hito 1 (40%) si ya se pagó. La asesora no debe devolverlo pero pierde el Hito 2 (60%).
    *   *Negligencia Comercial*: Si se cancela por negligencia de la asesora, la agencia descuenta el Hito 1 pagado generando un saldo deudor en sus comisiones futuras.
*   **Ejecución del Pago**: Al completarse las condiciones de liberación, Jean aprueba el pago real desde el listado de comisiones pendientes en el CRM.
*   **Estado**: APROBADO
