/* Mantenciones OSC — Factura en el portal gratuito del SII con un botón en favoritos (v3.6)
 * Adaptado de Sistema Fën (sii-factura.js). Diferencias:
 *  - Referencia 801 (Orden de compra): una línea por OC (hasta 3), con su N° y fecha.
 *  - El detalle va tal cual viene en la OC (descripción, cantidad, unidad y precio), sin agrupar.
 *  - Forma de pago: Contado.
 * Pasos en el SII: 1er toque pone el RUT; 2º toque el detalle y las referencias; después de emitir,
 * 3er toque en "Documento enviado exitosamente" lleva el folio de vuelta a la app.
 * El botón no envía nada a ninguna parte: solo escribe en el formulario abierto. Nada se emite solo.
 */
const SII_PREFIJO = 'OSCSII1:';
const SII_INICIO = 'https://www.sii.cl/';   // el formulario no se puede abrir directo (Error 501): se entra por la portada
const MAX_OC_FACTURA = 3;

const itemsOC = o => { try { const x = JSON.parse(o.items || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
const partirRut = r => { const t = String(r || '').toUpperCase().replace(/[^0-9K]/g, ''); return t.length >= 2 ? { rut: t.slice(0, -1), dv: t.slice(-1) } : null; };

/** Líneas de la factura: los ítems de cada OC tal cual; si una OC no tiene ítems leídos, una línea con su neto. */
function lineasFactura(ocs) {
  const L = [], avisos = [];
  ocs.forEach(o => {
    const its = itemsOC(o);
    if (its.length) its.forEach(x => L.push({ n: String(x.descripcion || '').trim(), q: Math.round(Calc.num(x.cantidad) * 1000) / 1000, u: String(x.unidad || '').trim(), p: Math.round(Calc.num(x.precio)), oc: o.nOC }));
    else {
      const ots = listaCSV(o.ots).map(n => S.ots.find(x => String(x.nOT) === n)).filter(Boolean);
      L.push({ n: (ots.map(x => x.titulo).join(' / ') || 'Servicio de mantención').toUpperCase(), q: 1, u: 'UN', p: Math.round(Calc.num(o.neto)), oc: o.nOC });
      avisos.push(`La OC ${o.nOC} no tiene el detalle leído desde el PDF: se usa una línea con su neto. Revísala.`);
    }
  });
  return { L, avisos };
}

function textoParaSii(ocs) {
  const cli = clienteDe(ocs[0].clienteId);
  const r = partirRut(cli.rut);
  if (!r) throw new Error('El cliente no tiene RUT (Config → Clientes → editar).');
  const { L } = lineasFactura(ocs);
  const neto = L.reduce((s, x) => s + Math.round(x.q * x.p), 0);
  const iva = Math.round(neto * Calc.num(S.config.IVA_PCT || 19) / 100);
  const os = ocs.slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).map(o => ({ n: String(o.nOC), f: String(o.fecha || '').slice(0, 10) }));
  return SII_PREFIJO + JSON.stringify({ v: 1, rut: r.rut, dv: r.dv, razon: cli.razonSocial || '', ciudad: String(cli.comuna || cli.ciudad || '').trim(), ocs: os, total: neto + iva, lineas: L.map(x => ({ n: x.n, q: x.q, u: x.u, p: x.p })) });
}

// ── El botón (bookmarklet). Corre dentro de la página del SII; no puede usar nada de esta app. ──
async function llenarFacturaOSC(APP) {
  const f = document.forms.VIEW_EFXP;
  const txtPag = String((document.body && document.body.innerText) || '');
  // 3er toque: página "Documento enviado exitosamente" → el folio vuelve a la app
  if (!f && /ENVIADO EXITOSAMENTE/i.test(txtPag)) {
    const folio = (txtPag.match(/FACTURA ELECTR.NICA\s*N\S{0,2}\s*(\d{1,12})/i) || [])[1];
    const rutR = ((txtPag.match(/Rut Receptor\s*([\d.]+-[\dkK])/i) || [])[1] || '').replace(/[^\dkK]/g, '').toUpperCase();
    const totalR = Number(((txtPag.match(/TOTAL\s*\$\s*([\d.]+)/i) || [])[1] || '').replace(/\./g, '')) || 0;
    const fe = txtPag.match(/Fecha Emisi.n:\s*(\d{2})-(\d{2})-(\d{4})/i) || [];
    if (!folio) { alert('No encontré el N° de folio en esta página. Regístralo a mano en Mantenciones OSC.'); return; }
    let pend = null;
    try { pend = JSON.parse(localStorage.getItem('osc_sii_pendiente') || 'null'); } catch (e) { pend = null; }
    const calza = pend && (pend.rut + pend.dv).toUpperCase() === rutR;
    const datos = { siiFolio: folio, rut: rutR, total: String(totalR), fecha: fe[3] ? fe[3] + '-' + fe[2] + '-' + fe[1] : '', ocs: calza ? pend.ocs.join(',') : '' };
    if (calza) try { localStorage.removeItem('osc_sii_pendiente'); } catch (e) {}
    // El PDF de la factura (lo mismo que "Ver Documento") se descarga aquí, con el folio en el nombre
    try {
      const cod = (document.documentElement.outerHTML.match(/DHDR_CODIGO\D{0,12}?(\d{4,15})/) || [])[1];
      if (cod) {
        const ctl = new AbortController(), reloj = setTimeout(() => ctl.abort(), 8000);
        const rp = await fetch('https://www1.sii.cl/cgi-bin/Portal001/mipeDisplayPDF.cgi?DHDR_CODIGO=' + cod, { credentials: 'include', signal: ctl.signal });
        clearTimeout(reloj);
        const b = rp.ok ? await rp.blob() : null;
        if (b && b.size < 8 * 1024 * 1024 && String.fromCharCode.apply(null, new Uint8Array(await b.slice(0, 5).arrayBuffer())) === '%PDF-') {
          const u = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })), a = document.createElement('a');
          a.href = u; a.download = 'Factura ' + folio + ' - OSC.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
        }
      }
    } catch (e) { /* sin PDF: se baja con "Ver Documento" */ }
    const origen = new URL(APP).origin;
    if (window.opener && !window.opener.closed) {
      let ok = false;
      const oir = e => { if (e.origin === origen && e.data && e.data.tipo === 'osc-sii-ok') ok = true; };
      window.addEventListener('message', oir);
      try { window.opener.postMessage(Object.assign({ tipo: 'osc-sii-folio' }, datos), origen); } catch (e) {}
      await new Promise(r => setTimeout(r, 1500));
      window.removeEventListener('message', oir);
      if (ok) { try { window.opener.focus(); } catch (e) {} alert('Listo: la factura N° ' + folio + ' pasó a Mantenciones OSC, en la pestaña desde donde abriste el SII. Ve a esa pestaña para registrarla.'); return; }
    }
    window.open(APP + '?' + new URLSearchParams(datos).toString() + '#/fact', '_blank');
    return;
  }
  if (!f) { alert('Llenar factura OSC: abre primero el formulario de Factura electrónica del SII (Emitir documento → Factura electrónica) y vuelve a tocar el botón.'); return; }
  let t = '';
  try { t = await navigator.clipboard.readText(); } catch (e) { t = ''; }
  if (String(t).indexOf('OSCSII1:') !== 0) t = prompt('Pega aquí lo que copiaste en Mantenciones OSC con "Factura SII":') || '';
  t = String(t).trim();
  if (t.indexOf('OSCSII1:') !== 0) { alert('Eso no es un texto de Mantenciones OSC. En Facturación → Por facturar marca las OC, toca "Factura SII" y vuelve a intentarlo.'); return; }
  let d;
  try { d = JSON.parse(t.slice(8)); } catch (e) { alert('El texto copiado está incompleto. Vuelve a copiarlo en Mantenciones OSC.'); return; }
  const campo = n => f.elements[n];
  const avisar = (e, tipo) => e.dispatchEvent(new Event(tipo, { bubbles: true }));
  const poner = (n, v) => { const e = campo(n); if (!e) return false; e.value = v; avisar(e, 'input'); avisar(e, 'change'); avisar(e, 'blur'); return true; };
  // Paso 1: el receptor (al escribir el dígito verificador el SII busca razón social, dirección y giro)
  const rut = campo('EFXP_RUT_RECEP'), dv = campo('EFXP_DV_RECEP');
  if (!rut || !dv) { alert('No encontré el RUT del receptor en este formulario. Puede que el SII lo haya cambiado.'); return; }
  if (String(rut.value).trim() !== d.rut || String(dv.value).trim().toUpperCase() !== d.dv) {
    rut.value = d.rut; avisar(rut, 'change');
    dv.value = d.dv; avisar(dv, 'change');
    alert('Paso 1 de 2 listo: RUT ' + d.rut + '-' + d.dv + (d.razon ? ' (' + d.razon + ')' : '') + '.\n\nEspera que el SII cargue los datos del cliente y vuelve a tocar "Llenar factura OSC" para poner el detalle y las OC.');
    return;
  }
  // Paso 2: el detalle, tal cual la OC
  const L = d.lineas || [], k2 = i => ('0' + (i + 1)).slice(-2), A = window.datosArray;
  const yaHay = Array.from(f.elements).filter(e => /^EFXP_NMB_\d+$/.test(e.name) && String(e.value).trim()).length;
  if (yaHay && !confirm('El formulario ya tiene ' + yaHay + ' línea(s) de detalle. ¿Reemplazarlas por las de la OC?')) return;
  if (Array.isArray(A)) {
    const conBoton = !!campo('AGREGA_DETALLE');
    for (let i = 0; i < (conBoton ? A.length : Math.max(L.length, A.length)); i++) {
      const k = k2(i);
      if (!A[i]) A[i] = [['EFXP_TPO_COD_' + k, ''], ['EFXP_COD_' + k, ''], ['EFXP_NMB_' + k, ''], ['DESCRIP_' + k, ''], ['EFXP_QTY_' + k, ''], ['EFXP_UNMD_' + k, ''], ['EFXP_PRC_' + k, ''], ['EFXP_OTRO_IMP_' + k, ''], ['EFXP_PCTD_' + k, ''], ['EFXP_SUBT_' + k, ''], ['EFXP_DSC_ITEM_' + k, ''], ['NO_VIS', 'NO_VIS']];
      const x = L[i], fila = A[i];
      fila.forEach(c => { if (/^(EFXP_|DESCRIP_)/.test(c[0])) c[1] = ''; });
      if (x) { fila[2][1] = x.n; fila[4][1] = String(x.q); fila[5][1] = x.u || ''; fila[6][1] = String(x.p); fila[9][1] = String(Math.round(x.q * x.p)); }
      fila[fila.length - 1][0] = x || i === 0 ? 'VIS' : 'NO_VIS';
    }
    if (typeof window.dibujaDetalles === 'function') window.dibujaDetalles();
  }
  for (let n = 0; n < 60 && campo('AGREGA_DETALLE') && L.length && !campo('EFXP_NMB_' + k2(L.length - 1)); n++) campo('AGREGA_DETALLE').click();
  if (d.ciudad && campo('EFXP_CIUDAD_RECEP') && !String(campo('EFXP_CIUDAD_RECEP').value).trim()) { const c = campo('EFXP_CIUDAD_RECEP'); poner('EFXP_CIUDAD_RECEP', c.maxLength > 0 ? d.ciudad.slice(0, c.maxLength) : d.ciudad); }
  const largos = [], sinDesc = [], faltan = [];
  L.forEach((x, i) => {
    const k = k2(i), nm = campo('EFXP_NMB_' + k);
    if (!nm) { faltan.push(x.n); return; }
    let nombre = x.n;
    const max = nm.maxLength > 0 ? nm.maxLength : 80;
    // Glosa larga: el nombre lleva lo que cabe y la glosa completa va en "Descripción" (casilla DESCRIP_nn)
    const dsc = () => campo('EFXP_DSC_ITEM_' + k);
    const chk = campo('DESCRIP_' + k);
    if (nombre.length > max) {
      const corte = nombre.slice(0, max), esp = corte.lastIndexOf(' ');
      nombre = (esp > max * 0.6 ? corte.slice(0, esp) : corte).trim();
      if (chk && chk.type === 'checkbox' && !chk.checked) chk.click();
      if (dsc()) { poner('EFXP_DSC_ITEM_' + k, x.n); largos.push(x.n); } else sinDesc.push(x.n);
    } else {
      if (dsc() && String(dsc().value).trim()) poner('EFXP_DSC_ITEM_' + k, '');
      if (chk && chk.type === 'checkbox' && chk.checked) chk.click();
    }
    poner('EFXP_NMB_' + k, nombre); poner('EFXP_QTY_' + k, String(x.q)); poner('EFXP_PRC_' + k, String(x.p));
    const um = campo('EFXP_UNMD_' + k); if (um && x.u) poner('EFXP_UNMD_' + k, um.maxLength > 0 ? x.u.slice(0, um.maxLength) : x.u);
  });
  for (let i = L.length; campo('EFXP_NMB_' + k2(i)); i++) { if (String(campo('EFXP_NMB_' + k2(i)).value).trim()) { poner('EFXP_NMB_' + k2(i), ''); poner('EFXP_QTY_' + k2(i), ''); poner('EFXP_PRC_' + k2(i), ''); } }
  const neto = L.reduce((s, x) => s + Math.round(x.q * x.p), 0);
  // Referencias: una línea "801 Orden de compra" por OC, con su N° y fecha
  const os = d.ocs || [], avisos = [];
  const ponerFecha = (k, iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return false; let ok = true; [['dia', m[3]], ['mes', m[2]], ['anio', m[1]]].forEach(([p, v]) => { const e = campo('cbo_' + p + '_boleta_ref_' + k); if (!e || !Array.from(e.options).some(o => o.value === v)) { ok = false; return; } e.value = v; avisar(e, 'change'); }); return ok; };
  const ref = campo('REF_SI_NO');
  if (os.length && ref && !campo('EFXP_TPO_DOC_REF_001')) { ref.checked = true; if (typeof window.printReferencias === 'function') window.printReferencias(); }
  const puestas = [];
  os.forEach((o, i) => {
    const k3 = ('00' + (i + 1)).slice(-3), k = ('0' + (i + 1)).slice(-2);
    if (!campo('EFXP_TPO_DOC_REF_' + k3)) { avisos.push('Falta la línea de referencia ' + (i + 1) + ': agrégala a mano (801 Orden de compra, N° ' + o.n + ', fecha ' + o.f.split('-').reverse().join('-') + ').'); return; }
    poner('EFXP_TPO_DOC_REF_' + k3, '801'); poner('EFXP_FOLIO_REF_' + k3, o.n); poner('EFXP_RAZON_REF_' + k3, '');
    if (!ponerFecha(k, o.f)) avisos.push('Revisa la fecha de la referencia ' + (i + 1) + ' (OC ' + o.n + ').');
    puestas.push(o.n);
  });
  for (let i = os.length + 1; i <= 9; i++) { const k3 = ('00' + i).slice(-3); if (campo('EFXP_FOLIO_REF_' + k3) && String(campo('EFXP_FOLIO_REF_' + k3).value).trim()) { poner('EFXP_TPO_DOC_REF_' + k3, ''); poner('EFXP_FOLIO_REF_' + k3, ''); poner('EFXP_RAZON_REF_' + k3, ''); } }
  if (campo('EFXP_FMA_PAGO')) poner('EFXP_FMA_PAGO', '1');   // Contado
  try { localStorage.setItem('osc_sii_pendiente', JSON.stringify({ rut: d.rut, dv: d.dv, ocs: os.map(o => o.n), total: d.total || 0, t: Date.now() })); } catch (e) {}
  setTimeout(() => {
    const enSii = Number(String((campo('EFXP_MNT_NETO') || {}).value || '').replace(/[^\d]/g, '')) || 0;
    let m = 'Paso 2 de 2 listo: ' + (L.length - faltan.length) + ' de ' + L.length + ' líneas de detalle.\nNeto según las OC: $' + neto.toLocaleString('es-CL') + (enSii ? '\nNeto que calcula el SII: $' + enSii.toLocaleString('es-CL') + (enSii === neto ? ' ✓' : ' ← revisa, no calza') : '');
    if (puestas.length) m += '\nReferencias 801 (Orden de compra): ' + puestas.join(', ') + '.';
    if (faltan.length) m += '\n\nNo cupieron en el formulario: ' + faltan.join(', ') + '. Agrégalas a mano.';
    if (largos.length) m += '\n\nGlosas largas: el nombre lleva lo que cabe y la glosa completa quedó en "Descripción" (casilla marcada): ' + largos.join(' | ') + '.';
    if (sinDesc.length) m += '\n\nNo pude abrir "Descripción" en: ' + sinDesc.join(' | ') + '. Marca la casilla Descripción de esa línea y escribe la glosa completa.';
    m += '\nForma de pago: Contado.';
    if (avisos.length) m += '\n\n' + avisos.join('\n');
    alert(m + '\n\nRevisa y usa "Validar y visualizar" como siempre. Después de emitir, en la página del folio, toca el botón otra vez para llevar el folio a Mantenciones OSC.');
  }, 400);
}
const codigoBotonOSC = (app = location.origin + location.pathname) => 'javascript:' + encodeURIComponent('(' + llenarFacturaOSC.toString().replace(/\n\s+/g, '\n') + ')(' + JSON.stringify(app) + ');void 0');

