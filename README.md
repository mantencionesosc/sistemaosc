# Mantenciones OSC — App de órdenes de trabajo

App web para registrar las **órdenes de trabajo (OT)** de Mantenciones OSC desde el celular.
La fuente de verdad es una **planilla de Google Sheets** y el backend es **Apps Script**.

**Versión 3.7 (esta versión):** OT con bitácora de gestión de compras (ítems + tiempo) y mano de obra, fotos (antes / durante / después) y cotización en PDF, clientes con solicitantes y ubicaciones, y configuración de valor hora por categoría, recargo general, IVA y datos de la empresa.

**Incluye también (v3.0):** órdenes de compra, facturación con folio SII, registro de pagos y panel de ventas.

---

## Etapas de la OT (v3.2)
La etapa se calcula sola según el avance; ya no hay que elegir Pendiente / En curso / Terminada.

| Etapa | Cuándo |
|---|---|
| **Borrador** | Se guardó con *Guardar borrador*. Puede quedar incompleta (sin título). No se puede cotizar. |
| **Guardada** | Se guardó con *Guardar OT* y aún no tiene cotización vigente o aprobada. |
| **Cotizada** | Tiene una cotización vigente o aprobada. Si la cotización se descarta, vuelve a Guardada. |
| **Consolidada c/OC** | Tiene OC asignada. Queda bloqueada. |
| **Terminada c/F.SII** | Tiene factura registrada. |
| **Anulada** | Botón *Anular OT* al final de la OT (se puede reactivar). |

- La lista de OT siempre abre en **Guardadas**. Cada filtro muestra cuántas OT tiene.
- Arriba de la lista, la tarjeta **Por cotizar** suma las OT guardadas sin cotizar, por cliente (neto y bruto). Los borradores no suman.
- **Respaldo automático:** lo que se escribe en una OT se respalda en el teléfono. Si se corta la señal o se cierra la app sin guardar, al volver a abrir esa OT aparece *Recuperar / Descartar*. El respaldo es solo de ese teléfono.
- **Ubicación:** tiene *Lugar* y *Detalle o nota adicional*. Desde la OT se puede crear (＋) o editar (✏️) la ubicación o el solicitante sin salir.
- **Cantidades:** los ítems de compra y la mano de obra por cantidad tienen botones − / ＋ (de a 1).

## Cálculo

Cada OT tiene dos bloques:

**🛒 Gestión de compras** (uno por OT)
- *Ítems de compra*: tipo (Material, Insumo, Arriendo de herramienta, Flete / transporte, Combustible… editable en Config) · cantidad × costo unitario, **al costo**. Si un ítem se marca como **descartado**, queda anotado pero no suma.
- *Tiempo de gestión*: horas × valor hora de la categoría "Gestión de compras". Mínimo 1 h, de media en media.

**🛠 Mano de obra**, en dos modos:
- *Por horas*: horas × valor hora de la categoría de oficio.
- *Por cantidad*: cantidad × precio unitario (ej: 81,6 m² × $8.000). El precio sale del **Tarifario** (Config) o se escribe a mano, y queda congelado en la línea. Las unidades (m², m lineal, pulgada, unidad, punto…) se editan en Config.

**🧰 Herramientas y equipos (v3.3)** — desgaste como % de la mano de obra de la OT
- *Herramientas menores* (por defecto 5%): viene marcado en cada OT nueva.
- *Equipos mayores* (por defecto 10%): se marca cuando el trabajo lo amerita.
- Los % se configuran en Config → Valores de cobro. Cada OT conserva el % con que se creó. Las OT creadas antes de la 3.3 quedan sin desgaste (se puede marcar a mano).

**Totales (en cadena)**
- Subtotal (costo) = suma de lo incluido + desgaste de herramientas
- Margen de contribución a costos fijos (por defecto 3%, en Config) = Subtotal × %
- Recargo general / utilidad (por defecto 30%, en Config) = (Subtotal + Margen) × %
- Neto = Subtotal + Margen + Recargo · IVA = Neto × 19% · Total = Neto + IVA
- Ejemplo: $100.000 → +3% = $103.000 → +30% = $133.900 neto.

**Ajustar precio de una OT (v3.4):** en el Resumen de la OT, *✎ Ajustar precio de esta OT*. Por **precio objetivo** (escribes el neto pedido y la app calcula el %) o **por porcentaje**. Pide un motivo y la OT queda marcada *Precio ajustado*. La rebaja sale primero del recargo (utilidad); si el precio obliga a bajar del costo + margen, la app avisa que no se cubren los costos fijos completos. Nunca bajo el costo. *Quitar ajuste* vuelve a los % de Config. Después, genera una nueva versión de la cotización.

