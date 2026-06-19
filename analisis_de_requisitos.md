# Auditoría de Requisitos y Propuesta de Diseño - Vive Travel ERP/CRM

Este documento contiene la lista completa de dudas, decisiones de diseño y análisis de negocio para el desarrollo del sistema ERP/CRM de **Vive Travel**. 

Para cada punto, se presenta el desafío y una **sugerencia de solución técnica y de negocio**. Puedes revisar y marcar cada una como **Aprobada** o **Modificada** para dejar constancia histórica y subir este archivo a tu repositorio de Git.

---

## 1. MÓDULO DE COMISIONES (ASESORAS)

### Pregunta 1.1: Cancelación antes de cobrar el Hito 1 (40%)
*   **Desafío**: Si un cliente cancela perdiendo su abono de $500,000 COP antes de completar el 100% de su pago, la asesora aún no ha cobrado el 40% (ya que el Hito 1 exige pago del 100% y aprobación de Jean). La regla dice que se le reajusta la comisión al 50% de la original y se le paga "el 10% restante". En este caso, no ha cobrado nada.
*   **Sugerencia del Desarrollador**: En la base de datos, ante esta cancelación, la comisión total acumulada de la asesora se recalcula al 50% de la original. Dado que el Hito 1 no fue liberado, el CRM liberará ese **50% total de inmediato** en la quincena correspondiente y cerrará el negocio.
*   **Estado**: PENDIENTE

### Pregunta 1.2: Validación del Hito 2 (60%) en el Código
*   **Desafío**: Asegurar que las asesoras cumplan con la logística post-venta (carga de vouchers, confirmación de check-in y llamada de conformidad) antes de liberar el 60% restante.
*   **Sugerencia del Desarrollador**: Implementar restricciones físicas en la base de datos (PostgreSQL). La comisión del Hito 2 tendrá el estado `bloqueada` y el trigger de liquidación prohibirá liberarla hasta que los campos `voucher_url` (archivo cargado), `check_in_confirmed` (boolean = true) y `post_trip_feedback` (texto no vacío) estén validados en el CRM.
*   **Estado**: PENDIENTE

### Pregunta 1.3: Tope de Comisión por Cancelación en Planes Económicos
*   **Desafío**: Si el plan vendido es económico y su comisión es baja, el abono retenido de $500,000 COP cubre el pago de la asesora. Pero si se vende un plan premium de alta comisión y el cliente cancela habiendo abonado solo $500,000 COP, el 50% de la comisión de la asesora podría superar los $500,000 COP, dejando a la agencia en pérdida neta.
*   **Sugerencia del Desarrollador**: Establecer una regla de tope financiero: en caso de cancelación del cliente con pérdida de abono, la comisión total a pagar a la asesora **nunca podrá superar el 80% del valor neto del abono retenido** (es decir, máximo $400,000 COP). Así protegemos la caja de la agencia.
*   **Estado**: PENDIENTE

---

## 2. CIERRE MENSUAL Y DISTRIBUCIÓN DE UTILIDADES

### Pregunta 2.1: El 18% de Tecnología ($I_m$) en Meses de Pérdida (Déficit)
*   **Desafío**: La fórmula de tu 18% de desarrollo es $I_m = \text{Base de Infraestructura} \times 0.18$. Si en un mes el Margen Bruto es inferior a los Gastos Fijos (OpEx), la Base de Infraestructura será negativa.
*   **Sugerencia del Desarrollador**: Para mantener la contabilidad limpia, si la Base de Infraestructura es menor o igual a cero, tu cobro de tecnología ese mes será de **$0 COP**. Este déficit **no se acumula** para el mes siguiente, protegiendo la viabilidad del negocio de los socios y asumiendo el mes de pérdida en tecnología como riesgo de sociedad.
*   **Estado**: PENDIENTE

