# Mapa Funcional, Sitemap y Flujo de Datos - Vive Travel CRM/ERP

Este documento sirve como plano de navegación (Sitemap) y mapa de interacciones de datos para coordinar las vistas del frontend con los eventos del backend antes de iniciar la programación.

---

## 1. Mapa del Sitio (Sitemap) y Rutas (Next.js)

La estructura de páginas y rutas se organizará de la siguiente manera:

```
📂 app/
├── 📄 page.tsx                     --> Landing / Login (Google OAuth)
├── 📂 dashboard/
│   └── 📄 page.tsx                 --> Dashboard de entrada (Vista adaptada al Rol)
├── 📂 comercial/
│   ├── 📄 page.tsx                 --> Bandeja de Leads y Prospectos
│   └── 📂 reservas/
│       ├── 📄 page.tsx             --> Listado General de Reservas (Filtros: Confirmada, En Viaje, Expirada...)
│       └── 📂 [id]/
│           └── 📄 page.tsx         --> Ficha de Reserva (Pasajeros, Vuelos, Hoteles, Documentos, Tareas y Comisiones)
├── 📂 proveedores/
│   └── 📄 page.tsx                 --> Directorio de Proveedores e historial de Notas de Crédito
├── 📂 caja/
│   ├── 📄 page.tsx                 --> Libro Mayor (Ledger) y Conciliación de Pagos
│   ├── 📄 opex.tsx                 --> Panel de Gastos Fijos (Plantillas e Instancias mensuales)
│   └── 📄 boveda.tsx               --> Bóveda Histórica de Socios (Saldos y solicitudes de retiro)
├── 📂 cierre-mes/
│   └── 📄 page.tsx                 --> Control del Cierre Mensual ("Freno de Mano") y Dispersión
└── 📂 asistente-ia/
    └── 📄 page.tsx                 --> Panel del Chatbot de IA (Gemini 1.5 Flash)
```

---

## 2. Matriz de Accesos y Permisos por Ruta

| Ruta (`/`) | Administrador Maestro | Socio Operativo (Jean) | Socio Mayoritario (Luis) | Asesora Comercial |
| :--- | :---: | :---: | :---: | :---: |
| `/` (Login) | Acceso | Acceso | Acceso | Acceso |
| `/dashboard` | Acceso (Global) | Acceso (Global) | Acceso (Global) | Acceso (Restringido a sus ventas) |
| `/comercial` | Acceso (Total) | Acceso (Total) | Lectura | Acceso (Solo sus leads) |
| `/comercial/reservas` | Acceso (Total) | Acceso (Total) | Lectura | Acceso (Solo sus reservas) |
| `/comercial/reservas/[id]`| Acceso (Total) | Acceso (Total) | Lectura (Sin costos) | Acceso (Solo si es propietaria, sin costos) |
| `/proveedores` | Acceso (Total) | Acceso (Total) | Lectura | Denegado |
| `/caja` (Libro Mayor) | Acceso (Total) | Acceso (Total) | Lectura | Denegado |
| `/caja/opex` | Acceso (Total) | Acceso (Total) | Lectura | Denegado |
| `/caja/boveda` | Acceso (Total) | Acceso (Total) | Lectura (Solo su saldo) | Denegado |
| `/cierre-mes` | Acceso (Total) | Acceso (Total) | Denegado | Denegado |
| `/asistente-ia` | Acceso (Total) | Acceso (Total) | Acceso (Total) | Acceso (Solo datos comerciales propios) |

---

## 3. Diagrama de Eventos y Encadenamiento de Lógica

Para evitar inconsistencias en el código, a continuación se mapea exactamente qué ocurre en la base de datos cuando se realiza una acción en la UI:

```mermaid
flowchart TD
    subgraph A [Acción en Pantalla]
        A1[Asesora registra Abono de cliente]
        A2[Jean aprueba Abono en Conciliación]
        A3[Asesora completa Tareas Logísticas]
        A4[Jean ejecuta Cierre de Mes]
    end

    subgraph B [Eventos y Cambios de Datos]
        B1[Se crea entrada en ledger en estado pendiente y se guarda PDF]
        B2[Abono pasa a aprobado en Ledger]
        B2 --> B2_1[Se calcula IVA del 19% del margen y se suma a la Bolsa de IVA]
        B2 --> B2_2[Si es primer pago, Reserva pasa a Confirmada y se libera Hito 1 de comisión]
        B3[Tareas logísticas pasan a completadas]
        B3 --> B3_1[Se libera Hito 2 de comisión para pago]
        B4[Se calcula utilidad del mes: Ingresos - Egresos - OpEx Pagado]
        B4 --> B4_1[Se retiene el 15% para el Fondo de Reserva de la Agencia]
        B4 --> B4_2[El 85% restante se divide y se acredita en las Bóvedas de Socios]
        B4 --> B4_3[Se activa el Freno de Mano bloqueando las reservas del nuevo mes]
    end

    A1 --> B1
    A2 --> B2
    A3 --> B3
    A4 --> B4
```

---

## 4. Mapa de Lógica en la Base de Datos (Functions, Triggers & RPC)

La lógica financiera se ejecutará directamente en Supabase (PostgreSQL) para asegurar transacciones inmutables:

1.  **Trigger: `calculate_and_cap_commission`**
    *   *Ejecución*: `BEFORE INSERT OR UPDATE ON bookings`
    *   *Lógica*: Calcula `utilidad = precio_cliente - costos_proveedor - iva_margen`. Valida que `commission_cents <= 0.10 * utilidad`. Si no cumple, aborta y devuelve error.
2.  **Trigger: `track_booking_status_history`**
    *   *Ejecución*: `AFTER UPDATE OF status ON bookings`
    *   *Lógica*: Registra el cambio de estado, quién lo hizo (JWT ID del usuario) y la marca de tiempo en la tabla `booking_status_history`.
3.  **Función RPC: `approve_client_payment(payment_ledger_id)`**
    *   *Ejecución*: Ejecutado por Jean desde `/caja`.
    *   *Lógica*: En una transacción de base de datos única:
        1. Marca el ledger de entrada del abono como reconciliado.
        2. Calcula el IVA proporcional: `monto_abono * (iva_total_reserva / precio_total_viaje)` y crea una transacción interna `client_payment_iva` en el Ledger (restando de la caja libre y sumando a la Bolsa de IVA).
        3. Si es el primer abono aprobado, cambia el estado de la reserva a `confirmada` y crea una transacción `commission_payout` por el 40% (Hito 1) en estado disponible para pago.
4.  **Función RPC: `close_month_and_disperse(target_date)`**
    *   *Ejecución*: Ejecutado por Jean/Maestro desde `/cierre-mes`.
    *   *Lógica*:
        1. Suma todos los `client_payment` (menos el IVA) aprobados del mes.
        2. Resta todos los `provider_payment` y `opex_instances` pagados en el mes.
        3. Resta pérdidas de emergencia (`emergency_loss`).
        4. Del neto resultante (Utilidad Neta):
           * Inserta un registro `reserve_transfer` con el 15% del total al Fondo de Reserva.
           * Del 85% restante: calcula los montos de Luis (50%), Jean (32%) y Tecnología (18%) y actualiza el saldo `vault_balance_cents` en sus respectivos `profiles` e inserta los registros de transferencia en el Ledger.
        5. Actualiza el estado de la configuración global para activar el "Freno de Mano" bloqueando la inserción de transacciones comerciales con fecha posterior.