**Config → 🔎 Revisar OT abiertas (v3.4):** lista las OT en borrador, guardadas o cotizadas cuyos % (margen, recargo o desgaste) no coinciden con Config, con el neto actual → nuevo. Se marcan y se actualizan juntas. Las OT anteriores a la 3.3/3.4 aparecen como "sin margen" / "sin desgaste". Las OT con precio ajustado aparecen aparte y no se marcan solas. Las OT con OC o facturadas no se tocan.

En la **cotización** el recargo no aparece como línea: se reparte proporcionalmente en cada monto, y la suma coincide exactamente con el neto.

Cada línea guarda el valor hora vigente cuando se creó y cada OT guarda el % de recargo con que se creó. Si cambias Config, las OT antiguas no se modifican.

**En la cotización**, la gestión de compras aparece como una sola línea, *"Gestión de compras y materiales"*, salvo los tipos que marques con "Detallar" en cada OT.

## Fotos y cotizaciones
- Las fotos se achican en el teléfono (máx. 1600 px) y se guardan en Google Drive, en **Mantenciones OSC — Archivos / OT-0001 / …**
- Cada cotización generada se guarda en PDF en la misma carpeta de la OT y queda registrada en la hoja `Cotizaciones`, como v1, v2…
- **Por defecto la cotización es resumida:** una sola fila con lo que pidió el cliente, el detalle del pedido y el valor neto; después, IVA y total.
- Al generarla puedes marcar **"Mostrar gestión de compras"** (lista lo comprado; se puede ocultar por tipo) y **"Mostrar mano de obra"** (cada proceso, o agrupada por categoría). Lo que no marques queda en una línea resumida.
- El recargo general nunca aparece como línea: se reparte en los montos.
- **Numeración:** todas las cotizaciones usan un solo correlativo, **COT-AAAA-NNN** (por ejemplo, COT-2026-001), con versiones v1, v2… Las generadas antes de la versión 2.3 conservan su número (OT-0001 v1).
- **Varias OT en una cotización:** en la lista de OT, *☑ Seleccionar para cotizar juntas* → marca las OT (mismo cliente) → *Cotizar juntas*. La app avisa si las OT tienen solicitantes o edificios distintos. Cada OT aparece con su título, detalle y valor; las fotos vienen desmarcadas por defecto.
- **Atención:** al generar se elige una persona, que va en el encabezado.
- **Sección 📄 Cotizaciones:** lista todas las cotizaciones (última versión de cada una) con filtros por estado y buscador. Al tocar una se ven sus OT, el historial de versiones con los PDF y los botones para generar una nueva versión, aprobar o descartar. En la cotización múltiple, cada OT muestra su fecha.
- **Estados:** *Vigente* (la última), *Reemplazada* (automático al generar una versión nueva), *Descartada* y *Aprobada* (manuales, tocando la cotización en la OT).
- Los valores por defecto de estas casillas y las condiciones se configuran en Config → Cotizaciones. La firma y los datos del emisor salen de Config → Datos de la empresa.

## OC, facturación y pagos (v3.0)
- **Asignar OC:** Cotizaciones → abrir una COT vigente → *🧾 Asignar OC*. Se ingresa N° de OC, fecha, neto, IVA y total (vienen con los montos de la cotización y la app avisa si no cuadran). Se puede adjuntar el PDF o una foto de la OC (queda en Drive, carpeta *Órdenes de compra*). Si la OC cubre varias cotizaciones del mismo cliente, se marcan ahí. La COT queda **Aprobada** y todas sus OT quedan con el N° de OC.
- **Facturar:** Facturación → *Por facturar* → marcar una o varias OC del mismo cliente → *📋 Copiar datos* (texto para el portal del SII) → emitir la factura en el SII → *🧾 Registrar folio*. Las OT de esas OC quedan **facturadas y en solo lectura**.
- **Pagos:** Facturación → *Facturas* → tocar una factura → fecha de pago y referencia → *Registrar pago*.
- **OT cerradas:** una OT con OC asignada (o facturada) queda bloqueada: no se edita, no se le suben fotos y no se vuelve a cotizar. Se muestra como un informe de solo lectura con sus documentos (cotización, OC, factura y pago), compras, mano de obra y resumen. Su cotización también queda cerrada (sin nuevas versiones ni cambios de estado).
- **Corregir errores:** el orden es factura → OC. Una factura pagada se vuelve a *pendiente* con *↺ Marcar pendiente*; una factura pendiente se puede *Quitar* del registro (no la anula en el SII); y una OC sin factura se quita desde su detalle (*Quitar OC*). La OC se abre desde la cotización, desde Facturación → Por facturar o desde el informe de la OT (*Ver OC*). Al quitar la OC, las OT vuelven a ser editables y la cotización vuelve a Vigente.
- **Buscar:** en OT y Cotizaciones, toca la 🔍 junto al título; la ✕ cierra y limpia la búsqueda.
- **Panel (Resumen):** por semana, mes, mes anterior, año o fechas a elección, y por cliente: facturado (neto, IVA, total), IVA del periodo (débito), cobrado, por cobrar, OT del periodo, lo que va en camino (cotizado sin OC y con OC sin factura), gráfico de facturado por mes y por categoría, y un PDF de resumen.
  - *Facturado* se cuenta por la fecha de la factura; *OT del periodo*, por la fecha de la OT; *Cobrado*, por la fecha de pago.
  - *Por categoría* reparte el neto de las OT facturadas en sus categorías (cada oficio, gestión de compras, materiales y compras), con el recargo incluido.

