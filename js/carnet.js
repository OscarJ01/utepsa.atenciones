import './app.js?v=80';
const core = window.SAECore;
if (!core) throw new Error('No se pudo inicializar el contexto SAE.');
const { state, appId, firebaseSdk } = core;
const { collection, doc, setDoc, deleteDoc, onSnapshot } = firebaseSdk;
const CARNET_COLLECTIONS = { expedientes: 'carnet_expedientes', permisos: 'carnet_permisos', especiales: 'carnet_especiales' };
const carnetUnsubscribers = [];
let carnetInitialized = false;

function carnetRef(kind) {
  return collection(state.firebase.db, 'artifacts', appId, 'public', 'data', CARNET_COLLECTIONS[kind]);
}

function isCurrentUserAdmin() {
  const u = state.currentUser;
  if (!u) return false;
  const role = String(u.role || u.rol || '').toLowerCase();
  const email = String(u.email || '').toLowerCase();
  return role === 'administrador' || role === 'admin' || email === 'oscarjunior0327@gmail.com';
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function persistCarnet(kind, item) {
  if (!state.firebase.db || !state.currentUser) return Promise.reject(new Error('La sesión no está conectada.'));
  const payload = { ...item, asesorUid: state.currentUser.uid, asesor: state.currentUser.name || state.currentUser.email || 'Asesor SAE', updatedAt: Date.now() };
  return setDoc(doc(carnetRef(kind), item.id), payload, { merge: true });
}

function startCarnetSync() {
  if (!state.firebase.db || !state.currentUser || carnetInitialized) return;
  carnetInitialized = true;
  Object.keys(CARNET_COLLECTIONS).forEach((kind) => {
    const unsubscribe = onSnapshot(carnetRef(kind), (snapshot) => {
      const items = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
     if (kind === 'expedientes') expedientes = items.sort(compareExpedientesDesc);
      if (kind === 'permisos') permisos = items.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
      if (kind === 'especiales') especiales = items.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
      refreshAllCarnetViews();
      renderPermisos();
      renderEspeciales();
    }, (error) => {
      console.error('Error sincronizando carnet:', error);
      showToast('No se pudieron sincronizar los registros. Revise las reglas de Firestore.', 'bg-[#C8102E]');
    });
    carnetUnsubscribers.push(unsubscribe);
  });
}

window.SAECarnet = {
  initialize: startCarnetSync,
  destroy() {
    carnetUnsubscribers.splice(0).forEach((unsubscribe) => unsubscribe());
    carnetInitialized = false;
  }
};

const MOTIVOS = [
  { key: 'NUEVO', label: 'NUEVO', recargoDefault: false },
  { key: 'PERDIDO', label: 'PERDIDO', recargoDefault: true },
  { key: 'DETERIORO', label: 'DETERIORO', recargoDefault: true },
  { key: 'REINGRESANTE', label: 'REINGRESANTE', recargoDefault: false },
  { key: 'CAMBIO_PENSUM', label: 'CAMBIO PENSUM', recargoDefault: false },
  { key: 'CAMBIO_CARRERA', label: 'CAMBIO CARRERA', recargoDefault: false },
  { key: 'FALLADO', label: 'FALLADO / PRUEBA', recargoDefault: false },
  { key: 'INTERCAMBIO', label: 'INTERCAMBIO', recargoDefault: false }
];

const todayISO = new Date().toISOString().slice(0, 10);

let expedientes = [];
let permisos = [];
let especiales = [];

let selectedMotivo = '';
let currentFilter = 'ALL';
let activeExpedienteId = null;
Object.defineProperty(window, 'activeExpedienteId', {
  get: () => activeExpedienteId,
  set: (v) => { activeExpedienteId = v; }
});
const reportCharts = { motivos: null, asesores: null, estados: null };

function normalizeCode(raw) {
  const cleaned = String(raw || '').toUpperCase().replace(/[^0-9A]/g, '').replace(/^0+/, '');
  let out = '';
  for (const ch of cleaned) {
    if (/\d/.test(ch) && out.length < 6 && !out.endsWith('A')) out += ch;
    else if (ch === 'A' && out.length === 5) out += ch;
  }
  return out;
}
window.normalizeCode = normalizeCode;

function isValidCode(code) {
  return /^(?:\d{4,6}|\d{5}A)$/.test(code);
}

function showToast(msg, bg = 'bg-slate-900') {
  const box = document.getElementById('toast-box');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `pointer-events-auto ${bg} text-white px-4 py-3 rounded-2xl shadow-lg text-xs font-bold flex items-center justify-between gap-2 animate-fade`;
  el.innerHTML = `<span>${msg}</span><button type="button" onclick="this.parentElement.remove()" class="opacity-75">✕</button>`;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

window.switchSubTab = function (tab) {
  ['atencion', 'historial', 'reportes', 'permisos', 'especiales'].forEach(t => {
    const viewEl = document.getElementById(`subview-${t}`);
    if (viewEl) viewEl.classList.toggle('hidden', t !== tab);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (btn) {
      btn.className = t === tab
        ? 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#C8102E] text-white shadow-sm transition'
        : 'px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 transition';
    }
  });
  if (tab === 'historial') renderHistorialTable();
  if (tab === 'reportes') renderCarnetReport();
};

function renderMotivosGrid() {
  const hint = document.getElementById('motivo-selected-hint');
  const motObj = MOTIVOS.find(m => m.key === selectedMotivo);
  if (hint) {
    hint.textContent = motObj ? `Seleccionado: ${motObj.label}` : 'Ninguno seleccionado';
    hint.className = motObj ? 'text-[11px] font-extrabold text-[#C8102E]' : 'text-[11px] font-bold text-slate-400';
  }

  const grid = document.getElementById('motivos-grid');
  if (!grid) return;

  grid.innerHTML = MOTIVOS.map(m => {
    const active = selectedMotivo === m.key;
    return `
      <button
        type="button"
        onclick="selectMotivo('${m.key}')"
        class="p-2.5 rounded-xl border-2 text-center text-[11px] font-extrabold transition ${
          active ? 'bg-[#C8102E] border-[#C8102E] text-white shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#C8102E]'
        }"
      >
        ${m.label}
      </button>
    `;
  }).join('');
}

window.selectMotivo = function (key) {
  selectedMotivo = key;
  renderMotivosGrid();
  const mot = MOTIVOS.find(m => m.key === key);
  const recargoEl = document.getElementById('new-recargo');
  if (recargoEl) recargoEl.checked = Boolean(mot?.recargoDefault);
  syncNewCarnetFlowUI();
};

window.syncNewCarnetFlowUI = function () {
  const recargoEl = document.getElementById('new-recargo');
  const directBox = document.getElementById('new-direct-delivery-box');
  const codeInput = document.getElementById('new-codigo-tarjeta');
  const entregCheck = document.getElementById('new-entregado-check');
  const submitBtn = document.getElementById('btn-save-new-carnet');

  const hasRecargo = Boolean(recargoEl?.checked);
  if (directBox) directBox.classList.toggle('hidden', hasRecargo);
  if (codeInput) codeInput.required = !hasRecargo;
  if (entregCheck) entregCheck.required = !hasRecargo;

  if (submitBtn) {
    if (hasRecargo) {
      submitBtn.className = 'w-full py-3.5 px-5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md transition';
      submitBtn.textContent = 'Registrar Recargo → Guardar como PAGO PENDIENTE';
    } else {
      submitBtn.className = 'w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition';
      submitBtn.textContent = 'Asignar Código y Marcar ENTREGADO';
    }
  }
};

function parseExpedienteDateTimeMs(exp) {
  const hist = Array.isArray(exp?.historial) ? exp.historial : [];
  const lastMove = hist[hist.length - 1] || {};
  const rawDate = String(lastMove.fecha || exp?.fecha || '').trim();
  const rawTime = String(lastMove.hora || '00:00').trim();
  const normalizedTime = /^\d{1,2}:\d{2}(:\d{2})?$/.test(rawTime)
    ? rawTime.split(':').map((part, idx) => idx === 0 ? part.padStart(2, '0') : part.padStart(2, '0')).join(':')
    : '00:00';

  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const [hh = '00', mm = '00', ss = '00'] = normalizedTime.split(':');
    const parsed = new Date(`${rawDate}T${hh}:${mm}:${ss}`).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function getLatestActivityMs(exp) {
  const upd = Number(exp?.updatedAt) || 0;
  const dt = parseExpedienteDateTimeMs(exp);
  return Math.max(upd, dt);
}

function compareExpedientesDesc(a, b) {
  const actA = getLatestActivityMs(a);
  const actB = getLatestActivityMs(b);
  if (actB !== actA) return actB - actA;

  const dtA = parseExpedienteDateTimeMs(a);
  const dtB = parseExpedienteDateTimeMs(b);
  if (dtB !== dtA) return dtB - dtA;

  return String(b?.id || '').localeCompare(String(a?.id || ''));
}

function getLatestExpedienteForStudent(registro) {
  const matches = expedientes.filter(e => e.registro === registro);
  return matches.length ? [...matches].sort(compareExpedientesDesc)[0] : null;
}

window.onStudentLookup = function (rawVal, forceNew = false) {
  const clean = normalizeCode(rawVal);
  const regInput = document.getElementById('input-registro');
  if (regInput) regInput.value = clean;

  const existingBox = document.getElementById('mode-existing-expediente');
  const newForm = document.getElementById('mode-new-carnet');

  if (!isValidCode(clean) || forceNew) {
    activeExpedienteId = null;
    if (existingBox) existingBox.classList.add('hidden');
    if (newForm) newForm.classList.remove('hidden');
    return;
  }

  const found = getLatestExpedienteForStudent(clean);
  if (!found) {
    activeExpedienteId = null;
    if (existingBox) existingBox.classList.add('hidden');
    if (newForm) newForm.classList.remove('hidden');
    return;
  }

  activeExpedienteId = found.id;
  if (newForm) newForm.classList.add('hidden');
  if (existingBox) existingBox.classList.remove('hidden');
  renderActiveExpediente(found);
};

window.forceNewCarnetForm = function () {
  const regVal = document.getElementById('input-registro')?.value || '';
  onStudentLookup(regVal, true);
  showToast('Modo nuevo trámite habilitado para este estudiante.', 'bg-slate-800');
};

function renderActiveExpediente(exp) {
  const badgeStyles = {
    'PAGO PENDIENTE': 'bg-amber-50 text-amber-800 border-amber-300',
    'ENTREGADO': 'bg-emerald-50 text-emerald-800 border-emerald-300',
    'POR REVISAR': 'bg-indigo-50 text-indigo-800 border-indigo-200'
  };
  const labelMap = {
    'PAGO PENDIENTE': 'PAGO PENDIENTE',
    'ENTREGADO': 'ENTREGADO',
    'POR REVISAR': 'POR REVISAR (SISTEMAS)'
  };

  setText('exp-motivo', `MOTIVO: ${exp.motivo}`);
  const badge = document.getElementById('exp-estado-badge');
  if (badge) {
    badge.textContent = labelMap[exp.estado] || exp.estado;
    badge.className = `px-3 py-1 rounded-full text-xs font-extrabold border ${badgeStyles[exp.estado] || ''}`;
  }

  setText('exp-codigo', exp.codigoTarjeta || 'Sin código asignado aún');
  setText(
    'exp-carnet-fisico',
    exp.estado === 'POR REVISAR'
      ? (exp.dejoCarnet ? 'Dejó carnet físico' : 'Con el estudiante')
      : 'Con el estudiante'
  );

  const nextBox = document.getElementById('exp-next-step-box');
  if (!nextBox) return;

  if (exp.estado === 'PAGO PENDIENTE') {
    nextBox.innerHTML = `
     <form onsubmit="advanceExpediente(event, '${exp.id}', 'ENTREGADO')" class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
        <p class="text-xs font-extrabold text-emerald-900">Estudiante volvió con boleta pagada</p>
        <div>
          <label class="block text-[10px] font-bold text-emerald-800 uppercase mb-1">Código de Tarjeta antes de entregar *</label>
          <input type="text" id="step-codigo" required maxlength="10" inputmode="numeric" placeholder="0005263013" oninput="this.value = this.value.replace(/\D/g, '').slice(0, 10)" class="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white font-mono text-xs font-black" />
        </div>
        <label class="inline-flex items-center gap-2 cursor-pointer select-none">
          <input type="checkbox" id="step-entregado-check" required checked class="w-4 h-4 rounded text-emerald-600" />
          <span class="text-xs font-extrabold text-emerald-900">Carnet entregado al estudiante</span>
        </label>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-[#047857] hover:bg-emerald-800 text-white text-xs font-extrabold">
          ✓ Registrar Pago y Entregar
        </button>
      </form>
    `;
  } else if (exp.estado === 'ENTREGADO') {
    nextBox.innerHTML = `
      <div class="space-y-2.5">
        ${!exp.reactualizadoDante ? `
          <form onsubmit="advanceExpediente(event, '${exp.id}', 'DANTE_REACTUALIZACION')" class="p-3.5 rounded-xl bg-slate-100 border border-slate-200 space-y-2">
            <p class="text-xs font-extrabold text-slate-900">1ra falla en molinete</p>
            <label class="inline-flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" id="step-dante-check" required checked class="w-4 h-4 rounded text-[#C8102E]" />
              <span class="text-xs font-bold text-slate-800">Reactualización en DANTE (mantiene estado ENTREGADO)</span>
            </label>
            <button type="submit" class="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold">
              Registrar Reactualización en DANTE
            </button>
          </form>
        ` : ''}

        <form onsubmit="advanceExpediente(event, '${exp.id}', 'POR REVISAR')" class="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 space-y-2">
          <p class="text-xs font-extrabold text-indigo-900">${exp.reactualizadoDante ? 'Persiste falla tras reactualización en DANTE → Derivar a Sistemas' : 'Derivar a Sistemas (POR REVISAR)'}</p>
          <label class="inline-flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" id="step-dejo-carnet" class="w-4 h-4 rounded text-indigo-600" />
            <span class="text-xs font-extrabold text-indigo-900">Dejó carnet físico</span>
          </label>
          <button type="submit" class="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold">
            Pasar a POR REVISAR (SISTEMAS)
          </button>
        </form>
      </div>
    `;
  } else if (exp.estado === 'POR REVISAR') {
    nextBox.innerHTML = `
      <form onsubmit="advanceExpediente(event, '${exp.id}', 'ENTREGADO')" class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
        <p class="text-xs font-extrabold text-emerald-900">En revisión por Sistemas</p>
        <div>
          <label class="block text-[10px] font-bold text-emerald-800 uppercase mb-1">Código de Tarjeta *</label>
          <input type="text" id="step-codigo" value="${normalizeCardCode(exp.codigoTarjeta)}" required maxlength="10" inputmode="numeric" placeholder="0005263013" oninput="this.value = this.value.replace(/\D/g, '').slice(0, 10)" class="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white font-mono text-xs font-black" />
        </div>
        <label class="inline-flex items-center gap-2 cursor-pointer select-none">
          <input type="checkbox" id="step-entregado-check" required checked class="w-4 h-4 rounded text-emerald-600" />
          <span class="text-xs font-extrabold text-emerald-900">Carnet entregado al estudiante</span>
        </label>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-[#047857] hover:bg-emerald-800 text-white text-xs font-extrabold">
          ✓ Re-entregar Carnet (ENTREGADO)
        </button>
      </form>
    `;
  }
}

function normalizeCardCode(raw) {
  return String(raw || '').replace(/\D/g, '').slice(0, 10);
}

function isValidCardCode(code) {
  return /^\d{10}$/.test(code);
}

function isCardCodeDuplicate(code, ignoreId = null) {
  if (!code) return false;
  return expedientes.some(e => e.id !== ignoreId && e.codigoTarjeta === code);
}

window.handleCreateCarnet = function (e) {
  e.preventDefault();
  const registro = normalizeCode(document.getElementById('input-registro')?.value || '');
  if (!isValidCode(registro)) {
    showToast('Ingresa un N° de registro válido (4 a 6 dígitos o 5 dígitos + A).', 'bg-[#C8102E]');
    return;
  }
  if (!selectedMotivo) {
    showToast('Selecciona un motivo de solicitud antes de guardar.', 'bg-[#C8102E]');
    return;
  }

  const fecha = document.getElementById('input-fecha')?.value || todayISO;
  const hasRecargo = Boolean(document.getElementById('new-recargo')?.checked);
  const rawCardCode = document.getElementById('new-codigo-tarjeta')?.value || '';
  const codigoTarjeta = hasRecargo ? '' : normalizeCardCode(rawCardCode);
  if (!hasRecargo && document.getElementById('new-codigo-tarjeta')) {
    document.getElementById('new-codigo-tarjeta').value = codigoTarjeta;
  }
  const entregadoCheck = !hasRecargo && Boolean(document.getElementById('new-entregado-check')?.checked);
  const obs = (document.getElementById('new-obs')?.value || '').trim().toUpperCase();

  if (!hasRecargo && (!isValidCardCode(codigoTarjeta) || !entregadoCheck)) {
    showToast('El código de tarjeta debe tener exactamente 10 dígitos (ej. 0005263013) y marcar entrega.', 'bg-[#C8102E]');
    return;
  }
  if (!hasRecargo && isCardCodeDuplicate(codigoTarjeta)) {
    showToast(`El código de tarjeta ${codigoTarjeta} ya está asignado a otro estudiante.`, 'bg-[#C8102E]');
    return;
  }

  const estado = hasRecargo ? 'PAGO PENDIENTE' : 'ENTREGADO';
  const nowMs = Date.now();
  const nowTime = new Date().toTimeString().slice(0, 5);
  const nuevoExp = {
    id: `exp-${nowMs}`,
    updatedAt: nowMs,
    fecha,
    registro,
    motivo: selectedMotivo,
    recargoGenerado: hasRecargo,
    reactualizadoDante: false,
    estado,
    codigoTarjeta,
    dejoCarnet: false,
    historial: [
      {
        fecha,
        hora: nowTime,
        accion: estado,
        nota: obs || (hasRecargo ? 'SE HIZO RECARGO · FUE A PAGAR A CAJA' : 'CARNET ENTREGADO AL ESTUDIANTE'),
        asesor: state.currentUser?.name || 'Asesor SAE'
      }
    ]
  };

  expedientes = [nuevoExp, ...expedientes.filter(item => item.id !== nuevoExp.id)];
  refreshAllCarnetViews();
  resetWorkspace();
  setTimeout(resetWorkspace, 0);
  showToast(`Atención de ${registro} guardada (${estado}) y lista para el siguiente estudiante.`, 'bg-emerald-600');

  persistCarnet('expedientes', nuevoExp)
    .then(() => {
      resetWorkspace();
    })
    .catch(() => {
      showToast('No se pudo guardar el expediente en la nube.', 'bg-[#C8102E]');
    });
};

window.advanceExpediente = function (e, id, actionType) {
  e.preventDefault();
  const exp = expedientes.find(item => item.id === id);
  if (!exp) return;

 const fecha = document.getElementById('input-fecha')?.value || todayISO;
  const hora = new Date().toTimeString().slice(0, 5);
  exp.updatedAt = Date.now();

 if (actionType === 'ENTREGADO') {
    const rawStepCode = document.getElementById('step-codigo')?.value || '';
    const newCode = normalizeCardCode(rawStepCode);
    if (document.getElementById('step-codigo')) {
      document.getElementById('step-codigo').value = newCode;
    }
    const checked = Boolean(document.getElementById('step-entregado-check')?.checked);
    if (!isValidCardCode(newCode) || !checked) {
      showToast('El código de tarjeta debe tener exactamente 10 dígitos (ej. 0005263013) y marcar entrega.', 'bg-[#C8102E]');
      return;
    }
    if (isCardCodeDuplicate(newCode, exp.id)) {
      showToast(`El código ${newCode} ya pertenece a otro estudiante.`, 'bg-[#C8102E]');
      return;
    }
    exp.codigoTarjeta = newCode;
    exp.estado = 'ENTREGADO';
    exp.dejoCarnet = false;
    exp.historial.push({
      fecha,
      hora,
      accion: 'ENTREGADO',
      nota: 'CARNET ENTREGADO AL ESTUDIANTE',
      asesor: state.currentUser?.name || 'Asesor SAE'
    });
  } else if (actionType === 'DANTE_REACTUALIZACION') {
    exp.reactualizadoDante = true;
    exp.estado = 'ENTREGADO';
    exp.historial.push({
      fecha,
      hora,
      accion: 'ENTREGADO',
      nota: 'REACTUALIZACIÓN EN DANTE REALIZADA',
      asesor: state.currentUser?.name || 'Asesor SAE'
    });
  } else if (actionType === 'POR REVISAR') {
    const dejoCarnet = Boolean(document.getElementById('step-dejo-carnet')?.checked);
    exp.estado = 'POR REVISAR';
    exp.dejoCarnet = dejoCarnet;
    exp.historial.push({
      fecha,
      hora,
      accion: 'POR REVISAR',
      nota: dejoCarnet ? 'DERIVADO A SISTEMAS · DEJÓ CARNET FÍSICO' : 'DERIVADO A SISTEMAS · NO DEJÓ CARNET',
      asesor: state.currentUser?.name || 'Asesor SAE'
    });
  }

  refreshAllCarnetViews();
  resetWorkspace();
  setTimeout(resetWorkspace, 0);
  showToast(`Expediente ${exp.registro} actualizado (${exp.estado}) y listo para nueva atención.`, 'bg-emerald-600');

  persistCarnet('expedientes', exp)
    .then(() => {
      resetWorkspace();
    })
    .catch(() => {
      showToast('No se pudo sincronizar el expediente.', 'bg-[#C8102E]');
    });
};

function openDeleteConfirmModal(exp) {
  const existing = document.getElementById('sae-delete-confirm-modal');
  if (existing) existing.remove();

  const lastMove = (exp?.historial || [])[(exp?.historial || []).length - 1];
  const fechaTxt = lastMove?.fecha || exp?.fecha || todayISO;
  const asesorTxt = lastMove?.asesor || exp?.asesor || 'Sin asignar';

  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.id = 'sae-delete-confirm-modal';
    backdrop.className = 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4 animate-fade';

    backdrop.innerHTML = `
      <div class="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-4 animate-modal-in">
        <div class="w-11 h-11 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-[#C8102E]">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
        </div>

        <h3 class="text-lg font-extrabold text-slate-900 tracking-tight">
          Confirmar eliminación de atención
        </h3>

        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">
          ¿Seguro que deseas eliminar este registro de atención?
          Estudiante: <strong class="font-bold text-slate-800">${exp.registro}</strong>
          Fecha: <strong class="font-bold text-slate-800">${fechaTxt}</strong>
          Asesor: <strong class="font-bold text-slate-800">${asesorTxt}</strong>
          Motivo: <strong class="font-bold text-slate-800">${exp.motivo}</strong>.
          Se eliminará de la Bandeja de Carnets, Historial y Reportes. Esta acción no se puede deshacer.
        </p>

        <div class="pt-2 flex items-center justify-end gap-3">
          <button type="button" id="sae-del-cancel" class="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold transition">
            Cancelar
          </button>
          <button type="button" id="sae-del-confirm" class="px-5 py-2.5 rounded-xl bg-[#C8102E] hover:bg-[#9E0B22] text-white text-xs sm:text-sm font-bold shadow-sm transition">
            Confirmar
          </button>
        </div>
      </div>
    `;

    const cleanup = (result) => {
      backdrop.remove();
      resolve(result);
    };

    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) cleanup(false);
    });
    backdrop.querySelector('#sae-del-cancel')?.addEventListener('click', () => cleanup(false));
    backdrop.querySelector('#sae-del-confirm')?.addEventListener('click', () => cleanup(true));

    document.body.appendChild(backdrop);
  });
}

