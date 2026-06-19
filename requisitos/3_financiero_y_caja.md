# Requisitos Financieros y de Caja - Vive Travel

Este documento detalla las reglas contables, el libro mayor (Ledger), los fondos protegidos (IVA y Reserva), y los retiros de socios.

---

## 1. Libro Mayor (Ledger) e Inmutabilidad
*   **Sin Borrados**: Ningún registro contable o pago en el Libro Mayor puede ser borrado o modificado. Los errores se corrigen ingresando una transacción compensatoria/reversión que deje constancia de la auditoría.
*   **Conciliación Manual**: Las asesoras suben la imagen o PDF del soporte bancario (Bancolombia) obligatoriamente. El ingreso a caja no se hace efectivo hasta que Jean verifique Bancolombia y apruebe el soporte en el CRM.
*   **Estado**: APROBADO

## 2. Manejo de Moneda y TRM
*   **Contabilidad en COP**: El CRM opera internamente al 100% en COP. Los montos en USD se guardan de referencia y se convierten inmediatamente.
*   **Colchón de Seguridad**: El cotizador aplica un margen de seguridad (TRM del día + 3% configurable).
*   **Diferencias Cambiarias**: Al pagar a proveedores en USD, Jean ingresa los USD y el valor real en COP debitado de Bancolombia. El CRM calcula la diferencia cambiaria real frente a lo cobrado al cliente y la asigna como pérdida o ganancia directa de la reserva.
*   **Estado**: APROBADO

## 3. Control de IVA y Bolsa de IVA
*   **Base de Liquidación**: El IVA del 19% se cobra sobre el **margen de intermediación** (Utilidad Bruta de la reserva: `Precio de Venta - Costo de Proveedores`). El precio final que se le da al cliente ya tiene este IVA incluido de forma implícita.
*   **La Bolsa de IVA**: El CRM tendrá un fondo restrictivo ("Bolsa de IVA") donde se almacenará el IVA cobrado. Este dinero se considera intocable.
*   **Recaudo Proporcional**: Con cada abono parcial que realice el cliente, el CRM calcula el porcentaje que representa del total del viaje, y transfiere de manera proporcional esa misma fracción del IVA total de la reserva a la Bolsa de IVA en tiempo real.
*   **Pago de Impuestos**: Jean registrará en el CRM los egresos de pago de IVA cuatrimestrales a la DIAN, debitando los fondos de esta bolsa.
*   **Estado**: APROBADO

## 4. Fondo de Reserva de la Agencia y Distribución de Utilidades
*   **Retención para Reserva**: Al cerrar el mes, el **15% de la utilidad neta total** se descuenta y se transfiere de manera automática al **Fondo de Reserva de la Agencia** (ahorro corporativo flotante).
*   **Distribución de Utilidades (Dividendos)**: El 85% restante de la utilidad neta se distribuye entre los socios en los siguientes porcentajes:
    *   **Luis**: 50%
    *   **Jean**: 32%
    *   **Socio de Tecnología (Tú)**: 18%
*   **Flujo en Bóveda**: Los dividendos correspondientes a cada socio se acreditan automáticamente en su saldo de la **Bóveda Histórica** en el CRM al momento de cerrar el mes.
*   **Pérdidas de Emergencia**: Se restan de la utilidad general antes de la distribución de dividendos, afectando de forma proporcional (50/32/18).
*   **Estado**: APROBADO

## 5. La Bóveda Histórica y Retiros
*   **Flujo de Retiro**: Cualquier socio solicita el retiro de su saldo disponible. Se genera una orden de transferencia para Jean. Jean realiza el movimiento bancario real, sube el comprobante al CRM y el sistema descuenta el saldo de la cuenta del socio.
*   **Protección de Caja**: El CRM impide registrar gastos de emergencia o retiros si el saldo en el banco libre de obligaciones (restando los cobros de clientes por viajes que aún no se han realizado) queda por debajo del monto solicitado.
*   **Estado**: APROBADO

## 6. Adelantos Operativos (Financiación)
*   **Límite Global**: Cupo de financiamiento de **$10.000.000 COP**, modificable solo por el Administrador Maestro.
*   **Cálculo de Financiamiento**: Para cada reserva activa, la diferencia positiva de `pagos_hechos_a_proveedores - abonos_recibidos_del_cliente` es el financiamiento. El CRM bloquea transacciones de pago a proveedores que excedan el límite global.
*   **Estado**: APROBADO

## 7. Reembolsos a Clientes
*   **Desglose Obligatorio**: La solicitud de reembolso registra el total pagado por el cliente, la penalidad retenida (se queda en caja como ingreso real) y el monto neto a transferir al cliente.
*   **Estado**: APROBADO
