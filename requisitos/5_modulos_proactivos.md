# Propuesta de Módulos Avanzados y Proactivos - Vive Travel CRM/ERP

Como constructor y arquitecto del sistema, y basándome en las necesidades de operación de una agencia de viajes financiera moderna, te propongo formalmente la inclusión de los siguientes módulos y funcionalidades clave. 

Estos módulos no fueron solicitados explícitamente en el inicio, pero son **indispensables** para garantizar el control, la seguridad y la facilidad de uso diario:

---

## 1. Módulo de Calendario Interactivo de Operaciones
*   **Por qué es necesario**: El CRM registra fechas de salida, fechas de regreso, check-ins y límites de pago. Ver esto en una lista es difícil; se requiere una visualización en cuadrícula mensual/semanal.
*   **Funcionalidades del Calendario**:
    *   *Filtros Rápidos*: Filtrar por Asesora, por Estado de Reserva o por Tipo de Evento (Salidas, Regresos, Vencimientos de Pago).
    *   *Eventos Visuales*:
        *   **Barras de Viaje**: Bloques de color que muestran la duración del viaje de un cliente (ej. del 20 al 27 de junio, viaje de "Familia Gómez").
        *   **Hitos de Vencimiento**: Icono rojo con la fecha límite para saldar un viaje (las 240 horas de ultimátum).
        *   **Hitos de Logística**: Fechas en las que hay que hacer el check-in (iconos de vuelo).
*   **Visibilidad**: Visible para todos los roles, pero las asesoras solo ven las fechas de sus propios clientes.

---

## 2. Centro de Notificaciones In-App (Alertas en Tiempo Real)
*   **Por qué es necesario**: Depender únicamente de correos de Resend es lento. Los usuarios necesitan una "campana de notificaciones" dentro del sistema que muestre alertas en tiempo real según su rol.
*   **Tipos de Notificaciones Internas**:
    *   **Para Jean (Operativo)**:
        *   *Abono Registrado*: "La Asesora X subió soporte de pago para Reserva Y. Pendiente de conciliar".
        *   *Retiro Solicitado*: "El Socio Luis solicitó un retiro de su Bóveda por valor de $X COP".
        *   *Alerta de OpEx*: "Gasto fijo 'Alquiler Oficina' vence en 3 días".
    *   **Para Asesoras**:
        *   *Pago Aprobado*: "Jean aprobó el abono de $X COP del Cliente Y. Reserva Confirmada".
        *   *Comisión Liberada*: "Hito 1 de comisión para Reserva Y liberado para pago".
        *   *Reserva por Expirar*: "Faltan 24 horas para el vencimiento de la reserva del Cliente Z".
        *   *Recordatorio de Check-in*: "Mañana viaja el Cliente W. Recuerda hacer el check-in de vuelos".

---

## 3. Módulo de Directorio de Clientes Históricos
*   **Por qué es necesario**: Actualmente, los datos del cliente se guardan dentro de cada reserva. Si un cliente viaja 3 veces al año con la agencia, la asesora tendría que digitar sus datos, acompañantes y preferencias de cero cada vez.
*   **Funcionalidades**:
    *   *Ficha de Cliente*: Al registrar un prospecto o reserva, el sistema permite buscar por Cédula/Pasaporte. Si ya existe, autocompleta el nombre, correo, teléfono y sus acompañantes habituales.
    *   *Historial de Viajes*: Una pestaña dentro de la ficha del cliente que muestra todos sus viajes pasados, reservas activas, cotizaciones vigentes y saldo a favor acumulado.
    *   *Preferencias Persistentes*: Almacena de forma permanente si el cliente tiene alergias, requiere silla de ruedas o prefiere camas dobles, cargándolo por defecto en futuras cotizaciones.

---

## 4. Módulo de Registro de Auditoría (Activity Log)
*   **Por qué es necesario**: Como socios y amigos, la confianza es clave, pero ante errores financieros o comerciales es vital saber qué ocurrió en el sistema.
*   **Funcionalidades**:
    *   *Trazabilidad Completa*: Registro inmutable de cada acción relevante en el CRM:
        *   *"Asesora X creó la cotización Y"*
        *   *"Jean aprobó el pago Z con el comprobante bancario [Enlace]"*
        *   *"Maestro modificó el límite de financiamiento global a $12.000.000 COP"*
        *   *"IA Chat respondió consulta financiera de Jean"*
    *   *Pantalla de Logs*: Panel exclusivo para el Administrador Maestro (Tú) y Jean para auditar cualquier acción por fecha, usuario o módulo.

---

## 5. Módulo de Configuración y Panel de Control de Roles
*   **Por qué es necesario**: Necesitamos una interfaz visual para gestionar a los usuarios y ajustar los parámetros del CRM sin tocar el código o la base de datos de Supabase directamente.
*   **Funcionalidades**:
    *   *Gestión de Usuarios*: Crear cuentas para nuevas asesoras, desactivar cuentas (ej. si una asesora sale de la agencia), y resetear contraseñas.
    *   *Configuración Financiera*:
        *   Ajuste del cupo de financiamiento de la agencia (los $10M COP).
        *   Ajuste del colchón de la TRM (por defecto +3%).
        *   Ajuste del porcentaje del Fondo de Reserva de la Agencia (los 15%).
    *   *Gestión de Notificaciones*: Habilitar/deshabilitar correos electrónicos automáticos del sistema.