window.deleteExpediente = async function (expId) {
  if (!isCurrentUserAdmin()) {
    showToast('Solo el administrador puede eliminar registros.', 'bg-[#C8102E]');
    return;
  }

  const exp = expedientes.find(item => item.id === expId);
  if (!exp) return;

  const confirmed = await openDeleteConfirmModal(exp);
  if (!confirmed) return;

  try {
    if (state.firebase?.db) {
      await deleteDoc(doc(carnetRef('expedientes'), expId));
    }
    expedientes = expedientes.filter(item => item.id !== expId);
    if (activeExpedienteId === expId) {
      resetWorkspace();
    }
    refreshAllCarnetViews();
    showToast(`Expediente ${exp.registro} eliminado.`, 'bg-slate-900');
  } catch (err) {
    console.error('Error eliminando expediente:', err);
    showToast('No se pudo eliminar el expediente. Verifica permisos en Firestore.', 'bg-[#C8102E]');
  }
};

window.resetWorkspace = function () {
  const newForm = document.getElementById('mode-new-carnet');
  if (newForm && typeof newForm.reset === 'function') {
    newForm.reset();
  }

  const regInput = document.getElementById('input-registro');
  const fechaInput = document.getElementById('input-fecha');
  const obsInput = document.getElementById('new-obs');
  const codeInput = document.getElementById('new-codigo-tarjeta');
  const recargoCheck = document.getElementById('new-recargo');
  const entregadoCheck = document.getElementById('new-entregado-check');
  const nextBox = document.getElementById('exp-next-step-box');
  const existingBox = document.getElementById('mode-existing-expediente');

  if (regInput) regInput.value = '';
  if (fechaInput) fechaInput.value = todayISO;
  if (obsInput) obsInput.value = '';
  if (codeInput) codeInput.value = '';
  if (recargoCheck) recargoCheck.checked = false;
  if (entregadoCheck) entregadoCheck.checked = true;
  if (nextBox) nextBox.innerHTML = '';

  activeExpedienteId = null;
  selectedMotivo = '';

  if (existingBox) existingBox.classList.add('hidden');
  if (newForm) newForm.classList.remove('hidden');

  renderMotivosGrid();
  syncNewCarnetFlowUI();
  if (regInput) regInput.focus();
};

