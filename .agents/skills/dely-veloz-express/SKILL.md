---
name: dely-veloz-express
description: Reglas de negocio, identidad visual, arquitectura operativa y estándares de código para el ERP logístico, paquetería y última milla de DELY VELOZ EXPRESS (Juliaca/San Miguel, Azángaro y Lampa — Puno, Perú). Úsala antes de modificar o diseñar cualquier módulo del backend o frontend.
---

# DELY VELOZ EXPRESS — Reglas Corporativas y Técnicas

Aplica estas directrices de forma conjunta con `.agents/skills/frontend-design`, `.agents/skills/web-design-guidelines` y `.agents/skills/vercel-react-best-practices`.

## 1. Identidad Empresarial y Cobertura
- **Razón Social:** Distribuidora & Servicios Delivery Dely Veloz S.A.C.
- **RUC:** `20606383291`
- **Sede Principal:** Pj. Militar 720, San Miguel, Juliaca — Puno, Perú.
- **Sedes Operativas:**
  - `JULIACA` (Sede principal, dividida en 4 sectores por Ubigeo: Cercado / San Miguel, Salida Puno / Taparachi, Salida Cusco / Tambopata, Salida Arequipa / Chilla).
  - `AZANGARO`
  - `LAMPA`

## 2. Reglas de Negocio No Negociables
- **Convenios / Marcas Aliadas (NO "proveedores"):** No existen "proveedores" externos a los que se compra mercadería; existen **CONVENIOS / marcas aliadas** (emprendedores o empresas/tiendas que envían paquetes o lotes para distribuir a sus clientes finales).
- **RUC opcional para Emprendedores:** Al dar de alta o solicitar acceso de Convenio, el RUC (SUNAT) es opcional para emprendedores; nunca usar etiquetas de RENIEC en formularios de empresas/convenios.
- **RENIEC y SUNAT con caché y respaldo manual:** Consultar DNI (RENIEC) y RUC (SUNAT) desde el backend usando caché en MariaDB (`consultas_api_cache`) y timeout seguro, permitiendo siempre digitación manual si la API externa falla.
- **Aislamiento de Portales:**
  - El Portal Público (`/`) usa barra superior estilo Olva Courier (`Personas`, `Emprendedores`, `Corporativo`) sin botón de Intranet en portada.
  - El acceso de Agencia y Flota es privado en `/acceso-agencia`.
  - Cada Convenio/Corporativo (`/portal-convenio`) ve únicamente sus propios pedidos, stock e información de liquidación, nunca la de otros convenios ni la caja global de la empresa.

## 3. Identidad Visual, Ergonomía y Diseño UI/UX
- **Paleta Oficial:**
  - Amarillo Corporativo: `#FACC15` / `#EAB308`
  - Negro Carbón: `#111827` / `#09090B`
  - Rojo Carmesí: `#DC2626`
- **Modo por defecto:** **Modo Claro Ergonómico** (`#F4F5F7` / superficies limpias de alto contraste, barra lateral negro carbón) pensado para jornadas de 8 a 12 horas en agencia, con **botón toggle en el header** para activar/desactivar Modo Oscuro en cualquier momento.
- **Tipografía Tabular:** Usar siempre `tabular-nums` para códigos (`DV-...`), montos en Soles (`S/`), horas, puntos y métricas.
- **Navegación Limpia:** Módulos claros con pestañas internas bien separadas y adaptables a escritorio, tablet y móvil; evitar menús desplegables anidados confusos.
- **Activos de Marca:** Respetar la carpeta `frontend/public/brand/` para logotipos y fotografías reales.

## 4. Flujos Operativos Críticos
- **Almacén y Escáner:** Stock por SKU (disponible, reservado/probable, dañado y bolsas de marca), descuento definitivo al entregar y liberación al anular/devolver; Valijas/Shippers con verificación; Escáner continuo con bloqueo antiduplicados, bloqueo de retroceso de etapas y alerta sonora.
- **Etiquetas y PDFs:** Etiquetas térmicas de `10×10 cm` (`Code128` + `QR`) para impresión directa y descarga PDF; Reportes PDF para convenios en dos formatos: **PDF Normal** y **PDF Súper Detallado** (con escaneos, horas de llamada previa, motivos de incidencia y fotos geolocalizadas).
- **Operaciones y Flota:** Despacho masivo y ajuste de ruta en caliente (añadir, quitar o reasignar con advertencia y motivo obligatorio). Contratados (`FIJO` + comisión adicional en rutas fuera de horario sin alterar sueldo base) vs. Comisionistas (`70/30`), puntos por tarifa y bono clima activable por sede.
- **Ruta Móvil (`/ruta-movil`):** GPS obligatorio activo, llamada previa auditada antes de registrar visita fallida, enlaces a WhatsApp y Maps, límite máximo de 2 visitas antes de devolución, mínimo 2 fotografías geolocalizadas y registro de gastos con comprobante (`COMBUSTIBLE`, `MANTENIMIENTO`, `ALMUERZO`, `OTRO`).