## 📄 OC desde PDF y factura en el SII (v3.6)
- **Cargar OC:** Facturación → Por facturar → *📄 Cargar OC desde PDF* (o, en *Asignar OC*, el campo *PDF de la OC*). La app lee el N° de OC, la fecha, el emisor y su RUT, el lugar de entrega, los ítems (descripción, cantidad, unidad, precio, valor) y el neto, IVA y total. Busca el cliente por RUT y la cotización con el mismo neto. Avisa si algo no cuadra. El PDF queda guardado en Drive y el detalle en la hoja `OrdenesCompra` (columna *Ítems*).
  - Probado con el formato de OC de la Universidad de Concepción. Si un PDF es una foto escaneada o de otro formato, lo que no se reconoce queda para completar a mano.
- **OC sin cotización (v3.7):** al cargar la OC, elige *Registrar sin cotización* (o *ingresar a mano*). Se indica el cliente; la OC queda por facturar sin ligarse a ninguna OT. Si se quiere, se pueden marcar cotizaciones vigentes del cliente.
- **Arrastrar (v3.7):** en el computador, el PDF o la foto de la OC se puede arrastrar a la zona punteada de Por facturar o al campo *PDF de la OC*.
- **Ver OC (v3.7):** muestra una vista previa del documento (hasta 4 páginas), además del botón para abrirlo completo.
- **Factura SII:** en Por facturar marca hasta **3 OC** del mismo cliente → *🏛 Factura SII*. Muestra el receptor, el detalle tal cual las OC y una referencia **801 (Orden de compra)** por OC, cada dato con su botón de copiar, y copia todo para el botón de favoritos.
- **Botón *Llenar factura OSC* (favoritos, en el computador):** se instala una vez arrastrándolo desde la ventana *Factura SII* a la barra de favoritos. En el formulario de Factura electrónica del SII: 1er toque pone el RUT; 2º toque pone el detalle (con unidad), las referencias 801 con N° y fecha, y forma de pago Contado; se revisa y se emite como siempre; 3er toque, en la página del folio, descarga el PDF y lleva el folio a la app para registrarlo.
  - El formulario del SII no se puede abrir directo desde la app (Error 501): se usa *Abrir el SII* y se entra por el menú.
  - El botón depende de los nombres internos del formulario del SII; si el SII los cambia, deja de llenar y hay que ajustarlo.

## 📊 Análisis (v3.5)
Pestaña nueva en la barra de abajo (reemplaza al antiguo *Facturación → Resumen*; Clientes pasó a Config).
- **Base:** *Facturado* (OT de las facturas del periodo, por fecha de factura) o *Todas las OT* (por fecha de OT, sin borradores ni anuladas, con filtros por etapa: guardadas, cotizadas, con OC, facturadas).
- **Periodo:** semana, mes, mes anterior, año o fechas a elección; y por cliente.
- **Indicadores:** neto, IVA débito (real y proyectado), IVA crédito (próximamente, con el registro de gastos), IVA a pagar estimado, % de herramientas, % de margen de contribución, % de utilidad y costo directo.
- **Composición del neto:** costo directo, herramientas, margen y utilidad.
- **Por etapa** y **tabla de OT** con su desglose; marcando una o varias OT, todos los indicadores se calculan solo para ellas.
- Más abajo: facturado por mes, neto por categoría, cobranza (cobrado, por cobrar, en camino) y el PDF de resumen.

## Instalación (una sola vez, con la cuenta de Google de Mantenciones)

