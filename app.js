// Constante de precio por hora. Cambia este valor para ajustar la tarifa.
const PRICE_PER_HOUR = 200; // por ejemplo 200 (moneda local) por hora

// Claves de localStorage
const STORAGE_ENTRIES = 'parking_entries_v1';
const STORAGE_HISTORY = 'parking_history_v1';
// Cajas (aperturas/cierres por empleado)
const STORAGE_CAJAS = 'parking_cajas_v1';
const STORAGE_ACTIVE_CAJA = 'parking_active_caja_v1';

// Elementos DOM
const plateInput = document.getElementById('plateInput');
const enterBtn = document.getElementById('enterBtn');
const vehicleTypeSelect = document.getElementById('vehicleType');
const priceInput = document.getElementById('priceInput');
const entryFormDiv = document.querySelector('.entry-form');
const entriesTableBody = document.querySelector('#entriesTable tbody');
const historyTableBody = document.querySelector('#historyTable tbody');
const messageDiv = document.getElementById('message');
const searchInput = document.getElementById('searchInput');

console.log('app.js cargado. Elementos encontrados:', {
  plateInput: !!plateInput,
  enterBtn: !!enterBtn,
  vehicleTypeSelect: !!vehicleTypeSelect,
  priceInput: !!priceInput,
  entriesTableBody: !!entriesTableBody,
  historyTableBody: !!historyTableBody,
  messageDiv: !!messageDiv,
});

// --- Prices storage setup ---
// Multiplicadores por tipo de vehículo respecto al precio base (solo para defaults)
const TYPE_MULTIPLIER = {
  auto: 1,
  camioneta: 1.6,
  moto: 0.5,
  bici: 0.2,
};

// Key for prices
const STORAGE_PRICES = 'parking_prices_v1';
// Admin password storage
const STORAGE_ADMIN_PWD = 'parking_admin_pwd_v1';
const DEFAULT_ADMIN_PWD = 'admin';

// Default per-type prices (based on PRICE_PER_HOUR and previous multipliers)
const DEFAULT_PRICES = {
  auto: PRICE_PER_HOUR,
  camioneta: Number((PRICE_PER_HOUR * TYPE_MULTIPLIER.camioneta).toFixed(2)),
  moto: Number((PRICE_PER_HOUR * TYPE_MULTIPLIER.moto).toFixed(2)),
  bici: Number((PRICE_PER_HOUR * TYPE_MULTIPLIER.bici).toFixed(2)),
};

function getPrices(){
  const raw = localStorage.getItem(STORAGE_PRICES);
  if(!raw) return { ...DEFAULT_PRICES };
  try{ const parsed = JSON.parse(raw); return Object.assign({}, DEFAULT_PRICES, parsed); } catch(e){ return { ...DEFAULT_PRICES }; }
}
function savePrices(obj){
  localStorage.setItem(STORAGE_PRICES, JSON.stringify(obj));
}

// Admin elements (will be bound in init)
let adminToggleBtn, adminPanelDiv, priceAutoInput, priceCamionetaInput, priceMotoInput, priceBiciInput, savePricesBtn, resetPricesBtn;