window.setFilter = function (f) {
  currentFilter = f;
  ['ALL', 'PAGO PENDIENTE', 'POR REVISAR', 'ENTREGADO'].forEach(k => {
    const btn = document.getElementById(`flt-${k}`);
    if (!btn) return;
    btn.classList.toggle('ring-2', k === f);
    btn.classList.toggle('ring-slate-900', k === f);
  });
  renderCarnetList();
};

window.renderCarnetList = function () {
  const search = (document.getElementById('list-search')?.value || '').trim().toLowerCase();
  const filtered = [...expedientes].sort(compareExpedientesDesc).filter(e => {
    if (currentFilter !== 'ALL' && e.estado !== currentFilter) return false;
    if (search) {
      const matchReg = (e.registro || '').toLowerCase().includes(search);
      const matchCod = (e.codigoTarjeta || '').toLowerCase().includes(search);
      const matchMot = (e.motivo || '').toLowerCase().includes(search);
      const matchAdv = (e.historial || []).some(h => (h.asesor || '').toLowerCase().includes(search));
      if (!matchReg && !matchCod && !matchMot && !matchAdv) return false;
    }
    return true;
  });

  setText('kpi-total', expedientes.length);
  setText('badge-historial', expedientes.length);
  setText('kpi-pago', expedientes.filter(e => e.estado === 'PAGO PENDIENTE').length);
  setText('kpi-entregado', expedientes.filter(e => e.estado === 'ENTREGADO').length);
  setText('kpi-sistemas', expedientes.filter(e => e.estado === 'POR REVISAR').length);

  const statusPillConfig = {
    'PAGO PENDIENTE': { wrapper: 'bg-amber-50 text-amber-800 border-amber-300', dot: 'bg-amber-500', text: 'PAGO PENDIENTE' },
    'POR REVISAR': { wrapper: 'bg-indigo-50 text-indigo-800 border-indigo-200', dot: 'bg-indigo-500', text: 'POR REVISAR (SISTEMAS)' },
    'ENTREGADO': { wrapper: 'bg-emerald-50 text-emerald-800 border-emerald-300', dot: 'bg-emerald-500', text: 'ENTREGADO' }
  };

  const canDelete = isCurrentUserAdmin();
  const container = document.getElementById('carnet-list-container');
  if (!container) return;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="p-8 text-center text-xs text-slate-400">Sin registros en esta vista.</div>`;
    return;
  }

  container.innerHTML = filtered.map(e => {
    const hist = e.historial || [];
    const lastMove = hist[hist.length - 1];
    const st = statusPillConfig[e.estado] || statusPillConfig['ENTREGADO'];

    let primaryActionHtml = '';
    if (e.estado === 'PAGO PENDIENTE') {
      primaryActionHtml = `
        <button type="button" onclick="onStudentLookup('${e.registro}')" class="px-3.5 py-2 rounded-full bg-[#047857] hover:bg-emerald-800 text-white text-xs font-extrabold shadow-sm transition">
          ✓ Registrar Pago y Entregar
        </button>`;
    } else if (e.estado === 'ENTREGADO') {
      primaryActionHtml = `
        <button type="button" onclick="onStudentLookup('${e.registro}')" class="px-3.5 py-2 rounded-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold shadow-sm transition">
          Gestionar / DANTE
        </button>`;
    } else if (e.estado === 'POR REVISAR') {
      primaryActionHtml = `
        <button type="button" onclick="onStudentLookup('${e.registro}')" class="px-3.5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-sm transition">
          Re-entregar Carnet
        </button>`;
    }

    const deleteBtnHtml = canDelete
      ? `<button type="button" onclick="deleteExpediente('${e.id}')" class="px-3 py-2 rounded-full bg-red-50 hover:bg-[#C8102E] text-[#C8102E] hover:text-white border border-red-200 text-xs font-extrabold transition">
           Eliminar
         </button>`
      : '';

    return `
      <div class="p-5 hover:bg-slate-50/70 transition space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="px-3 py-1 rounded-xl bg-[#0F172A] text-white text-xs font-black tracking-wider">${e.registro}</span>
            <span class="px-2.5 py-1 rounded-lg bg-[#FDF2F4] border border-red-200 text-[#C8102E] text-[11px] font-extrabold uppercase">${e.motivo}</span>
          </div>
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${st.wrapper}">
            <span class="w-2 h-2 rounded-full ${st.dot}"></span>
            <span>${st.text}</span>
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          ${e.codigoTarjeta
            ? `<span class="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">Tarjeta: <strong class="font-mono font-black text-slate-900">${e.codigoTarjeta}</strong></span>`
            : `<span class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">Sin código asignado aún</span>`}

          ${e.estado === 'POR REVISAR' && e.dejoCarnet
            ? `<span class="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-700">Dejó carnet físico</span>`
            : ''}
        </div>

        <p class="text-xs font-medium text-slate-600">${lastMove?.nota || '-'}</p>

        <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
            <span>Asesor: <strong class="font-bold text-slate-700">${lastMove?.asesor || e.asesor || '-'}</strong></span>
            <span>·</span>
            <span>Fecha/Hora: <strong class="font-semibold text-slate-600">${lastMove?.fecha || e.fecha || '-'}${lastMove?.hora ? ` · ${lastMove.hora}` : ''}</strong></span>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="openHistoryModal('${e.id}')" class="px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold transition">
              Historial (${hist.length})
            </button>
            ${primaryActionHtml}
            ${deleteBtnHtml}
          </div>
        </div>
      </div>
    `;
  }).join('');
};

window.openHistoryModal = function (expIdOrRegistro) {
  const target = expIdOrRegistro || activeExpedienteId;
  const cleanReg = normalizeCode(target || document.getElementById('input-registro')?.value || '');
  const exp = expedientes.find(item => item.id === target)
    || (cleanReg && getLatestExpedienteForStudent(cleanReg));
  if (!exp) {
    showToast('No hay un expediente activo seleccionado para mostrar el historial.', 'bg-slate-800');
    return;
  }

  setText('modal-hist-title', `Historial · ${exp.registro}`);
  const metaEl = document.getElementById('modal-hist-meta');
  if (metaEl) {
    metaEl.innerHTML = `
      <span class="font-extrabold text-slate-800">Motivo: <span class="text-[#C8102E]">${exp.motivo}</span></span>
      <span class="font-mono font-bold text-slate-600">Tarjeta: ${exp.codigoTarjeta || 'Sin asignar'}</span>
    `;
  }

  const actionBadge = {
    'PAGO PENDIENTE': 'bg-amber-100 text-amber-900',
    'ENTREGADO': 'bg-emerald-100 text-emerald-900',
    'POR REVISAR': 'bg-indigo-100 text-indigo-900'
  };

 const sameStudentMoves = expedientes
    .filter(item => item.registro === exp.registro)
    .flatMap(item => (item.historial || []).map(h => ({ ...h, motivoExp: item.motivo })));

  const sourceMoves = sameStudentMoves.length > 0 ? sameStudentMoves : (exp.historial || []);

  const bodyEl = document.getElementById('modal-hist-body');
  if (bodyEl) {
    bodyEl.innerHTML = [...sourceMoves].reverse().map((h, idx) => `
      <div class="p-3.5 rounded-2xl border ${idx === 0 ? 'border-slate-300 bg-slate-50' : 'border-slate-200 bg-white'} space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${actionBadge[h.accion] || 'bg-slate-100 text-slate-800'}">${h.accion}</span>
          <span class="text-[11px] font-semibold text-slate-400">${h.fecha} · ${h.hora}</span>
        </div>
        <p class="text-xs font-semibold text-slate-700">${h.nota}</p>
        <p class="text-[11px] text-slate-400">Registrado por: <strong class="text-slate-600">${h.asesor}</strong></p>
      </div>
    `).join('');
  }

  const manageBtn = document.getElementById('modal-hist-manage-btn');
  if (manageBtn) {
    manageBtn.onclick = () => {
      closeHistoryModal();
      switchSubTab('atencion');
      onStudentLookup(exp.registro);
    };
  }

  const modalEl = document.getElementById('modal-history');
  if (modalEl) modalEl.classList.remove('hidden');
};

window.closeHistoryModal = function () {
  const modalEl = document.getElementById('modal-history');
  if (modalEl) modalEl.classList.add('hidden');
};

window.clearHistorialFilters = function () {
  const searchEl = document.getElementById('hist-search');
  const estEl = document.getElementById('hist-filter-estado');
  const motEl = document.getElementById('hist-filter-motivo');
  const fecEl = document.getElementById('hist-filter-fecha');
  if (searchEl) searchEl.value = '';
  if (estEl) estEl.value = 'ALL';
  if (motEl) motEl.value = 'ALL';
  if (fecEl) fecEl.value = '';
  renderHistorialTable();
};

window.renderHistorialTable = function () {
  const search = (document.getElementById('hist-search')?.value || '').trim().toLowerCase();
  const est = document.getElementById('hist-filter-estado')?.value || 'ALL';
  const mot = document.getElementById('hist-filter-motivo')?.value || 'ALL';
  const fec = document.getElementById('hist-filter-fecha')?.value || '';

  const filtered = expedientes.filter(e => {
    if (est !== 'ALL' && e.estado !== est) return false;
    if (mot !== 'ALL' && e.motivo !== mot) return false;
    if (fec && e.fecha !== fec) return false;
    if (search) {
      const matchReg = (e.registro || '').toLowerCase().includes(search);
      const matchCod = (e.codigoTarjeta || '').toLowerCase().includes(search);
      const matchAdv = (e.historial || []).some(h => (h.asesor || '').toLowerCase().includes(search));
      if (!matchReg && !matchCod && !matchAdv) return false;
    }
    return true;
  });

  const badgeStyles = {
    'PAGO PENDIENTE': 'bg-amber-100 text-amber-900',
    'ENTREGADO': 'bg-emerald-100 text-emerald-900',
    'POR REVISAR': 'bg-indigo-100 text-indigo-900'
  };

  const canDelete = isCurrentUserAdmin();
  const tbody = document.getElementById('historial-table-body');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="py-10 text-center text-slate-400">No se encontraron registros en el historial con esos filtros.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(e => {
    const hist = e.historial || [];
    const lastMove = hist[hist.length - 1];
    const carnetFisicoTxt = e.estado === 'POR REVISAR'
      ? (e.dejoCarnet ? 'Dejó carnet físico' : 'No dejó carnet')
      : 'Con estudiante';

    const deleteHistBtn = canDelete
      ? `<button type="button" onclick="deleteExpediente('${e.id}')" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-[#C8102E] text-[#C8102E] hover:text-white font-bold text-[11px] transition">
           Eliminar
         </button>`
      : '';

    return `
      <tr class="hover:bg-slate-50 transition">
        <td class="py-3 px-3 font-semibold text-slate-700 border-r border-slate-100">${lastMove?.fecha || e.fecha}</td>
        <td class="py-3 px-3 font-black text-slate-900 border-r border-slate-100">${e.registro}</td>
        <td class="py-3 px-3 font-bold text-slate-700 border-r border-slate-100">${e.motivo}</td>
        <td class="py-3 px-3 font-mono font-bold text-slate-800 border-r border-slate-100">${e.codigoTarjeta || '-'}</td>
        <td class="py-3 px-3 border-r border-slate-100">
          <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold ${badgeStyles[e.estado] || ''}">${e.estado}</span>
        </td>
        <td class="py-3 px-3 text-slate-600 font-semibold border-r border-slate-100">${carnetFisicoTxt}</td>
        <td class="py-3 px-3 text-slate-600 border-r border-slate-100 max-w-xs truncate" title="${lastMove?.nota || ''}">${lastMove?.nota || '-'}</td>
        <td class="py-3 px-3 text-slate-600 font-semibold border-r border-slate-100">${lastMove?.asesor || e.asesor || '-'}</td>
        <td class="py-3 px-3 text-center">
          <div class="inline-flex items-center gap-1">
            <button type="button" onclick="openHistoryModal('${e.id}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px]">
              Historial (${hist.length})
            </button>
            <button type="button" onclick="openFromHistorial('${e.registro}')" class="px-2.5 py-1 rounded-lg bg-[#FDF2F4] hover:bg-[#C8102E] text-[#C8102E] hover:text-white font-bold text-[11px] transition">
              Abrir
            </button>
            ${deleteHistBtn}
          </div>
        </td>
      </tr>
    `;
  }).join('');
};

window.openFromHistorial = function (registro) {
  switchSubTab('atencion');
  onStudentLookup(registro);
};

window.openFullStudentHistory = function (rawRegistro = null) {
  const clean = normalizeCode(rawRegistro || document.getElementById('input-registro')?.value || '');
  const exp = (activeExpedienteId && expedientes.find(item => item.id === activeExpedienteId))
    || (clean && getLatestExpedienteForStudent(clean));

  if (exp) {
    openHistoryModal(exp.id);
    return;
  }

  if (clean) {
    const histSearch = document.getElementById('hist-search');
    if (histSearch) histSearch.value = clean;
  }
  switchSubTab('historial');
};

// =========================================================================
// MÓDULO DE REPORTE DETALLADO (KPIs, GRÁFICOS, SOPORTE Y EXPORTACIÓN)
// =========================================================================
function populateReportAdvisorFilter() {
  const sel = document.getElementById('rep-advisor-select');
  if (!sel) return;
  const currentVal = sel.value || 'ALL';
  const advisors = new Set();
  expedientes.forEach(e => {
    if (e.asesor) advisors.add(e.asesor);
    (e.historial || []).forEach(h => { if (h.asesor) advisors.add(h.asesor); });
  });
  permisos.forEach(p => { if (p.asesor) advisors.add(p.asesor); });
  especiales.forEach(es => { if (es.asesor) advisors.add(es.asesor); });
  sel.innerHTML = '<option value="ALL">Todos los Asesores</option>' +
    Array.from(advisors).sort().map(a => `<option value="${a}">${a}</option>`).join('');
  sel.value = Array.from(advisors).includes(currentVal) ? currentVal : 'ALL';
}

function getFilteredReportExpedientes() {
  const from = document.getElementById('rep-date-from')?.value || '';
  const to = document.getElementById('rep-date-to')?.value || '';
  const adv = document.getElementById('rep-advisor-select')?.value || 'ALL';
  const st = document.getElementById('rep-status-select')?.value || 'ALL';

  return expedientes.filter(e => {
    const hist = e.historial || [];
    const lastMove = hist[hist.length - 1];
    const targetDate = lastMove?.fecha || e.fecha || '';
    if (from && targetDate < from) return false;
    if (to && targetDate > to) return false;
    if (st !== 'ALL' && e.estado !== st) return false;
    if (adv !== 'ALL') {
      const touchedByAdv = e.asesor === adv || hist.some(h => h.asesor === adv);
      if (!touchedByAdv) return false;
    }
    return true;
  });
}

window.clearReportFilters = function () {
  const fromEl = document.getElementById('rep-date-from');
  const toEl = document.getElementById('rep-date-to');
  const advEl = document.getElementById('rep-advisor-select');
  const stEl = document.getElementById('rep-status-select');
  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';
  if (advEl) advEl.value = 'ALL';
  if (stEl) stEl.value = 'ALL';
  renderCarnetReport();
};

window.renderCarnetReport = function () {
  populateReportAdvisorFilter();
  const rows = getFilteredReportExpedientes();
  const total = rows.length;
  const uniqueStudents = new Set(rows.map(r => r.registro)).size;
  const entregados = rows.filter(r => r.estado === 'ENTREGADO').length;
  const pagoPend = rows.filter(r => r.estado === 'PAGO PENDIENTE').length;
  const recargosCount = rows.filter(r => r.recargoGenerado).length;
  const porRevisar = rows.filter(r => r.estado === 'POR REVISAR').length;
  const dejoPlasticoCount = rows.filter(r => r.estado === 'POR REVISAR' && r.dejoCarnet).length;
 const filteredPermisos = getFilteredReportPermisos();
  const filteredEspeciales = getFilteredReportEspeciales();
  const danteCount = rows.filter(r => r.reactualizadoDante).length;
  const tasaEntrega = total > 0 ? ((entregados / total) * 100).toFixed(1) : '0.0';

  setText('rep-kpi-total', total);
  setText('rep-kpi-unique', `${uniqueStudents} estudiantes únicos`);
  setText('rep-kpi-entregados', entregados);
  setText('rep-kpi-tasa-entrega', `${tasaEntrega}% entregados`);
  setText('rep-kpi-pago', pagoPend);
  setText('rep-kpi-recargos', `${recargosCount} con recargo generado`);
  setText('rep-kpi-sistemas', porRevisar);
  setText('rep-kpi-plastico', `${dejoPlasticoCount} dejaron carnet físico`);
  setText('rep-kpi-dante', danteCount);
  setText('rep-kpi-extras', `${filteredPermisos.length} / ${filteredEspeciales.length}`);

  const fromVal = document.getElementById('rep-date-from')?.value;
  const toVal = document.getElementById('rep-date-to')?.value;
  const advVal = document.getElementById('rep-advisor-select')?.value || 'ALL';
  setText('print-carnet-period', (fromVal || toVal) ? `Periodo: ${fromVal || 'Inicio'} al ${toVal || 'Hoy'}` : 'Periodo: Consolidado General');
  setText('print-carnet-advisor', `Asesor: ${advVal === 'ALL' ? 'Todos los asesores' : advVal}`);
  setText('print-carnet-date', `Generado: ${todayISO}`);

  const motivoStats = MOTIVOS.map(m => {
    const subset = rows.filter(r => r.motivo === m.key);
    return {
      key: m.key,
      label: m.label,
      count: subset.length,
      recargos: subset.filter(r => r.recargoGenerado).length,
      entregados: subset.filter(r => r.estado === 'ENTREGADO').length
    };
  }).sort((a, b) => b.count - a.count);

  const topMot = motivoStats[0];
  setText('rep-top-motivo-badge', topMot && topMot.count > 0 ? `Top: ${topMot.label} (${topMot.count})` : 'Top: Sin datos');

  const motivosTable = document.getElementById('rep-motivos-table');
  if (motivosTable) {
    motivosTable.innerHTML = motivoStats.map((m, idx) => {
      const pct = total > 0 ? ((m.count / total) * 100).toFixed(1) : '0.0';
      return `
        <tr class="hover:bg-slate-50">
          <td class="py-2 px-2.5 font-bold text-slate-800 flex items-center gap-1.5">
            <span class="w-4 h-4 rounded text-[10px] font-black flex items-center justify-center ${idx === 0 && m.count > 0 ? 'bg-[#C8102E] text-white' : 'bg-slate-100 text-slate-600'}">${idx + 1}</span>
            <span>${m.label}</span>
          </td>
          <td class="py-2 px-2 text-right font-extrabold text-slate-900">${m.count}</td>
          <td class="py-2 px-2 text-right font-semibold text-amber-700">${m.recargos}</td>
          <td class="py-2 px-2 text-right font-semibold text-emerald-700">${m.entregados}</td>
          <td class="py-2 px-2.5 text-right font-bold text-[#C8102E]">${pct}%</td>
        </tr>
      `;
    }).join('');
  }

  if (typeof Chart !== 'undefined') {
    const canvasMot = document.getElementById('chart-carnet-motivos');
    if (canvasMot) {
      const ctxMot = canvasMot.getContext('2d');
      if (reportCharts.motivos) reportCharts.motivos.destroy();
      reportCharts.motivos = new Chart(ctxMot, {
        type: 'bar',
        data: {
          labels: motivoStats.map(m => m.label),
          datasets: [{
            label: 'Solicitudes',
            data: motivoStats.map(m => m.count),
            backgroundColor: motivoStats.map((_, i) => i === 0 ? '#C8102E' : i < 3 ? '#E11D48' : '#64748B'),
            borderRadius: 6
          }]
        },
        options: {
          animation: isPrintingCarnetReport ? false : undefined,
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { beginAtZero: true, ticks: { precision: 0, font: { size: 11 } }, grid: { color: '#F1F5F9' } },
            y: { ticks: { font: { size: 11, weight: '700' }, color: '#1E293B' }, grid: { display: false } }
          }
        }
      });
    }

    const advMap = new Map();
    rows.forEach(r => {
      (r.historial || []).forEach(h => {
        const name = h.asesor || r.asesor || 'Sin asignar';
        advMap.set(name, (advMap.get(name) || 0) + 1);
      });
    });
    const sortedAdv = Array.from(advMap.entries()).sort((a, b) => b[1] - a[1]);

    const canvasAdv = document.getElementById('chart-carnet-asesores');
    if (canvasAdv) {
      const ctxAdv = canvasAdv.getContext('2d');
      if (reportCharts.asesores) reportCharts.asesores.destroy();
      reportCharts.asesores = new Chart(ctxAdv, {
        type: 'bar',
        data: {
          labels: sortedAdv.map(a => a[0]),
          datasets: [{
            label: 'Intervenciones registradas',
            data: sortedAdv.map(a => a[1]),
            backgroundColor: ['#C8102E', '#0F172A', '#475569', '#94A3B8'],
            borderRadius: 8,
            barPercentage: 0.55
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0, font: { size: 11 } }, grid: { color: '#F1F5F9' } },
            x: { ticks: { font: { size: 11, weight: '700' } }, grid: { display: false } }
          }
        }
      });
    }

    const canvasEst = document.getElementById('chart-carnet-estados');
    if (canvasEst) {
      const ctxEst = canvasEst.getContext('2d');
      if (reportCharts.estados) reportCharts.estados.destroy();
      reportCharts.estados = new Chart(ctxEst, {
        type: 'doughnut',
        data: {
          labels: ['PAGO PENDIENTE', 'ENTREGADO', 'POR REVISAR (SISTEMAS)'],
          datasets: [{
            data: [pagoPend, entregados, porRevisar],
            backgroundColor: ['#F59E0B', '#10B981', '#4F46E5'],
            borderWidth: 2,
            borderColor: '#FFFFFF'
          }]
        },
        options: {
        animation: isPrintingCarnetReport ? false : undefined,
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
          plugins: {
            legend: { position: 'bottom', labels: { font: { size: 11, weight: '700' }, padding: 14 } }
          }
        }
      });
    }
  }

  const soporteRows = rows.filter(r => r.reactualizadoDante || r.estado === 'POR REVISAR');
  setText('rep-soporte-count', `${soporteRows.length} caso${soporteRows.length === 1 ? '' : 's'}`);
  const sopBody = document.getElementById('rep-soporte-table');

  if (sopBody) {
    if (soporteRows.length === 0) {
      sopBody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">No hay casos de reactualización en DANTE ni derivaciones a Sistemas en el filtro seleccionado.</td></tr>`;
    } else {
      sopBody.innerHTML = soporteRows.map(r => {
        const hist = r.historial || [];
        const lastMove = hist[hist.length - 1];
        return `
          <tr class="hover:bg-slate-50">
            <td class="py-2.5 px-3 font-black text-slate-900">${r.registro}</td>
            <td class="py-2.5 px-3 font-mono font-bold text-slate-700">${r.codigoTarjeta || '-'}</td>
            <td class="py-2.5 px-3 font-bold text-slate-700">${r.motivo}</td>
            <td class="py-2.5 px-3 text-center">
              ${r.reactualizadoDante
                ? '<span class="px-2 py-0.5 rounded bg-slate-800 text-white text-[10px] font-bold">SÍ</span>'
                : '<span class="text-slate-400">NO</span>'}
            </td>
            <td class="py-2.5 px-3 font-extrabold ${r.estado === 'POR REVISAR' ? 'text-indigo-700' : 'text-emerald-700'}">${r.estado}</td>
            <td class="py-2.5 px-3 font-semibold text-slate-600">${r.estado === 'POR REVISAR' ? (r.dejoCarnet ? 'Dejó carnet físico' : 'Con estudiante') : 'Con estudiante'}</td>
            <td class="py-2.5 px-3 text-slate-600">${lastMove?.nota || '-'} <span class="text-slate-400">(${lastMove?.asesor || r.asesor || '-'})</span></td>
          </tr>
        `;
      }).join('');
    }
  }

  // Renderizar tabla de Boletas de Permiso
  setText('rep-permisos-count', `${filteredPermisos.length} boleta${filteredPermisos.length === 1 ? '' : 's'}`);
  const permBody = document.getElementById('rep-permisos-table');
  if (permBody) {
    if (filteredPermisos.length === 0) {
      permBody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-400">No hay boletas de permiso emitidas en el filtro seleccionado.</td></tr>`;
    } else {
      permBody.innerHTML = filteredPermisos.map(p => `
        <tr class="hover:bg-slate-50">
          <td class="py-2.5 px-3 font-semibold text-slate-600">${p.fecha || '-'}</td>
          <td class="py-2.5 px-3 font-black text-slate-900">${p.registro || '-'}</td>
          <td class="py-2.5 px-3 font-semibold text-amber-800">${p.inicio || '-'} → ${p.fin || '-'}</td>
          <td class="py-2.5 px-3 text-slate-700">
            <strong class="font-bold">${p.motivo || '-'}</strong>
            ${p.obs ? `<span class="block text-[11px] text-slate-400">${p.obs}</span>` : ''}
          </td>
          <td class="py-2.5 px-3 font-semibold text-slate-600">${p.asesor || '-'}</td>
        </tr>
      `).join('');
    }
  }

  // Renderizar tabla de Casos Especiales
  const totalPlasticos = filteredEspeciales.reduce((sum, item) => sum + (parseInt(item.cantidad, 10) || 1), 0);
  setText('rep-especiales-count', `${filteredEspeciales.length} caso${filteredEspeciales.length === 1 ? '' : 's'}`);
  setText('rep-plasticos-total', totalPlasticos);
  const espBody = document.getElementById('rep-especiales-table');
  if (espBody) {
    if (filteredEspeciales.length === 0) {
      espBody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-400">No hay casos especiales registrados en el filtro seleccionado.</td></tr>`;
    } else {
      espBody.innerHTML = filteredEspeciales.map(es => `
        <tr class="hover:bg-slate-50">
          <td class="py-2.5 px-3 font-semibold text-slate-600">${es.fecha || '-'}</td>
          <td class="py-2.5 px-3 font-black text-slate-900">${es.registro || '-'}</td>
          <td class="py-2.5 px-3">
            <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${es.tipo === 'DAÑADO' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-[#C8102E]'}">
              ${es.tipo || '-'}
            </span>
          </td>
          <td class="py-2.5 px-3 text-center font-black text-slate-800">${es.cantidad || 1}</td>
          <td class="py-2.5 px-3 text-slate-600">
            ${es.obs || '-'}
            <span class="block text-[11px] text-slate-400">${es.asesor || '-'}</span>
          </td>
        </tr>
      `).join('');
    }
  }
};

