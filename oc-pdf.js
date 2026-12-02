/* Mantenciones OSC — Lectura de órdenes de compra en PDF (v3.6)
 * Lee el texto del PDF con pdf.js (lib/pdf.min.js, se carga solo al usarlo) y saca:
 * N° de OC, fecha, emisor (razón social y RUT), lugar de entrega, ítems y totales.
 * Probado con el formato de OC de la Universidad de Concepción (SAP). Otros formatos:
 * lo que no se reconoce queda vacío para completarlo a mano.
 */
const OCPDF = (() => {
  let cargando = null;
  function cargarPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!cargando) cargando = new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = 'pdf.min.js';
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js'; ok(window.pdfjsLib); };
      s.onerror = () => { cargando = null; mal(new Error('No se pudo cargar el lector de PDF')); };
      document.head.appendChild(s);
    });
    return cargando;
  }

  /** Agrupa los trozos de texto de pdf.js en líneas (por altura) y los ordena de izquierda a derecha. */
  function agruparLineas(items) {
    const filas = [];
    items.filter(it => String(it.str).trim()).forEach(it => {
      const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 8;
      let f = filas.find(r => Math.abs(r.y - y) <= Math.max(2, h * 0.35));
      if (!f) { f = { y, items: [] }; filas.push(f); }
      f.items.push({ x, str: it.str, w: it.width || 0 });
    });
    filas.sort((a, b) => b.y - a.y);
    return filas.map(f => {
      f.items.sort((a, b) => a.x - b.x);
      let s = '', fin = null;
      f.items.forEach(it => {
        if (fin !== null) s += it.x - fin > 3 ? '   ' : (/\s$/.test(s) || /^\s/.test(it.str) ? '' : ' ');
        s += it.str; fin = it.x + it.w;
      });
      return s.replace(/\s+$/, '');
    });
  }

  async function lineasDeArchivo(file) {
    const pdfjsLib = await cargarPdfJs();
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) out.push(...agruparLineas((await (await doc.getPage(p)).getTextContent()).items));
    return out;
  }

  const numCL = s => Number(String(s || '').replace(/\./g, '').replace(',', '.')) || 0;
  const iso = (d, m, a) => a + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const RUT = /(\d{1,2}\.?\d{3}\.?\d{3}-[\dkK])/;
  const limpiarRut = r => { const t = String(r || '').toUpperCase().replace(/[^0-9K]/g, ''); return t.length > 1 ? t.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + t.slice(-1) : ''; };

  /** Extrae los datos de la OC desde las líneas de texto. */
  function parsear(lineas) {
    const L = lineas.map(l => String(l).replace(/ /g, ' '));
    const T = L.join('\n');
    const r = { nOC: '', fecha: '', emisor: '', rutEmisor: '', rutProveedor: '', lugar: '', items: [], neto: 0, iva: 0, total: 0, avisos: [] };
    const m1 = T.match(/Orden de Compra\s*(?:N[°ºo.]*)?\s*:?\s*(\d{6,15})/i); if (m1) r.nOC = m1[1];
    const m2 = T.match(/Fecha de emisi.n\s*:?\s*(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/i) || T.match(/Fecha\s*:?\s*(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/i);
    if (m2) r.fecha = iso(m2[1], m2[2], m2[3]);
    // Emisor: primera línea con texto antes del primer RUT del encabezado
    const iRut = L.findIndex(l => RUT.test(l) && !/proveedor/i.test(l));
    if (iRut >= 0) {
      r.rutEmisor = limpiarRut(L[iRut].match(RUT)[1]);
      for (let i = iRut - 1; i >= 0; i--) { const t = L[i].replace(/P.g\s*\d+\s*\/\s*\d+/i, '').trim(); if (t) { r.emisor = t; break; } }
    }
    const mp = T.match(/Rut Proveedor\s*:?\s*([\d.]+-?[\dkK])/i); if (mp) r.rutProveedor = limpiarRut(mp[1]);
    const ml = T.match(/Centro log.stico\s*:\s*(.+)/i) || T.match(/Suministrar a\s*:\s*(.+)/i); if (ml) r.lugar = ml[1].split(/\s{3,}/)[0].trim();
    const tot = (re) => { const m = T.match(re); return m ? numCL(m[1]) : 0; };
    r.neto = tot(/Total Valor Neto\s*:?\s*\$?\s*([\d.]+)/i) || tot(/Total Neto\s*:?\s*\$?\s*([\d.]+)/i);
    r.iva = tot(/Valor Impuestos\s*:?\s*\$?\s*([\d.]+)/i) || tot(/I\.?V\.?A\.?[^\n\d]*([\d.]+)/i);
    r.total = tot(/Valor Total\s*:?\s*\$?\s*([\d.]+)/i) || tot(/\bTotal\s*:?\s*\$?\s*([\d.]+)\s*$/im);
    // Ítems: "1  [código]  DESCRIPCIÓN  05.12.2026  1  UN  3.116.432  3.116.432"
    const reItem = /^\s*(\d{1,3})\s+(?:(\d{5,})\s+)?(.+?)\s+(\d{2}[.\/-]\d{2}[.\/-]\d{4})\s+([\d.,]+)\s+([A-ZÁÉÍÓÚa-z0-9]{1,6})\s+([\d.]+)\s+([\d.]+)\s*$/;
    const iIni = L.findIndex(l => /^\s*Item\b/i.test(l));
    const iFin = L.findIndex(l => /Total Valor Neto/i.test(l));
    if (iIni >= 0) {
      let ultimo = null;
      for (let i = iIni + 1; i < (iFin > iIni ? iFin : L.length); i++) {
        const m = L[i].match(reItem);
        if (m) {
          ultimo = { n: Number(m[1]), codigo: m[2] || '', descripcion: m[3].trim().replace(/\s{2,}/g, ' '), entrega: m[4], cantidad: numCL(m[5]), unidad: m[6], precio: numCL(m[7]), valor: numCL(m[8]) };
          r.items.push(ultimo);
        } else if (ultimo && L[i].trim() && !/Unitario|Precio|Valor Neto/i.test(L[i]) && !/^\s*[\d.]+\s*$/.test(L[i])) {
          ultimo.descripcion += ' ' + L[i].trim().replace(/\s{2,}/g, ' ');   // descripción en dos líneas
        }
      }
    }
    if (!r.nOC) r.avisos.push('No encontré el N° de OC.');
    if (!r.fecha) r.avisos.push('No encontré la fecha de emisión.');
    if (!r.items.length) r.avisos.push('No encontré los ítems: revisa el detalle.');
    const sumaItems = r.items.reduce((s, x) => s + x.valor, 0);
    if (r.items.length && r.neto && sumaItems !== r.neto) r.avisos.push('Los ítems suman ' + sumaItems.toLocaleString('es-CL') + ' y el neto de la OC es ' + r.neto.toLocaleString('es-CL') + '.');
    r.items.forEach(x => { if (Math.round(x.cantidad * x.precio) !== x.valor) r.avisos.push('Ítem ' + x.n + ': cantidad × precio no da el valor de la OC.'); });
    if (!r.neto && sumaItems) r.neto = sumaItems;
    if (!r.iva && r.neto) r.iva = Math.round(r.neto * 0.19);
    if (!r.total && r.neto) r.total = r.neto + r.iva;
    return r;
  }

  async function leer(file) {
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) throw new Error('El archivo no es un PDF');
    const lineas = await lineasDeArchivo(file);
    if (!lineas.length) throw new Error('El PDF no tiene texto (puede ser una foto escaneada): ingresa los datos a mano');
    return parsear(lineas);
  }
  return { leer, parsear, agruparLineas, limpiarRut, cargarPdfJs };
})();
if (typeof module !== 'undefined') module.exports = OCPDF;