// Inicialización
(function init(){
  // Rellenar input de precio con la constante por defecto
  if(!plateInput || !enterBtn || !entriesTableBody){
    const msg = 'Error: falta uno o más elementos de la interfaz (plateInput, enterBtn, priceInput, tabla de entradas). Revisa index.html.';
    console.error(msg);
    if(messageDiv) messageDiv.textContent = msg;
    return;
  }

  // Load prices (and admin bindings)
  const initialPrices = getPrices();
  if(priceInput) priceInput.value = initialPrices.auto;

  // Bind admin elements
  adminToggleBtn = document.getElementById('adminToggle');
  adminPanelDiv = document.getElementById('adminPanel');
  priceAutoInput = document.getElementById('price_auto');
  priceCamionetaInput = document.getElementById('price_camioneta');
  priceMotoInput = document.getElementById('price_moto');
  priceBiciInput = document.getElementById('price_bici');
  savePricesBtn = document.getElementById('savePrices');
  resetPricesBtn = document.getElementById('resetPrices');

  if(adminToggleBtn){
    adminToggleBtn.addEventListener('click', () => {
      if(!adminPanelDiv) return;
      const visible = adminPanelDiv.style.display !== 'none';
      if(visible){
        // hide if already visible
        adminPanelDiv.style.display = 'none';
        adminToggleBtn.textContent = 'Mostrar admin';
        return;
      }
      // ask for admin password before showing
      const stored = localStorage.getItem(STORAGE_ADMIN_PWD);
      const adminPwd = stored || DEFAULT_ADMIN_PWD;
      const attempt = prompt('Ingrese la contraseña de administrador:');
      if(attempt === null) return; // cancel
      if(attempt === adminPwd){
        adminPanelDiv.style.display = 'block';
        adminToggleBtn.textContent = 'Ocultar admin';
        loadPricesToAdmin();
      } else {
        alert('Contraseña incorrecta');
      }
    });
  }
  if(savePricesBtn) savePricesBtn.addEventListener('click', saveAdminPrices);
  if(resetPricesBtn) resetPricesBtn.addEventListener('click', () => { savePrices(DEFAULT_PRICES); loadPricesToAdmin(); updateUI(); });

  function loadPricesToAdmin(){
    const p = getPrices();
    if(priceAutoInput) priceAutoInput.value = p.auto;
    if(priceCamionetaInput) priceCamionetaInput.value = p.camioneta;
    if(priceMotoInput) priceMotoInput.value = p.moto;
    if(priceBiciInput) priceBiciInput.value = p.bici;
    if(priceInput) priceInput.value = p.auto;
  }

  function saveAdminPrices(){
    const p = {
      auto: Number(priceAutoInput.value) || DEFAULT_PRICES.auto,
      camioneta: Number(priceCamionetaInput.value) || DEFAULT_PRICES.camioneta,
      moto: Number(priceMotoInput.value) || DEFAULT_PRICES.moto,
      bici: Number(priceBiciInput.value) || DEFAULT_PRICES.bici,
    };
    savePrices(p);
    updateUI();
    if(messageDiv) messageDiv.textContent = 'Precios guardados.';
  }

  enterBtn.addEventListener('click', () => {
    try{
      // Require an open caja to register a vehicle
      const activeCaja = getActiveCajaId();
      if(!activeCaja){
        const msg = 'No hay caja abierta. Abra una caja antes de registrar entradas.';
        alert(msg);
        if(messageDiv) messageDiv.textContent = msg;
        return;
      }
      const rawPlate = (plateInput.value || '').trim();
      console.log('Intentando registrar patente:', rawPlate);
      const basePlate = rawPlate.toUpperCase();
      const type = (vehicleTypeSelect && vehicleTypeSelect.value) ? vehicleTypeSelect.value : 'auto';

      // Validación: debe contener al menos 3 dígitos
      const digitsCount = (basePlate.match(/\d/g) || []).length;
      console.log('Dígitos en patente:', digitsCount);
      if(digitsCount < 3){
        const msg = 'La patente debe contener por lo menos 3 números.';
        alert(msg);
        if(messageDiv) messageDiv.textContent = msg;
        return;
      }

      // Registrar permitiendo duplicados de la misma patente base; se diferencian con un prefijo (n)
      registerEntry(basePlate, type);
      const successMsg = `Entrada registrada: ${basePlate} (tipo: ${type})`;
      if(messageDiv) messageDiv.textContent = successMsg;
      console.log(successMsg);
      alert(successMsg);
    } catch(err){
      console.error('Error en registro:', err);
      const errMsg = 'Ocurrió un error. Revisa la consola para más detalles.';
      if(messageDiv) messageDiv.textContent = errMsg;
      alert(errMsg);
    }
    plateInput.value = '';
    plateInput.focus();
  });

  if(vehicleTypeSelect) vehicleTypeSelect.addEventListener('change', () => updateUI());
  if(priceInput) priceInput.addEventListener('change', () => updateUI());
  if(searchInput) searchInput.addEventListener('input', () => updateUI());

  // Bind caja/employee elements early so updateCajaUIState can safely reference them
  const employeeInput = document.getElementById('employeeInput');
  const openCajaBtn = document.getElementById('openCajaBtn');
  const closeCajaBtn = document.getElementById('closeCajaBtn');
  const closeTotalBtn = document.getElementById('closeTotalBtn');
  const activeCajaInfoDiv = document.getElementById('activeCajaInfo');

  // Ensure caja controls are enabled (sometimes UI state may have disabled inputs earlier)
  try{
    if(openCajaBtn) openCajaBtn.disabled = false;
    if(closeCajaBtn) closeCajaBtn.disabled = false;
    if(closeTotalBtn) closeTotalBtn.disabled = false;
    if(employeeInput) employeeInput.disabled = false;
  } catch(e){ /* ignore */ }

  // Sync UI state now that caja controls exist
  try{ if(typeof updateCajaUIState === 'function') updateCajaUIState(); } catch(e){}

  // Update UI state depending on whether a caja is active
  function updateCajaUIState(){
    // Disable inputs when no caja is active to prevent registrations
    const aid = getActiveCajaId();
    const active = !!aid;
    // Show/hide the entry form depending on caja state (if element exists)
    if(entryFormDiv){
      entryFormDiv.style.display = active ? 'flex' : 'none';
    }
    // Additionally disable individual inputs as a fallback
    if(plateInput) plateInput.disabled = !active;
    if(vehicleTypeSelect) vehicleTypeSelect.disabled = !active;
    if(enterBtn) enterBtn.disabled = !active;

    // Manage caja control visibility (hide open button when caja is active)
    try{
      if(typeof openCajaBtn !== 'undefined' && openCajaBtn){
        openCajaBtn.style.display = active ? 'none' : 'inline-block';
      }
      if(typeof closeCajaBtn !== 'undefined' && closeCajaBtn){
        closeCajaBtn.style.display = active ? 'inline-block' : 'none';
      }
      if(typeof closeTotalBtn !== 'undefined' && closeTotalBtn){
        closeTotalBtn.style.display = active ? 'inline-block' : 'none';
      }
    } catch(e){ /* ignore */ }

    if(activeCajaInfoDiv){
      if(!aid) activeCajaInfoDiv.textContent = 'Caja cerrada (sin empleado activo) — abra una caja para registrar entradas.';
      else {
        const cajas = getCajas();
        const caja = cajas.find(c => c.id === aid);
        activeCajaInfoDiv.textContent = caja ? `Caja abierta: ${caja.employee} · desde ${new Date(caja.openedAt).toLocaleString()}` : 'Caja activa (info no disponible)';
      }
    }
  }

  // call initially to reflect current state
  updateCajaUIState();

  updateUI();
  // Actualizar tiempos en la UI cada 30 segundos
  setInterval(() => {
    try { updateUI(); } catch(err) { console.error('Error en setInterval updateUI:', err); }
  }, 30000);

  // Manejador global de errores para mostrar en UI y consola
  window.addEventListener('error', function (event) {
    console.error('Error global capturado:', event.error || event.message, event);
    if(messageDiv) messageDiv.textContent = 'Error: ' + (event.error ? (event.error.message || event.error) : event.message);
    alert('Ocurrió un error. Revise la consola para detalles.');
  });

  function refreshActiveCajaInfo(){
    const activeId = getActiveCajaId();
    if(!activeId){
      if(activeCajaInfoDiv) activeCajaInfoDiv.textContent = 'Caja cerrada (sin empleado activo)';
      return;
    }
    const cajas = getCajas();
    const caja = cajas.find(c => c.id === activeId);
    if(!caja){
      if(activeCajaInfoDiv) activeCajaInfoDiv.textContent = 'Caja desconocida';
      return;
    }
    if(activeCajaInfoDiv) activeCajaInfoDiv.textContent = `Caja abierta: ${caja.employee} · desde ${new Date(caja.openedAt).toLocaleString()}`;
  }

  if(openCajaBtn){
    openCajaBtn.addEventListener('click', () => {
      const name = (employeeInput && employeeInput.value) ? employeeInput.value.trim() : '';
      if(!name){ alert('Ingrese nombre del empleado antes de abrir la caja.'); return; }
      // If plate input has content, ask user to confirm clearing it before opening caja
      try{
        if(plateInput && plateInput.value && plateInput.value.trim() !== ''){
          const ok = confirm('El campo de Patente contiene texto. Desea limpiar el campo antes de abrir la caja? (Se limpiará para evitar registros accidentales)');
          if(!ok) return; // user cancelled opening
          plateInput.value = '';
        }
      } catch(e){ /* ignore */ }
      const id = openCaja(name);
      if(messageDiv) messageDiv.textContent = `Caja abierta: ${name}`;
      try{ if(typeof updateCajaUIState === 'function') updateCajaUIState(); } catch(e){}
      refreshActiveCajaInfo();
    });
  }
  if(closeCajaBtn){
    closeCajaBtn.addEventListener('click', () => {
      const activeId = getActiveCajaId();
      if(!activeId){ alert('No hay caja activa para cerrar.'); return; }
      closeCajaPartial(activeId);
      refreshActiveCajaInfo();
    });
  }
  if(closeTotalBtn){
    closeTotalBtn.addEventListener('click', () => {
      // Allow closure even if vehicles inside; exclude them from totals.
      closeTotal();
      refreshActiveCajaInfo();
    });
  }

  // initial refresh
  refreshActiveCajaInfo();
  window.addEventListener('unhandledrejection', function (event) {
    console.error('Unhandled rejection:', event.reason);
    if(messageDiv) messageDiv.textContent = 'Error de promesa: ' + (event.reason && event.reason.message ? event.reason.message : event.reason);
  });
})();