function getFilteredReportPermisos() {
  const from = document.getElementById('rep-date-from')?.value || '';
  const to = document.getElementById('rep-date-to')?.value || '';
  const adv = document.getElementById('rep-advisor-select')?.value || 'ALL';

  return permisos.filter(p => {
    const dt = p.fecha || '';
    if (from && dt < from) return false;
    if (to && dt > to) return false;
    if (adv !== 'ALL' && (p.asesor || '') !== adv) return false;
    return true;
  });
}

function getFilteredReportEspeciales() {
  const from = document.getElementById('rep-date-from')?.value || '';
  const to = document.getElementById('rep-date-to')?.value || '';
  const adv = document.getElementById('rep-advisor-select')?.value || 'ALL';

  return especiales.filter(es => {
    const dt = es.fecha || '';
    if (from && dt < from) return false;
    if (to && dt > to) return false;
    if (adv !== 'ALL' && (es.asesor || '') !== adv) return false;
    return true;
  });
}

window.exportPermisosExcel = function () {
  const rows = getFilteredReportPermisos();
  if (rows.length === 0) {
    showToast('No hay boletas de permiso para exportar en el filtro actual.', 'bg-[#C8102E]');
    return;
  }

  const th = 'background-color:#C8102E;color:#FFFFFF;font-family:Calibri,sans-serif;font-size:11pt;font-weight:bold;border:1px solid #9E0B22;padding:5px 8px;text-align:center;';
  const td = 'font-family:Calibri,sans-serif;font-size:11pt;border:1px solid #D9D9D9;padding:4px 8px;';

  const bodyHtml = rows.map(p => `
    <tr>
      <td style="${td}text-align:center;">${p.fecha || ''}</td>
      <td style="${td}text-align:center;font-weight:bold;">${p.registro || ''}</td>
      <td style="${td}text-align:center;">${p.inicio || ''}</td>
      <td style="${td}text-align:center;">${p.fin || ''}</td>
      <td style="${td}">${p.motivo || ''}</td>
      <td style="${td}">${p.obs || ''}</td>
      <td style="${td}text-align:center;">${p.asesor || ''}</td>
    </tr>
  `).join('');

  const html = [
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">',
    '<head><meta charset="UTF-8"></head>',
    '<body><table style="border-collapse:collapse;">',
    '<tr><td colspan="7" style="font-family:Calibri,sans-serif;font-size:12pt;font-weight:bold;color:#C8102E;padding:6px 2px;">UTEPSA SAE — REPORTE DE BOLETAS DE PERMISO TEMPORAL</td></tr>',
    `<tr><th style="${th}">FECHA EMISIÓN</th><th style="${th}">N° REGISTRO</th><th style="${th}">INICIO</th><th style="${th}">FINALIZACIÓN</th><th style="${th}">MOTIVO</th><th style="${th}">OBSERVACIONES</th><th style="${th}">ASESOR</th></tr>`,
    bodyHtml,
    '</table></body></html>'
  ].join('');

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Reporte_Boletas_Permiso_UTEPSA_SAE_${todayISO}.xls`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Excel de boletas exportado (${rows.length} registros).`, 'bg-emerald-600');
};