// ── En la app: la ventana "Factura SII" ─────────────────────────────────────
let VENTANA_SII = null;
async function copiarTexto(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove(); return ok;
  }
}

async function modalFacturaSII(ocs) {
  if (ocs.length > MAX_OC_FACTURA) { toast('Máximo ' + MAX_OC_FACTURA + ' OC por factura', 'err'); return; }
  let texto;
  try { texto = textoParaSii(ocs); } catch (e) { toast(e.message, 'err'); return; }
  const cli = clienteDe(ocs[0].clienteId);
  const { L, avisos } = lineasFactura(ocs);
  const neto = L.reduce((s, x) => s + Math.round(x.q * x.p), 0);
  const iva = Math.round(neto * Calc.num(S.config.IVA_PCT || 19) / 100);
  const sumaOC = sumar(ocs, 'neto');
  if (Math.abs(sumaOC - neto) > 1) avisos.push(`El detalle suma ${clp(neto)} y las OC registradas ${clp(sumaOC)}: revisa los montos.`);
  const copiado = await copiarTexto(texto);
  const cp = (v, etiqueta) => `<button class="btn-cp" data-cp="${esc(v)}" title="Copiar ${esc(etiqueta || '')}">⧉</button>`;
  const m = abrirModal(`
    <h3>Factura en el SII<button class="x" data-cerrar>✕</button></h3>
    <p class="hint" style="margin:0 0 8px">${copiado ? '✓ Datos copiados para el botón <b>Llenar factura OSC</b>.' : '⚠ No se pudo copiar solo: usa <b>Copiar para el botón</b>.'}</p>
    <div class="sii-pasos">
      <div><b>1.</b> <button class="btn btn-sec btn-sm" id="sii-abrir">Abrir el SII ↗</button> e ingresa a <i>Factura electrónica → Emitir factura</i>.</div>
      <div><b>2.</b> Toca el favorito <b>Llenar factura OSC</b>: pone el RUT. Espera que cargue el cliente y tócalo otra vez: pone el detalle y las OC.</div>
      <div><b>3.</b> Revisa y usa <i>Validar y visualizar</i> como siempre.</div>
      <div><b>4.</b> En la página del folio, toca el favorito una vez más: el folio vuelve aquí para registrarlo.</div>
    </div>
    <div class="sub-h">Receptor</div>
    <div class="sii-f"><span>${esc(cli.razonSocial || '')}</span>${cp(cli.razonSocial, 'razón social')}</div>
    <div class="sii-f"><span>RUT ${esc(cli.rut || '—')}</span>${cp(cli.rut, 'RUT')}</div>
    <div class="sub-h">Detalle (tal cual la OC)</div>
    ${L.map(x => `<div class="sii-l"><div class="sii-f"><span>${esc(x.n)}</span>${cp(x.n, 'descripción')}</div>
      <div class="sii-n"><span>Cant. ${dec(x.q)} ${cp(dec(x.q), 'cantidad')}</span><span>${esc(x.u)}</span><span>P. unit. ${clp(x.p)} ${cp(String(x.p), 'precio')}</span><b>${clp(Math.round(x.q * x.p))}</b></div>
      ${ocs.length > 1 ? `<div class="hint" style="margin:2px 0 0">OC ${esc(x.oc)}</div>` : ''}</div>`).join('')}
    <div class="sub-h">Referencias · 801 Orden de compra</div>
    ${ocs.map((o, i) => `<div class="sii-f"><span>${i + 1}. N° <b>${esc(o.nOC)}</b> · ${fechaCorta(o.fecha)}</span>${cp(o.nOC, 'N° OC')}</div>`).join('')}
    <div class="res-row" style="margin-top:10px"><span>Neto</span><span>${clp(neto)}</span></div>
    <div class="res-row"><span>IVA</span><span>${clp(iva)}</span></div>
    <div class="res-row total"><span>Total</span><span>${clp(neto + iva)}</span></div>
    ${avisos.length ? `<div class="aj-alerta">${avisos.map(esc).join('<br>')}</div>` : ''}
    <div class="btn-row" style="flex-wrap:wrap">
      <button class="btn btn-sec" id="sii-copiar">Copiar para el botón</button>
      <button class="btn btn-primary" id="sii-folio">🧾 Registrar folio</button>
    </div>
    <details class="sii-instalar"><summary>Instalar el botón en favoritos (una vez, en el computador)</summary>
      <p class="hint">Muestra la barra de favoritos (Ctrl + Mayús + B; en Mac, Cmd + Mayús + B) y <b>arrastra</b> este botón hasta ella:</p>
      <p style="text-align:center"><a class="btn btn-primary sii-boton" href="${esc(codigoBotonOSC())}" onclick="toast('Arrástralo a la barra de favoritos', 'ok'); return false;">Llenar factura OSC</a></p>
      <p class="hint">Si no te deja arrastrarlo: clic derecho → Agregar a favoritos. Funciona en Chrome, Edge y Safari del computador. Si cambias la dirección de la app, vuelve a instalarlo.</p>
    </details>`);
  m.querySelectorAll('[data-cp]').forEach(b => b.onclick = async () => { toast(await copiarTexto(b.dataset.cp) ? '✓ Copiado' : 'No se pudo copiar', 'ok'); });
  $('#sii-copiar').onclick = async () => toast(await copiarTexto(texto) ? '✓ Copiado para el botón' : 'No se pudo copiar', 'ok');
  $('#sii-abrir').onclick = () => { VENTANA_SII = window.open(SII_INICIO, 'osc-sii'); };
  $('#sii-folio').onclick = () => { cerrarModal(); modalRegistrarFolio(ocs, { neto: sumar(ocs, 'neto'), iva: sumar(ocs, 'iva'), total: sumar(ocs, 'monto') }); };
}