// --- Almacenamiento ---
function getEntries(){
  const raw = localStorage.getItem(STORAGE_ENTRIES);
  if(!raw) return [];
  try{
    const parsed = JSON.parse(raw);
    // Ensure every entry has a unique id (recovering from older/invalid records)
    let mutated = false;
    for(let i=0;i<parsed.length;i++){
      const e = parsed[i];
      if(!e.id){
        e.id = Date.now().toString() + '_' + Math.random().toString(36).slice(2,8) + '_' + i;
        mutated = true;
      }
      // normalize displayPlate for safety
      if(!e.displayPlate && e.basePlate) e.displayPlate = e.basePlate;
    }
    if(mutated) {
      try{ localStorage.setItem(STORAGE_ENTRIES, JSON.stringify(parsed)); } catch(e){ console.warn('No se pudo reescribir entradas tras normalizar ids:', e); }
    }
    return parsed;
  } catch(err){
    console.error('Error parseando STORAGE_ENTRIES, se reestablece a []:', err, raw);
    // reset corrupt storage to empty array to recover
    localStorage.setItem(STORAGE_ENTRIES, JSON.stringify([]));
    if(messageDiv) messageDiv.textContent = 'Se detectó datos corruptos en almacenamiento; se reestableció el registro actual.';
    return [];
  }
}
function saveEntries(list){
  try{
    localStorage.setItem(STORAGE_ENTRIES, JSON.stringify(list));
  } catch(err){
    console.error('Error guardando STORAGE_ENTRIES:', err);
    if(messageDiv) messageDiv.textContent = 'No se pudo guardar la entrada en el almacenamiento local.';
    throw err;
  }
}
function getHistory(){
  const raw = localStorage.getItem(STORAGE_HISTORY);
  if(!raw) return [];
  try{
    return JSON.parse(raw);
  } catch(err){
    console.error('Error parseando STORAGE_HISTORY, se reestablece a []:', err, raw);
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify([]));
    if(messageDiv) messageDiv.textContent = 'Se detectó datos corruptos en historial; se reestableció el historial.';
    return [];
  }
}
function saveHistory(list){
  try{
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(list));
  } catch(err){
    console.error('Error guardando STORAGE_HISTORY:', err);
    if(messageDiv) messageDiv.textContent = 'No se pudo guardar el historial en el almacenamiento local.';
    throw err;
  }
}

// --- Cajas (aperturas / cierres por empleado) ---
function getCajas(){
  const raw = localStorage.getItem(STORAGE_CAJAS);
  if(!raw) return [];
  try{ return JSON.parse(raw); } catch(e){ console.error('Error parseando STORAGE_CAJAS, reseteando:', e); localStorage.setItem(STORAGE_CAJAS, JSON.stringify([])); return []; }
}
function saveCajas(list){
  try{ localStorage.setItem(STORAGE_CAJAS, JSON.stringify(list)); } catch(e){ console.error('Error guardando cajas:', e); }
}
function getActiveCajaId(){ return localStorage.getItem(STORAGE_ACTIVE_CAJA) || null; }
function setActiveCajaId(id){ if(!id) localStorage.removeItem(STORAGE_ACTIVE_CAJA); else localStorage.setItem(STORAGE_ACTIVE_CAJA, id); }