window.exportEspecialesExcel = function () {
  const rows = getFilteredReportEspeciales();
  if (rows.length === 0) {
    showToast('No hay casos especiales para exportar en el filtro actual.', 'bg-[#C8102E]');
    return;
  }

  const th = 'background-color:#C8102E;color:#FFFFFF;font-family:Calibri,sans-serif;font-size:11pt;font-weight:bold;border:1px solid #9E0B22;padding:5px 8px;text-align:center;';
  const td = 'font-family:Calibri,sans-serif;font-size:11pt;border:1px solid #D9D9D9;padding:4px 8px;';

  const bodyHtml = rows.map(es => `
    <tr>
      <td style="${td}text-align:center;">${es.fecha || ''}</td>
      <td style="${td}text-align:center;font-weight:bold;">${es.registro || ''}</td>
      <td style="${td}text-align:center;font-weight:bold;">${es.tipo || ''}</td>
      <td style="${td}text-align:center;">${es.cantidad || 1}</td>
      <td style="${td}">${es.obs || ''}</td>
      <td style="${td}text-align:center;">${es.asesor || ''}</td>
    </tr>
  `).join('');

  const html = [
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">',
    '<head><meta charset="UTF-8"></head>',
    '<body><table style="border-collapse:collapse;">',
    '<tr><td colspan="6" style="font-family:Calibri,sans-serif;font-size:12pt;font-weight:bold;color:#C8102E;padding:6px 2px;">UTEPSA SAE — REPORTE DE CASOS ESPECIALES (DAÑADO / FALLADO)</td></tr>',
    `<tr><th style="${th}">FECHA</th><th style="${th}">N° REGISTRO</th><th style="${th}">TIPO INCIDENCIA</th><th style="${th}">CANT. PLÁSTICOS</th><th style="${th}">DETALLE / AUTORIZACIÓN</th><th style="${th}">ASESOR</th></tr>`,
    bodyHtml,
    '</table></body></html>'
  ].join('');

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Reporte_Casos_Especiales_UTEPSA_SAE_${todayISO}.xls`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Excel de casos especiales exportado (${rows.length} registros).`, 'bg-emerald-600');
};
window.exportSoporteTecnicoExcel = function () {
  const rows = getFilteredReportExpedientes().filter(r => r.reactualizadoDante || r.estado === 'POR REVISAR');
  if (rows.length === 0) {
    showToast('No hay casos de soporte técnico para exportar en el filtro actual.', 'bg-[#C8102E]');
    return;
  }

  const th = 'background-color:#C8102E;color:#FFFFFF;font-family:Calibri,sans-serif;font-size:11pt;font-weight:bold;border:1px solid #9E0B22;padding:5px 8px;text-align:center;';
  const td = 'font-family:Calibri,sans-serif;font-size:11pt;border:1px solid #D9D9D9;padding:4px 8px;';

  const bodyHtml = rows.map(r => {
    const hist = r.historial || [];
    const last = hist[hist.length - 1] || {};
    const fisico = r.estado === 'POR REVISAR' ? (r.dejoCarnet ? 'DEJÓ CARNET FÍSICO' : 'CON ESTUDIANTE') : 'CON ESTUDIANTE';
    return `
      <tr>
        <td style="${td}text-align:center;">${last.fecha || r.fecha || ''}</td>
        <td style="${td}text-align:center;">${last.hora || ''}</td>
        <td style="${td}text-align:center;font-weight:bold;">${r.registro || ''}</td>
        <td style="${td}text-align:center;">${r.codigoTarjeta || ''}</td>
        <td style="${td}text-align:center;font-weight:bold;">${r.motivo || ''}</td>
        <td style="${td}text-align:center;font-weight:bold;">${r.reactualizadoDante ? 'SÍ' : 'NO'}</td>
        <td style="${td}text-align:center;font-weight:bold;">${r.estado || ''}</td>
        <td style="${td}text-align:center;">${fisico}</td>
        <td style="${td}">${last.nota || ''}</td>
        <td style="${td}text-align:center;">${last.asesor || r.asesor || ''}</td>
      </tr>
    `;
  }).join('');

  const html = [
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">',
    '<head><meta charset="UTF-8"></head>',
    '<body><table style="border-collapse:collapse;">',
    '<tr><td colspan="10" style="font-family:Calibri,sans-serif;font-size:12pt;font-weight:bold;color:#C8102E;padding:6px 2px;">UTEPSA SAE — SOPORTE TÉCNICO (REACTUALIZACIONES DANTE Y DERIVACIONES A SISTEMAS)</td></tr>',
    `<tr><th style="${th}">FECHA</th><th style="${th}">HORA</th><th style="${th}">N° REGISTRO</th><th style="${th}">CÓDIGO TARJETA</th><th style="${th}">MOTIVO INICIAL</th><th style="${th}">REACTUALIZADO DANTE</th><th style="${th}">ESTADO ACTUAL</th><th style="${th}">CARNET FÍSICO</th><th style="${th}">ÚLTIMA OBSERVACIÓN</th><th style="${th}">ASESOR</th></tr>`,
    bodyHtml,
    '</table></body></html>'
  ].join('');

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Reporte_Soporte_Tecnico_DANTE_Sistemas_UTEPSA_SAE_${todayISO}.xls`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Excel de soporte técnico exportado (${rows.length} casos).`, 'bg-emerald-600');
};
window.exportCarnetExcel = function () {
  const rows = getFilteredReportExpedientes();
  if (rows.length === 0) {
    showToast('No hay registros para exportar.', 'bg-[#C8102E]');
    return;
  }

  const th = 'background-color:#C8102E;color:#FFFFFF;font-family:Calibri,sans-serif;font-size:11pt;font-weight:bold;border:1px solid #9E0B22;padding:5px 8px;text-align:center;';
  const td = 'font-family:Calibri,sans-serif;font-size:11pt;border:1px solid #D9D9D9;padding:4px 8px;';

  const bodyHtml = rows.map(r => {
    const hist = r.historial || [];
    const last = hist[hist.length - 1];
    const fisico = r.estado === 'POR REVISAR' ? (r.dejoCarnet ? 'DEJÓ CARNET' : 'NO DEJÓ CARNET') : 'CON ESTUDIANTE';
    return `
      <tr>
        <td style="${td}text-align:center;">${last?.fecha || r.fecha}</td>
        <td style="${td}text-align:center;font-weight:bold;">${r.registro}</td>
        <td style="${td}text-align:center;">${r.motivo}</td>
        <td style="${td}text-align:center;">${r.recargoGenerado ? 'SÍ' : 'NO'}</td>
        <td style="${td}text-align:center;">${r.codigoTarjeta || ''}</td>
        <td style="${td}text-align:center;font-weight:bold;">${r.estado}</td>
        <td style="${td}text-align:center;">${r.reactualizadoDante ? 'SÍ' : 'NO'}</td>
        <td style="${td}text-align:center;">${fisico}</td>
        <td style="${td}">${last?.nota || ''}</td>
        <td style="${td}text-align:center;">${last?.asesor || r.asesor || ''}</td>
      </tr>
    `;
  }).join('');

  const html = [
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">',
    '<head><meta charset="UTF-8"></head>',
    '<body>',
    '<table style="border-collapse:collapse;">',
    '<tr><td colspan="10" style="font-family:Calibri,sans-serif;font-size:12pt;font-weight:bold;color:#C8102E;padding:6px 2px;">UTEPSA SAE — REPORTE DETALLADO DE CARNET ESTUDIANTIL</td></tr>',
    `<tr><th style="${th}">FECHA</th><th style="${th}">N° REGISTRO</th><th style="${th}">MOTIVO</th><th style="${th}">RECARGO</th><th style="${th}">CÓDIGO TARJETA</th><th style="${th}">ESTADO</th><th style="${th}">REACTUALIZADO DANTE</th><th style="${th}">CARNET FÍSICO</th><th style="${th}">OBSERVACIÓN</th><th style="${th}">ASESOR</th></tr>`,
    bodyHtml,
    '</table>',
    '</body>',
    '</html>'
  ].join('');

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Reporte_Carnet_Estudiantil_UTEPSA_SAE_${todayISO}.xls`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Reporte Excel exportado (${rows.length} registros).`, 'bg-emerald-600');
};