### 1. Planilla y Apps Script
1. Inicia sesión en Google con la cuenta de Mantenciones y crea una planilla nueva, por ejemplo **"OSC — Base de datos"**.
2. En la planilla, abre **Extensiones → Apps Script**.
3. Borra el contenido de `Código.gs` y pega el contenido de **`apps-script/Code.gs`**. Guarda con el ícono 💾.
4. En **⚙️ Configuración del proyecto**, activa *"Mostrar el archivo de manifiesto appsscript.json"*. Luego, en el editor, reemplaza el contenido de `appsscript.json` por el de **`apps-script/appsscript.json`**. Ese archivo declara los permisos de Sheets y Drive; sin él, Google puede no pedir el permiso de Drive.
5. Arriba, en el selector de funciones, elige **`setup`** y presiona **Ejecutar**.
   - Google pedirá permisos: *Revisar permisos → elige la cuenta → Configuración avanzada → Ir a (proyecto) → Permitir*.
6. Abre **Registro de ejecución** y copia el **TOKEN** que aparece (12 caracteres).
   - En la planilla ya quedaron creadas todas las hojas, las 6 categorías y el cliente UdeC.
7. Presiona **Implementar → Nueva implementación** y elige el tipo **Aplicación web**.
   - *Ejecutar como:* **Yo**
   - *Quién tiene acceso:* **Cualquier usuario**
   - Presiona **Implementar** y copia la **URL** (termina en `/exec`).

> Si después modificas `Code.gs`, entra a **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar**. Así la URL no cambia.

### 2. GitHub Pages
1. Crea la cuenta de GitHub con el correo de Mantenciones, por ejemplo `mantencionesosc`.
2. Crea un repositorio **público** llamado, por ejemplo, `osc-app`.
3. Sube **todos** los archivos de esta carpeta con *Add file → Upload files*, manteniendo la carpeta `img/`.
4. Entra a **Settings → Pages → Branch: `main` / root → Save**.
5. En 1 o 2 minutos la app queda en `https://mantencionesosc.github.io/osc-app/`.

### 3. Conectar la app
1. Abre la app en el celular y entra a **⚙️ Config**.
2. Pega la **URL** y el **TOKEN**, y presiona **Conectar y probar**.
3. Configura el **valor HH**, el **recargo de materiales** y el **factor de cada categoría**.
4. Completa los **datos de la empresa** y los del cliente (RUT, dirección, etc.).
5. En el celular, usa *Compartir → Agregar a pantalla de inicio* para dejar la app como ícono.

Tu hermano hace lo mismo en su teléfono, con la misma URL y el mismo token.

---

## Actualizar a una versión nueva
1. En Apps Script, reemplaza todo el contenido de `Código.gs` por el nuevo `apps-script/Code.gs` y guarda.
2. Ejecuta **`setup`** otra vez. No borra datos: solo agrega las hojas, columnas o claves nuevas. Si Google pide permisos nuevos (por ejemplo, Drive en la versión 2.0), acéptalos igual que la primera vez.
3. **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar.** La URL no cambia.
4. En GitHub, sube los archivos nuevos encima de los anteriores (*Add file → Upload files → Commit changes*).
5. En el celular, abre la app y recarga. Si se ve la versión anterior, cierra y vuelve a abrir la pestaña.

## Seguridad
- El token protege la API: sin él nadie puede leer ni escribir en la planilla.
- El token **no** está en el código ni en GitHub. Se guarda solo en cada teléfono.
- Si el token se filtra, ejecuta `regenerarToken` en Apps Script y pega el nuevo en la app.

## Modo demo
En Config, **"Probar en modo demo"** carga datos de ejemplo guardados solo en ese navegador. Sirve para probar sin conectar la planilla. Los datos de la demo nunca llegan a Google Sheets.

## Archivos
```
index.html          estructura de la app
styles.css          estilos (paleta tierra)
app.js              lógica de la app
demo.js             backend simulado para el modo demo
cotizacion.js       arma el PDF de la cotización
lib/jspdf.umd.min.js librería para generar PDF (incluida, no depende de internet)
manifest.json       ícono y nombre al agregar a pantalla de inicio
img/                logo e íconos
apps-script/Code.gs backend (se pega en Apps Script, no lo usa GitHub Pages)
```

## Hojas de la planilla
`Config` · `Categorias` · `TiposItem` · `Clientes` · `Solicitantes` · `Ubicaciones` · `OT` · `OT_Lineas`. También quedan creadas, para las próximas etapas, `Fotos` · `Cotizaciones` · `OrdenesCompra` · `Facturas`.

No cambies el orden de las columnas ni los nombres de las hojas. Sí puedes agregar filtros y formatos, y mirar los datos cuando quieras.