function openCaja(employee){
  const cajas = getCajas();
  const id = Date.now().toString() + '_' + Math.random().toString(36).slice(2,8);
  const caja = { id, employee, openedAt: new Date().toISOString(), closedAt: null };
  cajas.push(caja);
  saveCajas(cajas);
  setActiveCajaId(id);
  // update UI state when opening
  try{ if(typeof updateCajaUIState === 'function') updateCajaUIState(); } catch(e){}
  if(typeof refreshActiveCajaInfo === 'function') try{ refreshActiveCajaInfo(); } catch(e){}
  return id;
}

// Indica si una caja (por id) está marcada como cerrada
function isCajaClosed(cajaId){
  if(!cajaId) return false;
  const cajas = getCajas();
  const caja = cajas.find(c => c.id === cajaId);
  if(!caja) return false;
  return !!caja.closedAt; // true si tiene fecha de cierre
}

function closeCajaPartial(cajaId){
  const cajas = getCajas();
  const caja = cajas.find(c => c.id === cajaId);
  if(!caja){ alert('Caja no encontrada'); return; }
  const now = new Date().toISOString();
  // Gather history items that belong to this caja (i.e., exits recorded with cajaId)
  const history = getHistory();
  let cajaHistory = history.filter(h => h.cajaId === cajaId);
  // Fallback: if no history items matched by cajaId (possible if entries were recorded without cajaId),
  // try matching by cajaEmployee name as a best-effort fallback.
  if(cajaHistory.length === 0){
    cajaHistory = history.filter(h => h.cajaEmployee && caja.employee && h.cajaEmployee === caja.employee);
  }

  // compute totals per type and total amount
  const totals = { total: 0, byType: {}, count: 0, countsByType: {} };
  cajaHistory.forEach(h => {
    totals.total += Number(h.fee || 0);
    totals.byType[h.type] = (totals.byType[h.type] || 0) + Number(h.fee || 0);
    totals.countsByType[h.type] = (totals.countsByType[h.type] || 0) + 1;
  });
  totals.count = cajaHistory.length;

  // generate PDF for this caja
  createPDFReport(`Cierre parcial - Caja ${caja.employee}`, cajaHistory, totals, `cierre_parcial_${caja.employee}_${(new Date()).toISOString().slice(0,19).replace(/[:T]/g,'-')}.pdf`);

  // mark caja closed
  caja.closedAt = now;
  saveCajas(cajas);
  // unset active caja
  setActiveCajaId(null);
  // update UI state when closing
  try{ if(typeof updateCajaUIState === 'function') updateCajaUIState(); } catch(e){}
  if(typeof refreshActiveCajaInfo === 'function') try{ refreshActiveCajaInfo(); } catch(e){}
  if(messageDiv) {
    // build a short breakdown string like 'autos 5, camionetas 2 (total: 123.00)'
    const parts = [];
    Object.keys(totals.countsByType).forEach(t => {
      parts.push(`${t}: ${totals.countsByType[t]} ( ${roundToCents(totals.byType[t] || 0)} )`);
    });
    messageDiv.textContent = `Caja cerrada parcial: ${caja.employee}. Vehículos en cierre: ${totals.count}. ${parts.join(' · ')}`;
  }
  // ensure a full refresh so UI matches closed state
  try{ location.reload(); } catch(e){ /* ignore */ }
}

function closeTotal(){
  const history = getHistory();
  const entries = getEntries();
  const today = new Date();
  const todayStr = today.toISOString().slice(0,10);

  // Gather all history items from today (based on exitAt local date string)
  const todaysHistory = history.filter(h => (new Date(h.exitAt)).toISOString().slice(0,10) === todayStr);

  const totals = { total: 0, byType: {}, byCaja: {} };
  todaysHistory.forEach(h => {
    totals.total += Number(h.fee || 0);
    totals.byType[h.type] = (totals.byType[h.type] || 0) + Number(h.fee || 0);
    if(h.cajaId){ totals.byCaja[h.cajaId] = totals.byCaja[h.cajaId] || { employee: h.cajaEmployee || 'N/A', total: 0 }; totals.byCaja[h.cajaId].total += Number(h.fee || 0); }
  });

  // add counts by type
  totals.countsByType = {};
  todaysHistory.forEach(h => { totals.countsByType[h.type] = (totals.countsByType[h.type] || 0) + 1; });
  totals.count = todaysHistory.length;

  // Count active vehicles inside
  const insideCount = entries.length;
  if(insideCount > 0){
    if(!confirm(`Hay ${insideCount} vehículos dentro. El cierre total excluirá estos vehículos de los totales. Desea continuar?`)) return;
  }
  // If there's an active caja, close it as part of the total close
  const nowIso = new Date().toISOString();
  const activeCajaId = getActiveCajaId();
  if(activeCajaId){
    const cajas = getCajas();
    const caja = cajas.find(c => c.id === activeCajaId);
    if(caja){
      caja.closedAt = nowIso;
      saveCajas(cajas);
    }
    // unset active caja
    setActiveCajaId(null);
  }

  // generate global PDF (grouped by caja)
  // attach info about excluded inside vehicles for the report
  totals.insideExcluded = insideCount;
  createPDFReport(`Cierre total - ${todayStr}`, todaysHistory, totals, `cierre_total_${todayStr}.pdf`);

  // After final close, clear the history (finalization) and update UI
  try{
    saveHistory([]); // clear history storage as requested
  } catch(e){ console.error('No se pudo limpiar el historial tras cierre total:', e); }

  // update UI state when doing a total close
  try{ if(typeof updateCajaUIState === 'function') updateCajaUIState(); } catch(e){}
  if(typeof refreshActiveCajaInfo === 'function') try{ refreshActiveCajaInfo(); } catch(e){}

  if(messageDiv) {
    const parts = [];
    Object.keys(totals.countsByType).forEach(t => { parts.push(`${t}: ${totals.countsByType[t]} ( ${roundToCents(totals.byType[t] || 0)} )`); });
    messageDiv.textContent = `Cierre total generado para ${todayStr}. Vehículos en cierre: ${totals.count}. Excluidos: ${insideCount}. ${parts.join(' · ')}`;
  }
  // reload to ensure UI and state reflect final closure and cleared history
  try{ location.reload(); } catch(e){ /* ignore */ }
}