window.exportCarnetCSV = function () {
  const rows = getFilteredReportExpedientes();
  if (rows.length === 0) {
    showToast('No hay registros para exportar.', 'bg-[#C8102E]');
    return;
  }
  const headers = ['FECHA', 'REGISTRO', 'MOTIVO', 'RECARGO', 'CODIGO_TARJETA', 'ESTADO', 'REACTUALIZADO_DANTE', 'CARNET_FISICO', 'OBSERVACION', 'ASESOR'];
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    headers.map(esc).join(','),
    ...rows.map(r => {
      const hist = r.historial || [];
      const last = hist[hist.length - 1];
      const fisico = r.estado === 'POR REVISAR' ? (r.dejoCarnet ? 'DEJÓ CARNET' : 'NO DEJÓ CARNET') : 'CON ESTUDIANTE';
      return [
        last?.fecha || r.fecha,
        r.registro,
        r.motivo,
        r.recargoGenerado ? 'SI' : 'NO',
        r.codigoTarjeta || '',
        r.estado,
        r.reactualizadoDante ? 'SI' : 'NO',
        fisico,
        last?.nota || '',
        last?.asesor || r.asesor || ''
      ].map(esc).join(',');
    })
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Reporte_Carnet_Estudiantil_UTEPSA_SAE_${todayISO}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Archivo CSV exportado (${rows.length} registros).`, 'bg-emerald-600');
};

let isPrintingCarnetReport = false;

window.printCarnetReport = function () {
  isPrintingCarnetReport = true;
  renderCarnetReport();
  Object.values(reportCharts).forEach((chart) => {
    if (chart) {
      chart.resize();
      chart.update('none');
    }
  });
  setTimeout(() => {
    window.print();
    isPrintingCarnetReport = false;
  }, 200);
};

function syncDateTimePermissionUI() {
  const canEditSchedule = isCurrentUserAdmin();
  const fechaInput = document.getElementById('input-fecha');
  const horaInput = document.getElementById('input-hora');

  if (fechaInput) {
    fechaInput.value = todayISO;
    fechaInput.readOnly = !canEditSchedule;
    fechaInput.disabled = !canEditSchedule;
    fechaInput.classList.toggle('bg-slate-100', !canEditSchedule);
    fechaInput.classList.toggle('cursor-not-allowed', !canEditSchedule);
    fechaInput.classList.toggle('opacity-75', !canEditSchedule);
  }

  if (horaInput) {
    horaInput.value = new Date().toTimeString().slice(0, 5);
    horaInput.readOnly = !canEditSchedule;
    horaInput.disabled = !canEditSchedule;
    horaInput.classList.toggle('bg-slate-100', !canEditSchedule);
    horaInput.classList.toggle('cursor-not-allowed', !canEditSchedule);
    horaInput.classList.toggle('opacity-75', !canEditSchedule);
  }
}

function refreshAllCarnetViews() {
  syncDateTimePermissionUI();
  renderCarnetList();
  renderHistorialTable();
  renderCarnetReport();
}

window.jumpToPermiso = function () {
  const reg = document.getElementById('input-registro')?.value || '';
  switchSubTab('permisos');
  const pReg = document.getElementById('p-registro');
  if (pReg) pReg.value = reg;
};

window.jumpToEspecial = function () {
  const reg = document.getElementById('input-registro')?.value || '';
  switchSubTab('especiales');
  const eReg = document.getElementById('e-registro');
  if (eReg) eReg.value = reg;
};

window.handleCreatePermiso = function (e) {
  e.preventDefault();
  permisos.unshift({
    id: `p-${Date.now()}`,
    fecha: todayISO,
    registro: normalizeCode(document.getElementById('p-registro')?.value || ''),
    inicio: document.getElementById('p-inicio')?.value || '',
    fin: document.getElementById('p-fin')?.value || '',
    motivo: (document.getElementById('p-motivo')?.value || '').trim(),
    obs: (document.getElementById('p-obs')?.value || '').trim(),
    asesor: state.currentUser?.name || 'Asesor SAE'
  });
  persistCarnet('permisos', permisos[0]).catch(() => showToast('No se pudo guardar la boleta.', 'bg-[#C8102E]'));
  if (e.target && typeof e.target.reset === 'function') e.target.reset();
  renderPermisos();
  renderCarnetReport();
  showToast('Boleta de permiso emitida.', 'bg-emerald-600');
};

function applyRegEditPermission(inputEl, hintEl) {
  const canEditReg = isCurrentUserAdmin();
  if (inputEl) {
    inputEl.readOnly = !canEditReg;
    inputEl.disabled = !canEditReg;
    inputEl.classList.toggle('bg-slate-100', !canEditReg);
    inputEl.classList.toggle('text-slate-500', !canEditReg);
    inputEl.classList.toggle('cursor-not-allowed', !canEditReg);
    inputEl.classList.toggle('bg-white', canEditReg);
    inputEl.classList.toggle('text-slate-900', canEditReg);
  }
  if (hintEl) {
    hintEl.textContent = canEditReg
      ? 'El administrador puede modificar el N° de registro.'
      : 'Solo el administrador puede modificar el N° de registro.';
  }
}

window.openEditPermisoModal = function (id) {
  const item = permisos.find(p => p.id === id);
  if (!item) return;

  document.getElementById('edit-p-id').value = item.id;
  const regInput = document.getElementById('edit-p-registro');
  if (regInput) regInput.value = item.registro || '';
  applyRegEditPermission(regInput, document.getElementById('edit-p-reg-hint'));

  document.getElementById('edit-p-inicio').value = item.inicio || '';
  document.getElementById('edit-p-fin').value = item.fin || '';
  document.getElementById('edit-p-motivo').value = item.motivo || '';
  document.getElementById('edit-p-obs').value = item.obs || '';
  document.getElementById('modal-edit-permiso')?.classList.remove('hidden');
};

window.closeEditPermisoModal = function () {
  document.getElementById('modal-edit-permiso')?.classList.add('hidden');
};

window.handleUpdatePermiso = async function (e) {
  e.preventDefault();
  const id = document.getElementById('edit-p-id')?.value;
  const existing = permisos.find(p => p.id === id);
  if (!existing) return;

  const canEditReg = isCurrentUserAdmin();
  const nextRegistro = canEditReg
    ? normalizeCode(document.getElementById('edit-p-registro')?.value || '')
    : existing.registro;

  if (!isValidCode(nextRegistro)) {
    showToast('Ingresa un N° de registro válido (4 a 6 dígitos o 5 dígitos + A).', 'bg-[#C8102E]');
    return;
  }

  const inicio = document.getElementById('edit-p-inicio')?.value || '';
  const fin = document.getElementById('edit-p-fin')?.value || '';
  const motivo = (document.getElementById('edit-p-motivo')?.value || '').trim();
  const obs = (document.getElementById('edit-p-obs')?.value || '').trim();

  if (!inicio || !fin || !motivo) {
    showToast('Completa las fechas de inicio, fin y el motivo.', 'bg-[#C8102E]');
    return;
  }

  const updated = {
    ...existing,
    registro: nextRegistro,
    inicio,
    fin,
    motivo,
    obs,
    updatedAt: Date.now()
  };

  permisos = permisos.map(p => p.id === id ? updated : p);
  renderPermisos();
  renderCarnetReport();
  closeEditPermisoModal();

  try {
    await persistCarnet('permisos', updated);
    showToast('Boleta de permiso actualizada.', 'bg-emerald-600');
  } catch (err) {
    console.error('Error actualizando boleta:', err);
    showToast('No se pudo guardar el cambio en Firestore.', 'bg-[#C8102E]');
  }
};

window.deletePermiso = async function (id) {
  if (!isCurrentUserAdmin()) {
    showToast('Solo el administrador puede eliminar boletas de permiso.', 'bg-[#C8102E]');
    return;
  }
  const item = permisos.find(p => p.id === id);
  if (!item) return;

  const confirmed = await openDeleteConfirmModal({
    registro: item.registro || '-',
    fecha: item.fecha || todayISO,
    asesor: item.asesor || state.currentUser?.name || '-',
    motivo: `BOLETA PERMISO · ${item.motivo || ''}`,
    historial: []
  });
  if (!confirmed) return;

  try {
    if (state.firebase?.db) {
      await deleteDoc(doc(carnetRef('permisos'), id));
    }
    permisos = permisos.filter(p => p.id !== id);
    renderPermisos();
    renderCarnetReport();
    showToast(`Boleta del registro ${item.registro} eliminada.`, 'bg-slate-900');
  } catch (err) {
    console.error('Error eliminando boleta:', err);
    showToast('No se pudo eliminar la boleta en Firestore.', 'bg-[#C8102E]');
  }
};

function renderPermisos() {
  setText('badge-permisos', permisos.length);
  const listEl = document.getElementById('permisos-list');
  if (!listEl) return;
  const canDelete = isCurrentUserAdmin();

  if (permisos.length === 0) {
    listEl.innerHTML = `<div class="p-8 text-center text-xs text-slate-400">No hay boletas de permiso emitidas.</div>`;
    return;
  }

  listEl.innerHTML = permisos.map(p => `
    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div class="space-y-0.5">
        <div>
          <span class="font-black text-slate-900">${p.registro}</span> · <span class="font-bold text-[#C8102E]">${p.motivo}</span>
        </div>
        <p class="text-[11px] text-slate-500">Del ${p.inicio} al ${p.fin} · ${p.obs || '-'}</p>
        <p class="text-[10px] text-slate-400">Emisión: ${p.fecha || '-'} · Asesor: <strong class="text-slate-600">${p.asesor || '-'}</strong></p>
      </div>
      <div class="flex items-center gap-1.5">
        <button type="button" onclick="openEditPermisoModal('${p.id}')" class="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[11px] transition">
          Editar
        </button>
        ${canDelete ? `
          <button type="button" onclick="deletePermiso('${p.id}')" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-[#C8102E] text-[#C8102E] hover:text-white border border-red-200 font-bold text-[11px] transition">
            Eliminar
          </button>
        ` : ''}
      </div>
    </div>
  `).join('');
}

window.handleCreateEspecial = function (e) {
  e.preventDefault();
  especiales.unshift({
    id: `e-${Date.now()}`,
    fecha: todayISO,
    registro: normalizeCode(document.getElementById('e-registro')?.value || ''),
    tipo: document.getElementById('e-tipo')?.value || '',
    cantidad: document.getElementById('e-cantidad')?.value || '',
    obs: (document.getElementById('e-obs')?.value || '').trim(),
    asesor: state.currentUser?.name || 'Asesor SAE'
  });
  persistCarnet('especiales', especiales[0]).catch(() => showToast('No se pudo guardar el caso especial.', 'bg-[#C8102E]'));
  if (e.target && typeof e.target.reset === 'function') e.target.reset();
  renderEspeciales();
  renderCarnetReport();
  showToast('Caso especial registrado.', 'bg-emerald-600');
};

window.openEditEspecialModal = function (id) {
  const item = especiales.find(es => es.id === id);
  if (!item) return;

  document.getElementById('edit-e-id').value = item.id;
  const regInput = document.getElementById('edit-e-registro');
  if (regInput) regInput.value = item.registro || '';
  applyRegEditPermission(regInput, document.getElementById('edit-e-reg-hint'));

  document.getElementById('edit-e-tipo').value = item.tipo || 'DAÑADO';
  document.getElementById('edit-e-cantidad').value = item.cantidad || 1;
  document.getElementById('edit-e-obs').value = item.obs || '';
  document.getElementById('modal-edit-especial')?.classList.remove('hidden');
};

window.closeEditEspecialModal = function () {
  document.getElementById('modal-edit-especial')?.classList.add('hidden');
};

window.handleUpdateEspecial = async function (e) {
  e.preventDefault();
  const id = document.getElementById('edit-e-id')?.value;
  const existing = especiales.find(es => es.id === id);
  if (!existing) return;

  const canEditReg = isCurrentUserAdmin();
  const nextRegistro = canEditReg
    ? normalizeCode(document.getElementById('edit-e-registro')?.value || '')
    : existing.registro;

  if (!isValidCode(nextRegistro)) {
    showToast('Ingresa un N° de registro válido (4 a 6 dígitos o 5 dígitos + A).', 'bg-[#C8102E]');
    return;
  }

  const tipo = document.getElementById('edit-e-tipo')?.value || 'DAÑADO';
  const cantidad = Math.max(1, parseInt(document.getElementById('edit-e-cantidad')?.value || '1', 10) || 1);
  const obs = (document.getElementById('edit-e-obs')?.value || '').trim();

  if (!obs) {
    showToast('Ingresa el detalle y autorización del caso especial.', 'bg-[#C8102E]');
    return;
  }

  const updated = {
    ...existing,
    registro: nextRegistro,
    tipo,
    cantidad,
    obs,
    updatedAt: Date.now()
  };

  especiales = especiales.map(es => es.id === id ? updated : es);
  renderEspeciales();
  renderCarnetReport();
  closeEditEspecialModal();

  try {
    await persistCarnet('especiales', updated);
    showToast('Caso especial actualizado.', 'bg-emerald-600');
  } catch (err) {
    console.error('Error actualizando caso especial:', err);
    showToast('No se pudo guardar el cambio en Firestore.', 'bg-[#C8102E]');
  }
};

window.deleteEspecial = async function (id) {
  if (!isCurrentUserAdmin()) {
    showToast('Solo el administrador puede eliminar casos especiales.', 'bg-[#C8102E]');
    return;
  }
  const item = especiales.find(es => es.id === id);
  if (!item) return;

  const confirmed = await openDeleteConfirmModal({
    registro: item.registro || '-',
    fecha: item.fecha || todayISO,
    asesor: item.asesor || state.currentUser?.name || '-',
    motivo: `CASO ESPECIAL · ${item.tipo || ''}`,
    historial: []
  });
  if (!confirmed) return;

  try {
    if (state.firebase?.db) {
      await deleteDoc(doc(carnetRef('especiales'), id));
    }
    especiales = especiales.filter(es => es.id !== id);
    renderEspeciales();
    renderCarnetReport();
    showToast(`Caso especial del registro ${item.registro} eliminado.`, 'bg-slate-900');
  } catch (err) {
    console.error('Error eliminando caso especial:', err);
    showToast('No se pudo eliminar el caso especial en Firestore.', 'bg-[#C8102E]');
  }
};

function renderEspeciales() {
  setText('badge-especiales', especiales.length);
  const listEl = document.getElementById('especiales-list');
  if (!listEl) return;
  const canDelete = isCurrentUserAdmin();

  if (especiales.length === 0) {
    listEl.innerHTML = `<div class="p-8 text-center text-xs text-slate-400">No hay casos especiales registrados.</div>`;
    return;
  }

  listEl.innerHTML = especiales.map(es => `
    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="font-black text-slate-900">${es.registro}</span>
          <span class="ml-1.5 px-2 py-0.5 rounded text-[10px] font-extrabold ${es.tipo === 'DAÑADO' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-[#C8102E]'}">${es.tipo} (${es.cantidad})</span>
        </div>
        <span class="text-[11px] text-slate-400">${es.fecha || '-'}</span>
      </div>
      <p class="text-[11px] text-slate-600">${es.obs || '-'}</p>
      <div class="pt-1 flex items-center justify-between gap-2">
        <span class="text-[10px] text-slate-400">Asesor: <strong class="text-slate-600">${es.asesor || '-'}</strong></span>
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="openEditEspecialModal('${es.id}')" class="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[11px] transition">
            Editar
          </button>
          ${canDelete ? `
            <button type="button" onclick="deleteEspecial('${es.id}')" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-[#C8102E] text-[#C8102E] hover:text-white border border-red-200 font-bold text-[11px] transition">
              Eliminar
            </button>
          ` : ''}
        </div>
      </div>
    </div>
  `).join('');
}

window.addEventListener('DOMContentLoaded', () => {
  const newCodeInput = document.getElementById('new-codigo-tarjeta');
  if (newCodeInput) {
    newCodeInput.setAttribute('maxlength', '10');
    newCodeInput.setAttribute('inputmode', 'numeric');
    newCodeInput.addEventListener('input', () => {
      newCodeInput.value = normalizeCardCode(newCodeInput.value);
    });
  }
  syncDateTimePermissionUI();
  renderMotivosGrid();
  syncNewCarnetFlowUI();
  refreshAllCarnetViews();
  renderPermisos();
  renderEspeciales();
});