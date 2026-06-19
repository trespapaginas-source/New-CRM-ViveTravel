# Auditoría de Requisitos y Propuesta de Diseño - Vive Travel CRM/ERP

Este archivo sirve como **Índice y Resumen Ejecutivo** de las reglas de negocio, decisiones de diseño y análisis financiero para el CRM/ERP de **Vive Travel**.

Para facilitar el desarrollo técnico, evitar riesgos en la fase de código y mantener una trazabilidad organizada, el documento de requisitos original ha sido modularizado y estructurado de la siguiente manera:

---

## 📂 Directorio de Requisitos y Planos del Sistema

### 1. 💼 [Requisitos Comerciales y de Comisiones](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/1_comercial_y_comisiones.md)
*   *Alcance*: Captura de Leads, Cotizador (Margen 10% límite), Estados de la Reserva, Estructura de Comisiones (Hito 1 40% y Hito 2 60%), y políticas de comisiones ante cancelaciones o negligencia.
*   *Archivo*: [requisitos/1_comercial_y_comisiones.md](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/1_comercial_y_comisiones.md)

### 2. ✈️ [Requisitos Operativos y de Logística](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/2_operativo_y_logistica.md)
*   *Alcance*: Datos de pasajeros (edad y tipo automático), campos de vuelos y hoteles estructurados, carga de vouchers y tiquetes, tareas logísticas automáticas, y envío de notificaciones mediante Resend.com (alertas de check-in 48h/24h antes).
*   *Archivo*: [requisitos/2_operativo_y_logistica.md](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/2_operativo_y_logistica.md)

### 3. 💵 [Requisitos Financieros y de Caja](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/3_financiero_y_caja.md)
*   *Alcance*: Libro Mayor (Ledger) inmutable, conciliación manual de abonos, control de TRM, cálculo y recaudo proporcional de IVA en la **Bolsa de IVA**, retención del **15% para el Fondo de Reserva de la Agencia**, dispersión de dividendos (50/32/18), retiros de Bóveda Histórica, límites de autofinanciamiento ($10M COP) y reembolsos con penalidad.
*   *Archivo*: [requisitos/3_financiero_y_caja.md](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/3_financiero_y_caja.md)

### 4. 🔒 [Requisitos de Seguridad y Roles](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/4_seguridad_y_roles.md)
*   *Alcance*: Google OAuth, perfiles y permisos jerárquicos (Socio Maestro, Socio Operativo, Socio Mayoritario y Asesora), Row Level Security (RLS) en Supabase, y la restricción del chatbot de IA (Gemini 1.5 Flash) para bloquear datos financieros frente al perfil de Asesora.
*   *Archivo*: [requisitos/4_seguridad_y_roles.md](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/4_seguridad_y_roles.md)

### 🗺️ 5. [Mapa Funcional, Sitemap y Flujo de Datos](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/mapa_funcional.md)
*   *Alcance*: Mapa de rutas del proyecto Next.js, matriz de permisos detallada por página, diagrama de flujo de eventos de datos y diseño lógico de triggers, funciones RPC de Supabase y automatizaciones de base de datos.
*   *Archivo*: [requisitos/mapa_funcional.md](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/mapa_funcional.md)

### 💡 6. [Propuesta de Módulos Avanzados y Proactivos](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/5_modulos_proactivos.md)
*   *Alcance*: Módulos proactivos recomendados para la maduración del software: Calendario interactivo de viajes, Centro de Notificaciones In-App, Directorio Histórico de Clientes (perfiles recurrentes), Log de Auditoría inmutable de acciones, y el Módulo de Configuración y administración de roles.
*   *Archivo*: [requisitos/5_modulos_proactivos.md](file:///c:/Users/gatuz/OneDrive/Documentos/New-CRM-ViveTravel/New-CRM-ViveTravel/requisitos/5_modulos_proactivos.md)

---

## 🛠️ Plan de Implementación Técnica Asociado

Para ver el diseño físico de las tablas de base de datos, triggers, funciones RPC de Supabase Y el plan de desarrollo paso a paso, consulta el **[Plan de Implementación](file:///C:/Users/gatuz/.gemini/antigravity-ide/brain/846b3212-7d98-4177-aa2f-fea093b0cc93/implementation_plan.md)** en los artefactos del proyecto.
