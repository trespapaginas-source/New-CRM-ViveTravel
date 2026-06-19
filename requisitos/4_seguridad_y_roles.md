# Requisitos de Seguridad y Roles - Vive Travel

Este documento detalla el control de acceso, los perfiles de usuario, la autenticación y las directivas de seguridad para el CRM.

---

## 1. Autenticación y Perfiles
*   **Google OAuth**: Todos los usuarios acceden al CRM mediante inicio de sesión con Google Auth.
*   **Perfiles Jerárquicos (4 Roles)**:
    1.  **Administrador Maestro (Socio de Tecnología - Tú)**: Control total. Configura cupos, plantillas de planes base, aprueba gastos extraordinarios >= $2.000.000 COP y visualiza reportes financieros globales.
    2.  **Socio Operativo Comercial (Jean)**: Registra OpEx, aprueba comisiones de asesoras, registra pagos a proveedores, concilia abonos de clientes y ejecuta gastos extraordinarios < $2.000.000 COP.
    3.  **Socio Mayoritario (Luis)**: Solo lectura financiera. Dashboard de rentabilidad y saldo de Bóveda Histórica personal. No realiza operaciones en el CRM.
    4.  **Asesor / Asesora**: Registra leads, realiza cotizaciones, crea reservas y gestiona documentos. **Vista Restringida** (solo ven sus propios datos).
*   **Estado**: APROBADO

## 2. Row Level Security (RLS) y Seguridad en Base de Datos
*   **RLS Activo**: Todas las tablas de Supabase tienen RLS activado.
*   **Políticas de Asesora**: Las asesoras solo pueden consultar registros en las tablas `bookings`, `booking_passengers`, `booking_flights`, `booking_hotels`, `booking_documents` y `tasks` si la reserva está asignada a su `advisor_id` (su perfil de Supabase).
*   **Políticas de Socios**: Los perfiles de socio (Luis, Jean, Maestro) tienen políticas que permiten la lectura total de datos financieros e históricos.

## 3. Privacidad del Dashboard y Datos del CRM
*   **Ocultamiento de Datos**: Las asesoras comerciales no pueden visualizar la utilidad neta de las reservas, comisiones de tecnología, gastos OpEx globales, saldo del fondo de reserva ni caja disponible.
*   **Seguridad del Asistente de IA (Gemini)**:
    *   La IA utilizará *Function Calling* (herramientas parametrizadas) controladas desde el backend.
    *   El backend inyectará un *System Prompt* según el rol del JWT autenticado de Supabase.
    *   Si el usuario es asesor, el asistente rechazará cualquier consulta sobre utilidades generales de socios, OpEx o caja de la agencia, redirigiendo la conversación exclusivamente a consultas comerciales autorizadas (leads, vuelos, check-ins de sus clientes).
*   **Estado**: APROBADO