// create a simple PDF report using jsPDF (client-side). items: array of history rows
function createPDFReport(title, items, totals, filename){
  try{
    const { jsPDF } = window.jspdf || {};
    if(!jsPDF){ alert('jsPDF no está disponible. Asegúrese de que está cargado.'); return; }
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(title, 14, 18);
    doc.setFontSize(10);
    doc.text(`Generado: ${new Date().toLocaleString()}`, 14, 26);

    let y = 36;
    const lineHeight = 6;
    // header
    doc.setFontSize(10);
    doc.text('Patente', 14, y);
    doc.text('Tipo', 60, y);
    doc.text('Entrada', 90, y);
    doc.text('Salida', 130, y);
    doc.text('Total', 175, y);
    y += lineHeight;

    // Group items by caja (partial closures) so the PDF separates cajas
    const cajas = getCajas();
    const groups = {};
    items.forEach(h => {
      const key = h.cajaId || 'sin_caja';
      groups[key] = groups[key] || [];
      groups[key].push(h);
    });

    // Iterate groups in a stable order: cajas with names first, then 'sin_caja'
    const orderedKeys = Object.keys(groups).sort((a,b) => {
      if(a === 'sin_caja') return 1;
      if(b === 'sin_caja') return -1;
      // try to find employee names for nicer ordering
      const ca = cajas.find(c => c.id === a);
      const cb = cajas.find(c => c.id === b);
      const na = ca ? (ca.employee||'') : '';
      const nb = cb ? (cb.employee||'') : '';
      return na.localeCompare(nb);
    });

    // helper to format date/time for PDF (no seconds)
    function formatDateForPdf(d){
      try{
        const dt = new Date(d);
        return dt.toLocaleString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      } catch(e){ return ''+d; }
    }

    orderedKeys.forEach((key, ki) => {
      const groupItems = groups[key];
      // subheader per caja
      if(y > 270){ doc.addPage(); y = 20; }
      let cajaLabel = 'Sin caja';
      if(key !== 'sin_caja'){
        const c = cajas.find(cc => cc.id === key);
        cajaLabel = c ? `Caja: ${c.employee} · abierta: ${new Date(c.openedAt).toLocaleString()}${c.closedAt ? ' · cerrada: ' + new Date(c.closedAt).toLocaleString() : ''}` : `Caja: ${key}`;
      }
      doc.setFontSize(11);
      doc.text(cajaLabel, 14, y);
      y += lineHeight;

      // small table header for this group
      doc.setFontSize(10);
      doc.text('Patente', 14, y);
      doc.text('Tipo', 60, y);
      doc.text('Entrada', 90, y);
      doc.text('Salida', 130, y);
      doc.text('Min', 160, y);
      doc.text('Total', 175, y);
      y += lineHeight;

      groupItems.forEach(h => {
        if(y > 280){ doc.addPage(); y = 20; }
        doc.text((h.displayPlate||h.basePlate||'').toString(), 14, y);
        doc.text((h.type||'').toString(), 60, y);
        doc.text(formatDateForPdf(h.entryAt), 90, y);
        doc.text(formatDateForPdf(h.exitAt), 130, y);
        doc.text((h.minutes||'').toString(), 160, y);
        // Show ERROR note instead of 0.00 when note indicates error
        let feeText = (h.fee !== undefined && h.fee !== null) ? (''+h.fee) : '0.00';
        if((h.fee === 0 || feeText === '0' || feeText === '0.00') && h.note){
          feeText = `ERROR${h.note ? (': ' + h.note) : ''}`;
        }
        doc.text(feeText.toString(), 175, y);
        y += lineHeight;
      });

      // per-group spacing
      y += lineHeight;
    });

    // Totals summary
    y += lineHeight;
    doc.setFontSize(11);
    doc.text('Resumen', 14, y); y += lineHeight;
    doc.setFontSize(10);
    // If totals include a count, show it
    if(typeof totals.count !== 'undefined'){
      doc.text(`Cantidad de vehículos en el cierre: ${totals.count}`, 14, y); y += lineHeight;
    }
    if(totals.byType){
      // If countsByType exists, show 'type: count (amount)'
      if(totals.countsByType){
        Object.keys(totals.countsByType).forEach(t => { doc.text(`${t}: ${totals.countsByType[t]} ( ${roundToCents(totals.byType[t] || 0)} )`, 16, y); y += lineHeight; });
      } else {
        Object.keys(totals.byType).forEach(t => { doc.text(`${t}: ${roundToCents(totals.byType[t])}`, 16, y); y += lineHeight; });
      }
    }
    if(typeof totals.total !== 'undefined'){
      doc.text(`Total: ${roundToCents(totals.total)}`, 14, y); y += lineHeight;
    }

    // If totals mention excluded inside vehicles (from closeTotal), show it
    if(typeof totals.insideExcluded !== 'undefined'){
      doc.text(`Vehículos dentro excluidos del cierre: ${totals.insideExcluded}`, 14, y); y += lineHeight;
    }

    doc.save(filename || `reporte_${Date.now()}.pdf`);
  } catch(e){ console.error('Error generando PDF:', e); alert('Error generando PDF: ' + e.message); }
}

