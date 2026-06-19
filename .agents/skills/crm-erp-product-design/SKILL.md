---
name: crm-erp-product-design
description: Directivas y mejores prácticas para el diseño de producto, UX/UI y flujos de negocio en aplicaciones SaaS, CRM/ERP financieros y de turismo en Colombia.
---

# Skill de Diseño de Producto y CRM/ERP Complejos

Esta skill proporciona principios de diseño de interfaz (UI), experiencia de usuario (UX) y arquitectura funcional para la construcción de sistemas CRM/ERP densos en datos, enfocados en finanzas, operaciones de turismo y asistentes de Inteligencia Artificial.

---

## 1. Principios de UX/UI para Sistemas Denses en Datos

Las aplicaciones tipo ERP/CRM requieren un balance entre densidad de información y legibilidad.

### A. Jerarquía Visual y Tipografía
- **Fuentes Modernas**: Utilizar fuentes geométricas y altamente legibles como **Inter**, **Outfit** o **Plus Jakarta Sans** desde Google Fonts. Evitar las fuentes por defecto del sistema.
- **Tamaños de Letra**:
  - `h1`: 24px - 32px (Títulos principales de dashboard).
  - `h2`: 18px - 22px (Títulos de tarjetas o secciones).
  - `Body`: 14px (Tamaño estándar de lectura).
  - `Caption/Muted`: 12px (Datos de auditoría, fechas, textos secundarios).
- **Contraste**: Garantizar que el contraste del texto sobre fondos oscuros o claros cumpla con las pautas de accesibilidad WCAG AA.

### B. Paleta de Colores y Estética Premium
- **Modo Oscuro Integrado**: Diseñar con soporte de modo oscuro nativo usando grises azulados profundos (`#0B0F19`, `#1E293B`) en lugar de negro puro (`#000000`) para reducir la fatiga visual.
- **Colores de Estado Curados**:
  - *Éxito (Confirmada/Pagado)*: Verdes esmeralda templados (`#10B981` / HSL 160 84% 39%).
  - *Alerta/Pendiente*: Amarillos mostaza (`#F59E0B`) o naranjas cálidos (`#F97316`).
  - *Error/Cancelada*: Rojos quemados (`#EF4444`).
- **Glassmorphism**: Usar efectos de desenfoque de fondo (`backdrop-filter: blur(12px)`) combinados con bordes muy delgados y semi-transparentes (`rgba(255, 255, 255, 0.05)`) en tarjetas flotantes y paneles laterales para dar sensación de profundidad y elegancia tridimensional.

### C. Tablas e Historiales (Data Tables)
- **Alturas y Relleno (Padding)**: Las celdas deben tener un padding vertical moderado (`py-3` o 12px) para permitir escanear decenas de filas sin perderse.
- **Acciones Rápidas**: Evitar menús contextuales pesados. Usar iconos sutiles al pasar el mouse (hover) para acciones comunes (editar, ver soporte, anular).
- **Estados de Carga (Skeleton Loaders)**: Al cargar información financiera o consultar la IA, usar animaciones de tipo "esqueleto" en lugar de spinners genéricos de carga.

---

## 2. Visualización y Control Financiero (UX de Caja)

El manejo de dinero en el ERP debe ser visualmente intuitivo para evitar errores operativos por parte de los administradores.

- **Indicadores de Bolsas Restringidas**: 
  - La **Bolsa de IVA** y el **Fondo de Reserva de la Agencia** deben representarse como "Cuentas Virtuales con Candado" claramente diferenciadas del flujo de caja libre operativo.
  - Usar colores contrastantes para advertir que esos fondos no deben usarse en el cálculo de gastos ordinarios.
- **Desglose de Totales**:
  - Al ver el detalle de una reserva, mostrar siempre la tarjeta de desglose de margen:
    `[Valor Total al Cliente] = [Costos Proveedores] + [Base Gravable de Utilidad] + [IVA 19% del Margen]`.
  - Usar barras de progreso visuales para mostrar qué porcentaje de los abonos del cliente ya se han recaudado y qué porcentaje de ese IVA ya se trasladó a la bolsa.
- **Historiales Inmutables**:
  - Toda transacción en el Libro Mayor (Ledger) debe mostrar el ID de auditoría, quién la registró, la fecha exacta y un enlace al archivo de soporte de Bancolombia.

---

## 3. UX/UI del Chat con Inteligencia Artificial (IA)

El chatbot integrado con Gemini debe sentirse como un asistente inteligente, no como un prompt de consola básico.

- **Panel Desplegable (Chat Drawer)**: Colocar el chat de IA en un panel lateral flotante derecho que se pueda abrir y cerrar desde cualquier pantalla con un atajo de teclado o botón flotante.
- **Estilos de Mensajes**:
  - Mensaje de Usuario: Tarjeta alineada a la derecha, fondo sólido de acento (`indigo` o `violet`).
  - Mensaje de la IA: Tarjeta alineada a la izquierda, fondo sutil integrado con el fondo de la app, con un avatar del asistente.
- **Visualización de Herramientas (Tool Execution)**:
  - Cuando la IA esté llamando a una función del backend (ej. `get_flight_reminders()`), mostrar un micro-indicador animado: *"Consultando cronograma de vuelos..."* para dar transparencia y feedback del proceso.
- **Acceso Restringido**:
  - Si una asesora escribe en el chat algo como *"¿Cuánto es la utilidad de este mes?"*, la IA debe responder con un mensaje pre-diseñado de denegación de permisos elegante: *"Tu perfil de asesora comercial no tiene permisos para consultar información financiera de la agencia. Si necesitas ayuda con tus leads o reservas, pregúntame"*.

---

## 4. Normativa y Contexto de Turismo en Colombia

Mantener siempre en mente estas reglas locales durante el diseño funcional del CRM:
- **Intermediación Turística**: El CRM siempre debe restar el costo del proveedor antes de calcular el IVA y las comisiones.
- **Periodicidad del IVA**: El sistema debe agrupar los saldos acumulados de la Bolsa de IVA en periodos cuatrimestrales (Enero-Abril, Mayo-Agosto, Septiembre-Diciembre) para facilitar la labor de Jean y del contador al momento de declarar el impuesto.
- **Seguimiento TRM**: Aplicar de forma automática el colchón del 3% configurado sobre la TRM oficial consumida de la API nacional en todas las cotizaciones de viajes internacionales.