### Pregunta 2.2: Coeficientes de Distribución del Pozo Neto ($P_n$ - 90%)
*   **Desafío**: Definir la división exacta de las ganancias mensuales netas entre los tres socios.
*   **Sugerencia del Desarrollador**: Crear una tabla de configuración `socios_coefficients` en la base de datos para que estos porcentajes puedan ser modificados por el Administrador (Tú), por defecto parametrizados con los valores acordados (ej. Luis: 40%, Jean: 30%, Tú: 30%).
*   **Estado**: PENDIENTE

### Pregunta 2.3: Alcance del "Freno de Mano" Operativo
*   **Desafío**: El bloqueo operativo del nuevo mes impide que se realicen operaciones si Jean no confirma la dispersión bancaria. Si el bloqueo es absoluto, se podría perder el registro de nuevos prospectos comerciales durante esos días.
*   **Sugerencia del Desarrollador**: El bloqueo debe permitir que las asesoras registren **Nuevos Leads (Fase 1: Captura)** en el CRM para no perder datos de pautas publicitarias, pero bloqueará físicamente en el backend cualquier avance a **Fases 2 en adelante (Cotización, Reserva, Pagos y Conciliaciones)**.
*   **Estado**: PENDIENTE

---

## 3. LA BÓVEDA HISTÓRICA (`boveda_socios`) Y GASTOS EXTRAORDINARIOS

### Pregunta 3.1: Flujo de Retiro de Bóveda (PEPS)
*   **Desafío**: Garantizar que el dinero en la bóveda sea 100% intocable por Jean para gastos operativos, pero permitiendo retiros a los socios.
*   **Sugerencia del Desarrollador**: Crear un módulo de retiro donde el socio solicita un monto. El sistema valida su saldo histórico acumulado (PEPS). Si es válido, genera una **"Orden de Transferencia de Bóveda"** dirigida a Jean. Jean realiza la transferencia real en Bancolombia, ingresa el soporte en el CRM y el sistema debita el saldo de la bóveda del socio.
*   **Estado**: PENDIENTE

### Pregunta 3.2: Distribución de Déficits Extraordinarios (Capa 3 de Emergencia)
*   **Desafío**: Si se activa la Capa 3 y se cobra un déficit operativo de la utilidad neta proyectada del mes vivo de los socios.
*   **Sugerencia del Desarrollador**: El déficit se restará del **Pozo Neto Neto ($P_n$) total antes de dividirse**. De esta forma, el impacto financiero se distribuye de manera automática y proporcional a los coeficientes de participación de cada socio.
*   **Estado**: PENDIENTE

### Pregunta 3.3: Protección de Caja contra el Gasto de Devengos (Pasivos)
*   **Desafío**: Físicamente hay dinero en el banco que pertenece a viajes futuros (pasivos). Si la agencia incurre en un gasto extraordinario gigante, el banco podría gastar ese dinero, generando un hueco financiero.
*   **Sugerencia del Desarrollador**: Implementar una restricción a nivel de base de datos: el sistema calculará en tiempo real:
    $$\text{Caja Disponible Operativa} = \text{Saldo Real del Banco} - \text{Total Ingresos Recibidos por Anticipado (Pasivos)}$$
    El sistema rechazará cualquier egreso extraordinario si la Caja Disponible Operativa es inferior al monto del gasto, impidiendo usar dinero de clientes de meses futuros.
*   **Estado**: PENDIENTE

---

## 4. ADELANTOS OPERATIVOS (FINANCIACIÓN DE CLIENTES)

### Pregunta 4.1: Flexibilidad en el Ultimátum de 10 Días
*   **Desafío**: El vencimiento automático de las reservas a las 240 horas si no se paga el saldo mínimo puede generar quejas si hay demoras de transferencias bancarias interbancarias.
*   **Sugerencia del Desarrollador**: En lugar de anulación automática inmediata, a las 240 horas el sistema cambiará el estado de la reserva a `"Expirado - Pendiente de Anulación"`, liberando el cupo solo cuando la asesora o Jean confirmen que no hay un pago en tránsito en el banco, manteniendo la trazabilidad.
*   **Estado**: PENDIENTE