// --- Registro de entrada ---
function registerEntry(basePlate, type = 'auto'){
  const entries = getEntries();
  // Contar cuántas entradas activas tienen la misma basePlate
  const sameCount = entries.filter(e => e.basePlate === basePlate).length;

  // Primera = se muestra tal cual, segunda = (1) BASE, tercera = (2) BASE, etc.
  const displayPlate = sameCount === 0 ? basePlate : `(${sameCount}) ${basePlate}`;

  const id = Date.now().toString() + '_' + Math.random().toString(36).slice(2,8);
  // Attach active caja info (if any) at time of entry
  const cajaId = getActiveCajaId();
  const cajas = getCajas();
  const caja = cajaId ? cajas.find(c => c.id === cajaId) : null;
  const cajaEmployee = caja ? caja.employee : null;
  entries.push({ id, basePlate, displayPlate, type, entryAt: new Date().toISOString(), cajaId: cajaId || null, cajaEmployee: cajaEmployee || null });
  saveEntries(entries);
  updateUI();
}

// --- Salida ---
function exitVehicle(id){
  const entries = getEntries();
  const idx = entries.findIndex(e => e.id === id);
  if(idx === -1) { alert('No se encontró la patente en el estacionamiento.'); return; }
  const entry = entries[idx];
  // Require an active caja to perform exit. If a caja is active, assign the exit to it.
  const activeCajaId = getActiveCajaId();
  if(!activeCajaId){
    alert('No hay caja abierta. Abra una caja antes de registrar salidas.');
    return;
  }
  const exitAt = new Date().toISOString();

  const entryDate = new Date(entry.entryAt);
  const exitDate = new Date(exitAt);
  const minutes = Math.ceil((exitDate - entryDate) / 60000);
  const prices = getPrices();
  const baseRate = Number(prices[entry.type] || prices.auto);
  const increments = Math.floor(minutes / 5);
  const incrementPerBlock = baseRate / 12; // 5 minutos = 1/12 de hora
  const fee = roundToCents(baseRate + increments * incrementPerBlock);

  // Guardar en historial
  // Record this exit under the currently active caja (so exits after reopening/new caja are attributed correctly)
  const cajas = getCajas();
  const cajaActive = cajas.find(c => c.id === activeCajaId);
  const history = getHistory();
  history.unshift({ id: entry.id, basePlate: entry.basePlate, displayPlate: entry.displayPlate, type: entry.type, entryAt: entry.entryAt, exitAt, minutes, fee, cajaId: activeCajaId || entry.cajaId || null, cajaEmployee: cajaActive ? cajaActive.employee : (entry.cajaEmployee || null), note: null });
  saveHistory(history);

  // Remover de entradas
  entries.splice(idx,1);
  saveEntries(entries);
  updateUI();
  updateUI();

  alert(`Patente: ${entry.displayPlate}\nTipo: ${entry.type}\nTiempo: ${formatMinutes(minutes)}\nTotal: ${fee}`);
}

// Registrar salida de tipo 'error' (tarifa 0) -> guardar nota 'error' y segundos precisos
function exitVehicleError(id){
  const entries = getEntries();
  const idx = entries.findIndex(e => e.id === id);
  if(idx === -1) { alert('No se encontró la patente en el estacionamiento.'); return; }
  const entry = entries[idx];
  // Require an active caja to perform exit. If a caja is active, assign the exit to it.
  const activeCajaId = getActiveCajaId();
  if(!activeCajaId){
    alert('No hay caja abierta. Abra una caja antes de registrar salidas.');
    return;
  }
  // Require a reason/note for ERROR exits
  const reason = prompt('Ingrese la nota/razón por la cual marca la salida como ERROR (obligatorio):');
  if(reason === null) return; // cancelled
  if(!reason.trim()) { alert('Debe ingresar una razón para marcar como ERROR. Operación cancelada.'); return; }
  const exitAt = new Date().toISOString();

  const entryDate = new Date(entry.entryAt);
  const exitDate = new Date(exitAt);
  const minutes = Math.ceil((exitDate - entryDate) / 60000);

  const fee = roundToCents(0);
  const cajas = getCajas();
  const cajaActive = cajas.find(c => c.id === activeCajaId);
  const history = getHistory();
  history.unshift({ id: entry.id, basePlate: entry.basePlate, displayPlate: entry.displayPlate, type: entry.type, entryAt: entry.entryAt, exitAt, minutes, fee, cajaId: activeCajaId || entry.cajaId || null, cajaEmployee: cajaActive ? cajaActive.employee : (entry.cajaEmployee || null), note: reason.trim() });
  saveHistory(history);

  // Remover de entradas
  entries.splice(idx,1);
  saveEntries(entries);
  updateUI();

  alert(`Salida marcada como ERROR para ${entry.displayPlate}. Nota guardada. (tarifa 0)`);
}

// Eliminar una entrada manualmente (por ejemplo para registros corruptos)
function deleteEntry(id){
  const entries = getEntries();
  const idx = entries.findIndex(e => e.id === id);
  if(idx === -1){
    // intentar buscar por displayPlate como fallback
    const fallbackIdx = entries.findIndex(e => (e.displayPlate || e.basePlate) === id || e.basePlate === id);
    if(fallbackIdx === -1){
      alert('No se encontró la entrada para eliminar.');
      return;
    }
    entries.splice(fallbackIdx,1);
  } else {
    entries.splice(idx,1);
  }
  saveEntries(entries);
  updateUI();
}