// ── El folio vuelve desde el SII (mensaje entre pestañas o parámetros en la dirección) ──
function recibirFolioSII(d) {
  const ocsN = String(d.ocs || '').split(',').map(x => x.trim()).filter(Boolean);
  let ocs = ocsN.map(n => S.ordenesCompra.find(o => String(o.nOC) === n)).filter(o => o && !o.folio);
  if (!ocs.length) {   // sin las OC: se busca por RUT del receptor y total entre las OC por facturar
    const porRut = S.ordenesCompra.filter(o => !o.folio && String(clienteDe(o.clienteId).rut || '').toUpperCase().replace(/[^0-9K]/g, '') === String(d.rut || '').toUpperCase());
    ocs = porRut.length && Math.abs(sumar(porRut, 'monto') - Number(d.total || 0)) <= 1 ? porRut : [];
  }
  if (!ocs.length) { toast(`Llegó el folio ${d.siiFolio} del SII, pero no encontré sus OC: márcalas en Por facturar y registra el folio a mano.`, 'err', 9000); FACT_TAB = 'porfacturar'; location.hash = '#/fact'; render(); return; }
  location.hash = '#/fact'; FACT_TAB = 'porfacturar'; SEL_OC = new Set(ocs.map(o => String(o.nOC))); render();
  modalRegistrarFolio(ocs, { neto: sumar(ocs, 'neto'), iva: sumar(ocs, 'iva'), total: Number(d.total) || sumar(ocs, 'monto') }, { folio: d.siiFolio, fecha: d.fecha });
}
window.addEventListener('message', e => {
  if (!/^https:\/\/www\d{0,2}\.sii\.cl$/.test(String(e.origin || ''))) return;
  const d = e.data || {};
  if (d.tipo !== 'osc-sii-folio' || !/^\d{1,12}$/.test(String(d.siiFolio || ''))) return;
  try { e.source.postMessage({ tipo: 'osc-sii-ok' }, e.origin); } catch (x) {}
  recibirFolioSII(d);
});
function folioDesdeURL() {
  const q = new URLSearchParams(location.search);
  if (!/^\d{1,12}$/.test(q.get('siiFolio') || '')) return;
  const d = { siiFolio: q.get('siiFolio'), rut: (q.get('rut') || '').toUpperCase().replace(/[^0-9K]/g, ''), total: q.get('total'), fecha: /^\d{4}-\d{2}-\d{2}$/.test(q.get('fecha') || '') ? q.get('fecha') : '', ocs: q.get('ocs') || '' };
  history.replaceState(null, '', location.pathname + '#/fact');
  recibirFolioSII(d);
}