### Pregunta 4.2: Unidad del Límite de Exposición
*   **Desafío**: El parámetro configurable de "Cupos Máximos Financiados Simultáneos" para planes promocionales.
*   **Sugerencia del Desarrollador**: El límite debe definirse en **monto de dinero total prestado** (Ej: máximo $10,000,000 COP financiados en la calle) y no en número de cupos. Los costos de los proveedores varían drásticamente según el viaje y el riesgo real es el flujo de caja.
*   **Estado**: PENDIENTE

---

## 5. GESTIÓN DE PROVEEDORES Y OTROS

### Pregunta 5.1: Destino del Crédito del Proveedor (`provider_credits`) ante Cancelaciones
*   **Desafío**: Si un viaje se reprograma/cancela y el hotel nos da una nota de crédito, ese saldo va al perfil del proveedor en el CRM. ¿Qué pasa con el cliente?
*   **Sugerencia del Desarrollador**: El saldo del cliente en el CRM se convierte en **"Saldo a Favor del Cliente"** (un pasivo para la agencia). La agencia retiene el crédito físico con el proveedor. Cuando el cliente reserve un nuevo viaje, la asesora podrá pagar la parte correspondiente utilizando la bolsa de crédito del proveedor en el sistema.
*   **Estado**: PENDIENTE

### Pregunta 5.2: Control de TRM e Historial de Divisas (Pérdidas Cambiarias)
*   **Desafío**: Para viajes internacionales cotizados en COP pero pagados en USD/EUR, la variación de la TRM diaria puede arruinar el margen neta.
*   **Sugerencia del Desarrollador**: Integrar un **"Spread de Seguridad TRM"** configurable (Ej: TRM del día + 3%) en el cotizador del CRM. Cuando el cliente pague, se calcula sobre esa TRM. Al pagar al proveedor, la diferencia real en pesos se registrará en una tabla de `diferencias_cambiarias` para auditoría de ganancias/pérdidas por divisa.
*   **Estado**: PENDIENTE

### Pregunta 5.3: Comisiones de Retorno de Hoteles (Recaudación Post-Viaje)
*   **Desafío**: Hoteles que nos pagan comisión post-viaje. Si no se trackean, ese dinero se puede perder por falta de cobro.
*   **Sugerencia del Desarrollador**: Crear la tabla `provider_commissions_receivable`. Al liquidar un plan, el CRM genera una cuenta por cobrar automática al hotel. Jean tendrá un panel de conciliación para marcar estas comisiones de retorno como "Recibidas" una vez ingresen a Bancolombia.
*   **Estado**: PENDIENTE

---

## 6. SEGURIDAD Y DATOS

### Pregunta 6.1: Seguridad y Acceso (Google Auth + 2FA)
*   **Desafío**: Proteger la app contra accesos no autorizados a cuentas administrativas y de socios.
*   **Sugerencia del Desarrollador**:
    *   **Autenticación**: Usar Google OAuth (cuentas de Google Workspace de la agencia) para el ingreso rápido de las asesoras.
    *   **Seguridad Extra**: Exigir verificación de Dos Factores (2FA por TOTP o PIN de seguridad secundario) de forma obligatoria en el backend para Jean al autorizar dispersiones mensuales, y para los socios al solicitar adelantos o retiros de la Bóveda Histórica.
*   **Estado**: PENDIENTE

### Pregunta 6.2: Visibilidad de Dashboard para Asesoras
*   **Desafío**: Definir qué puede ver el staff de ventas.
*   **Sugerencia del Desarrollador**: Ocultar por completo las tarjetas de utilidad neta de los socios, comisiones de tecnología, gastos fijos totales y balance del Fondo Flotante. Las asesoras solo visualizarán su panel comercial personal de ventas, su histórico de comisiones (40/60) y las tareas de sus clientes.
*   **Estado**: PENDIENTE