// --- UI ---
function updateUI(){
  // entradas
  const entries = getEntries();
  entriesTableBody.innerHTML = '';
  // read current search query
  const q = (searchInput && searchInput.value) ? searchInput.value.trim().toUpperCase() : '';
  // filter entries based on query (partial matches on basePlate or displayPlate)
  const filtered = entries.filter(e => {
    if(!q) return true;
    const base = (e.basePlate || '').toString().toUpperCase();
    const disp = (e.displayPlate || '').toString().toUpperCase();
    // if query is only digits, match numeric substring in base
    if(/^\d+$/.test(q)){
      return base.includes(q) || disp.includes(q);
    }
    // otherwise match any partial text
    return base.includes(q) || disp.includes(q);
  });

  filtered.forEach(e => {
    const tr = document.createElement('tr');
    const entryDate = new Date(e.entryAt);
    const minutes = Math.ceil((Date.now() - entryDate.getTime()) / 60000);
    const prices = getPrices();
    const baseRate = Number(prices[e.type] || prices.auto);

    // Cargo en vivo: tarifa base al entrar + incrementos por cada bloque de 5 min
    const increments = Math.floor(minutes / 5);
    const incrementPerBlock = baseRate / 12; // 5 minutos = 1/12 h
    const currentFee = roundToCents(baseRate + increments * incrementPerBlock);

    // If there is an active caja, allow exits; otherwise hide/disable exit actions
    const activeCajaPresent = !!getActiveCajaId();
    const blocked = !activeCajaPresent;
    tr.innerHTML = `
      <td>${e.displayPlate}${blocked ? ' <span style="color:#b00;font-size:0.9em">(sin caja abierta)</span>' : ''}</td>
      <td>${(e.type || 'auto')}</td>
      <td class="small">${formatDate(entryDate)}</td>
      <td class="small">${formatMinutes(minutes)}</td>
      <td class="small">${currentFee}</td>
      <td>
        <button class="action-btn exit-btn" ${blocked ? 'disabled' : ''} onclick="exitConfirmById('${e.id}')">${blocked ? 'Salida (bloqueada)' : 'Salida'}</button>
        <button class="action-btn" style="background:#777;color:#fff;margin-left:6px;" ${blocked ? 'disabled' : ''} onclick="exitConfirmErrorById('${e.id}')">Error</button>
      </td>
    `;
    entriesTableBody.appendChild(tr);
  });

  // historial (solo si la tabla existe en esta página)
  if(historyTableBody){
    const history = getHistory();
    historyTableBody.innerHTML = '';
    history.forEach(h => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${h.displayPlate || h.basePlate}</td>
        <td>${h.type || 'auto'}</td>
        <td class="small">${formatDate(new Date(h.entryAt))}</td>
        <td class="small">${formatDate(new Date(h.exitAt))}</td>
        <td class="small">${formatMinutes(h.minutes)}</td>
        <td>${h.fee}</td>
      `;
      historyTableBody.appendChild(tr);
    });
  }
}

// --- Utilidades ---
function formatDate(d){
  return d.toLocaleString();
}
function formatMinutes(mins){
  if(mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs} h` : `${hrs} h ${rem} min`;
}
function roundToCents(n){
  return (Math.round(n * 100) / 100).toFixed(2);
}

// Hacer funciones accesibles desde HTML
window.exitVehicle = exitVehicle;
window.registerEntry = registerEntry;
window.exitVehicleError = exitVehicleError;
window.openCaja = openCaja;
window.closeCajaPartial = closeCajaPartial;
window.closeTotal = closeTotal;
// deleteEntry removed — no longer exposed

// --- Prompt-based exit helpers: ask user for patente/id then resolve entry ---
function findEntriesByIdentifier(input){
  if(!input) return [];
  const q = input.trim().toUpperCase();
  const entries = getEntries();
  // try exact id match first
  const byId = entries.filter(e => e.id === q);
  if(byId.length) return byId;

  // exact match by displayPlate or basePlate
  const exact = entries.filter(e => {
    const base = (e.basePlate || '').toString().toUpperCase();
    const disp = (e.displayPlate || '').toString().toUpperCase();
    return disp === q || base === q;
  });
  if(exact.length) return exact;

  // If input is only digits, match basePlate that endsWith the input (avoids matching 123 -> 1234)
  if(/^\d+$/.test(q)){
    const numericMatches = entries.filter(e => {
      const base = (e.basePlate || '').toString().toUpperCase();
      const disp = (e.displayPlate || '').toString().toUpperCase();
      return base.endsWith(q) || disp.endsWith(q);
    });
    if(numericMatches.length) return numericMatches;
  }

  // Fallback: contains match (less preferred)
  const contains = entries.filter(e => {
    const base = (e.basePlate || '').toString().toUpperCase();
    const disp = (e.displayPlate || '').toString().toUpperCase();
    return base.includes(q) || disp.includes(q);
  });
  return contains;
}

function promptAndExit(){
  const input = prompt('Ingrese ID del vehículo (patente completa, parte o id interno):');
  if(input === null) return; // cancel
  const matches = findEntriesByIdentifier(input);
  if(matches.length === 0){ alert('No se encontró ninguna entrada para: ' + input); return; }

  // If multiple matches, ask which by number; otherwise confirm single
  if(matches.length > 1){
    let list = 'Se encontraron varias coincidencias:\n';
    matches.forEach((m,i) => { list += `${i+1}) ${m.displayPlate} — ${m.type} — entrada: ${new Date(m.entryAt).toLocaleString()}\n`; });
    const sel = prompt(list + '\nIngrese el número de la fila a cerrar (1-' + matches.length + '):');
    if(sel === null) return;
    const idx = parseInt(sel,10) - 1;
    if(isNaN(idx) || idx < 0 || idx >= matches.length){ alert('Selección inválida.'); return; }
    const chosen = matches[idx];
    const cf = calculateFeeForEntry(chosen);
    if(confirm(`Patente: ${chosen.displayPlate}\nTipo: ${chosen.type}\nTiempo: ${formatMinutes(cf.minutes)}\nTotal a pagar: ${cf.fee}\n\n¿Confirmar salida?`)){
      exitVehicle(chosen.id);
    }
    return;
  }

  // single match
  const chosenSingle = matches[0];
  const cfSingle = calculateFeeForEntry(chosenSingle);
  if(confirm(`Patente: ${chosenSingle.displayPlate}\nTipo: ${chosenSingle.type}\nTiempo: ${formatMinutes(cfSingle.minutes)}\nTotal a pagar: ${cfSingle.fee}\n\n¿Confirmar salida?`)){
    exitVehicle(chosenSingle.id);
  }
}

function promptAndExitError(){
  const input = prompt('Ingrese ID del vehículo (patente completa, parte o id interno) para marcar como ERROR:');
  if(input === null) return; // cancel
  const matches = findEntriesByIdentifier(input);
  if(matches.length === 0){ alert('No se encontró ninguna entrada para: ' + input); return; }
  // If multiple matches, show numbered list to choose; otherwise confirm single
  if(matches.length > 1){
    let list = 'Se encontraron varias coincidencias:\n';
    matches.forEach((m,i) => { list += `${i+1}) ${m.displayPlate} — ${m.type} — entrada: ${new Date(m.entryAt).toLocaleString()}\n`; });
    const sel = prompt(list + '\nIngrese el número de la fila a marcar como ERROR (1-' + matches.length + '):');
    if(sel === null) return;
    const idx = parseInt(sel,10) - 1;
    if(isNaN(idx) || idx < 0 || idx >= matches.length){ alert('Selección inválida.'); return; }
    const chosen = matches[idx];
    if(confirm(`Marcar salida por ERROR para:\nPatente: ${chosen.displayPlate}\nTipo: ${chosen.type}\nTiempo: ${formatMinutes(Math.ceil((new Date() - new Date(chosen.entryAt))/60000))}\n\nEsto registrará tarifa 0. ¿Continuar?`)){
      exitVehicleError(chosen.id);
    }
    return;
  }

  const chosenErr = matches[0];
  if(confirm(`Marcar salida por ERROR para:\nPatente: ${chosenErr.displayPlate}\nTipo: ${chosenErr.type}\nTiempo: ${formatMinutes(Math.ceil((new Date() - new Date(chosenErr.entryAt))/60000))}\n\nEsto registrará tarifa 0. ¿Continuar?`)){
    exitVehicleError(chosenErr.id);
  }
}

window.promptAndExit = promptAndExit;
window.promptAndExitError = promptAndExitError;
// --- Deletion helper: requires typing exact patente to confirm deletion ---
function promptAndDelete(){
  const input = prompt('Ingrese la patente exacta a eliminar (ej. ABC123):');
  if(input === null) return;
  const q = input.trim().toUpperCase();
  if(!q){ alert('Patente vacía.'); return; }
  const matches = findEntriesByIdentifier(q);
  if(matches.length === 0){ alert('No se encontró ninguna entrada para: ' + q); return; }
  if(matches.length > 1){
    let list = 'Se encontraron varias coincidencias:\n';
    matches.forEach((m,i) => { list += `${i+1}) ${m.displayPlate} — ${m.type} — entrada: ${new Date(m.entryAt).toLocaleString()}\n`; });
    const sel = prompt(list + '\nIngrese el número de la fila a eliminar (1-' + matches.length + '):');
    if(sel === null) return;
    const idx = parseInt(sel,10) - 1;
    if(isNaN(idx) || idx < 0 || idx >= matches.length){ alert('Selección inválida.'); return; }
    const chosen = matches[idx];
    const confirmPlate = prompt(`Para confirmar, escriba la patente exacta: ${chosen.displayPlate}`);
    if(confirmPlate === null) return;
    if(confirmPlate.trim().toUpperCase() !== (chosen.displayPlate || chosen.basePlate || '').toUpperCase()){ alert('Patente ingresada no coincide. Cancelado.'); return; }
    deleteEntry(chosen.id);
    alert('Entrada eliminada.');
    return;
  }
  // single match: require exact plate typing
  const chosen = matches[0];
  const confirmPlate = prompt(`Para confirmar, escriba la patente exacta: ${chosen.displayPlate}`);
  if(confirmPlate === null) return;
  if(confirmPlate.trim().toUpperCase() !== (chosen.displayPlate || chosen.basePlate || '').toUpperCase()){ alert('Patente ingresada no coincide. Cancelado.'); return; }
  deleteEntry(chosen.id);
  alert('Entrada eliminada.');
}
window.promptAndDelete = promptAndDelete;

// --- Confirm-by-id exit functions (per-row) ---
function calculateFeeForEntry(entry){
  const entryDate = new Date(entry.entryAt);
  const minutes = Math.ceil((Date.now() - entryDate.getTime()) / 60000);
  const prices = getPrices();
  const baseRate = Number(prices[entry.type] || prices.auto);
  const increments = Math.floor(minutes / 5);
  const incrementPerBlock = baseRate / 12;
  const fee = roundToCents(baseRate + increments * incrementPerBlock);
  return { fee, minutes };
}

function exitConfirmById(id){
  const entries = getEntries();
  const entry = entries.find(e => e.id === id);
  if(!entry){ alert('Entrada no encontrada.'); return; }
  const { fee, minutes } = calculateFeeForEntry(entry);
  const ok = confirm(`Patente: ${entry.displayPlate}\nTipo: ${entry.type}\nTiempo: ${formatMinutes(minutes)}\nTotal a pagar: ${fee}\n\n¿Confirmar salida?`);
  if(ok) exitVehicle(id);
}

function exitConfirmErrorById(id){
  const entries = getEntries();
  const entry = entries.find(e => e.id === id);
  if(!entry){ alert('Entrada no encontrada.'); return; }
  const minutes = Math.ceil((Date.now() - new Date(entry.entryAt).getTime()) / 60000);
  const ok = confirm(`Marcar salida por ERROR para:\nPatente: ${entry.displayPlate}\nTipo: ${entry.type}\nTiempo: ${formatMinutes(minutes)}\n\nEsto registrará tarifa 0. ¿Continuar?`);
  if(ok) exitVehicleError(id);
}

window.exitConfirmById = exitConfirmById;
window.exitConfirmErrorById = exitConfirmErrorById;
