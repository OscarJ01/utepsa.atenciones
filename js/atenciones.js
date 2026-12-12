import './app.js?v=80';

const core = window.SAECore;
if (!core) throw new Error('Could not initialize the shared attendance context.');
if (!document.getElementById('modal-edit')) throw new Error('Attendance edit form was not found.');

const { state, PROCEDURES, appId, getAllowedProceduresForCurrentUser, canUserAccessProcedure, getStudentTimelineRecordRef, getStudentTimelineCollectionRef, createStudentTimelineRecordData, mapFirestoreRecord, getDocs, doc, writeBatch, normalizeStudentCodeInput, isValidStudentCode, setDateFieldEditable, setRecordCodeEditable, escapeHtml, formatDateDisplay, formatTimeDisplay, openConfirmModal, showToast, closeModal, refreshAllViews } = core;

    window.handleEditStudentCodeInput = function (rawVal) {
      document.getElementById('edit-registro').value = normalizeStudentCodeInput(rawVal);
    };

// 9. EDICIÓN Y ELIMINACIÓN DE REGISTROS (SIN confirm() NATIVO)
    // =========================================================================
    window.selectEditChannel = function (channel) {
      state.editChannelAtencion = channel === 'wati' ? 'wati' : 'plataforma';
      const btnPlat = document.getElementById('edit-channel-btn-plataforma');
      const btnWati = document.getElementById('edit-channel-btn-wati');
      if (!btnPlat || !btnWati) return;

      if (state.editChannelAtencion === 'wati') {
        btnWati.className = 'px-3.5 py-2.5 rounded-xl border-2 border-emerald-600 bg-emerald-50 text-emerald-800 text-xs font-extrabold flex items-center justify-center gap-2 transition shadow-sm';
        btnPlat.className = 'px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 text-xs font-extrabold flex items-center justify-center gap-2 transition';
      } else {
        btnPlat.className = 'px-3.5 py-2.5 rounded-xl border-2 border-[#C8102E] bg-[#FDF2F4] text-[#C8102E] text-xs font-extrabold flex items-center justify-center gap-2 transition shadow-sm';
        btnWati.className = 'px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 text-xs font-extrabold flex items-center justify-center gap-2 transition';
      }
    };

    window.openEditModal = function (recordId) {
      const rec = state.records.find((r) => r.id === recordId);
      if (!rec) return;

      document.getElementById('edit-record-id').value = rec.id;
      document.getElementById('edit-registro').value = rec.registro;
      const canEditStudentCode = state.currentUser?.role === 'Administrador';
      setRecordCodeEditable(document.getElementById('edit-registro'), canEditStudentCode);
      const editDateInput = document.getElementById('edit-fecha');
      editDateInput.value = rec.fecha;
      const canEditAttendanceDate = state.currentUser?.role === 'Administrador';
      setDateFieldEditable(editDateInput, canEditAttendanceDate);
      document.getElementById('edit-fecha-help').textContent = canEditAttendanceDate
        ? 'El administrador puede modificar esta fecha'
        : 'Los asesores no pueden modificar la fecha del registro';
      document.getElementById('edit-observaciones').value = rec.observaciones || '';
      selectEditChannel(rec.canalAtencion === 'wati' ? 'wati' : 'plataforma');

      state.editSelectedProcedures.clear();
      PROCEDURES.forEach((p) => {
        if (rec.tramites?.[p.key]) state.editSelectedProcedures.add(p.key);
      });

      state.editCongelamientoFee = rec.congelamientoDetalle?.tipoArancel || '';
      const editCongCheck = document.getElementById('edit-cong-carta-check');
      if (editCongCheck) editCongCheck.checked = Boolean(rec.congelamientoDetalle?.cartaRecepcionada);

      renderEditProceduresGrid();
      updateEditCongelamientoSubpanelUI();
      document.getElementById('modal-edit').classList.remove('hidden');
    };

    function updateEditCongelamientoSubpanelUI() {
      const subpanel = document.getElementById('edit-congelamiento-subpanel');
      if (!subpanel) return;
      const isSelected = state.editSelectedProcedures.has('congelamiento');
      subpanel.classList.toggle('hidden', !isSelected);
      ['GRATIS', '300', '500'].forEach((fee) => {
        const btn = document.getElementById(`edit-cong-fee-btn-${fee}`);
        if (!btn) return;
        const active = state.editCongelamientoFee === fee;
        btn.className = active
          ? 'py-2 px-2.5 rounded-xl border-2 border-[#C8102E] bg-[#C8102E] text-white text-xs font-extrabold transition'
          : 'py-2 px-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-[#C8102E] text-xs font-extrabold transition';
      });
    }

    window.selectEditCongelamientoFee = function (fee) {
      state.editCongelamientoFee = fee;
      updateEditCongelamientoSubpanelUI();
    };

   function renderEditProceduresGrid() {
    const container = document.getElementById('edit-procedures-grid');
    const visibleProcedures = getAllowedProceduresForCurrentUser();
    container.innerHTML = visibleProcedures.map((p) => {
        const active = state.editSelectedProcedures.has(p.key);
        return `
          <button
            type="button"
            onclick="toggleEditProcedure('${p.key}')"
            class="p-2.5 rounded-xl border text-left text-xs font-bold flex items-center gap-2 transition ${
              active
                ? 'bg-[#C8102E] border-[#C8102E] text-white'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#C8102E]'
            }"
          >
            <span class="w-4 h-4 rounded flex items-center justify-center text-[10px] font-black ${
              active ? 'bg-white text-[#C8102E]' : 'bg-white border border-slate-300'
            }">${active ? 'X' : ''}</span>
            <span class="truncate">${p.label}</span>
          </button>
        `;
      }).join('');
    }

    window.toggleEditProcedure = function (key) {
    const proc = PROCEDURES.find((p) => p.key === key);
    if (!proc || !canUserAccessProcedure(proc)) return;
    if (state.editSelectedProcedures.has(key)) state.editSelectedProcedures.delete(key);
    else state.editSelectedProcedures.add(key);
    renderEditProceduresGrid();
    updateEditCongelamientoSubpanelUI();
  };

    window.handleUpdateRecord = async function (e) {
      e.preventDefault();
      const id = document.getElementById('edit-record-id').value;
      const existingRecord = state.records.find((record) => record.id === id);
      if (!existingRecord) {
        showToast('No se encontró el registro que intenta editar.', 'error');
        return;
      }
      const canEditStudentCode = state.currentUser?.role === 'Administrador';
      const registro = canEditStudentCode
        ? normalizeStudentCodeInput(document.getElementById('edit-registro').value)
        : existingRecord.registro;
      const fecha = state.currentUser?.role === 'Administrador'
        ? document.getElementById('edit-fecha').value
        : existingRecord.fecha;
      const observaciones = document.getElementById('edit-observaciones').value.trim().toUpperCase();

      if (!isValidStudentCode(registro)) {
        showToast('Ingrese un código de 4 a 6 dígitos o cinco dígitos seguidos de A.', 'error');
        return;
      }
      if (canEditStudentCode) {
        document.getElementById('edit-registro').value = registro;
      }
      if (!fecha) {
        showToast('La fecha de atención es obligatoria.', 'error');
        return;
      }
     if (state.editSelectedProcedures.size === 0) {
        showToast('Seleccione al menos un trámite.', 'error');
        return;
      }

      const hasCongelamiento = state.editSelectedProcedures.has('congelamiento');
      if (hasCongelamiento && !['GRATIS', '300', '500'].includes(state.editCongelamientoFee)) {
        showToast('Seleccione si el retiro/congelamiento es Retiro Gratis, 300 Bs o 500 Bs.', 'error');
        return;
      }

      const congelamientoDetalle = hasCongelamiento
        ? {
            cartaRecepcionada: Boolean(document.getElementById('edit-cong-carta-check')?.checked),
            tipoArancel: state.editCongelamientoFee,
            montoBs: state.editCongelamientoFee === '300' ? 300 : state.editCongelamientoFee === '500' ? 500 : 0
          }
        : null;

      const tramites = {};
    PROCEDURES.forEach((p) => {
      tramites[p.key] = canUserAccessProcedure(p) && state.editSelectedProcedures.has(p.key);
    });
      const mesAnio = fecha.slice(0, 7);
      const canalAtencion = state.editChannelAtencion === 'wati' ? 'wati' : 'plataforma';

      if (state.firebase.db && state.firebase.auth?.currentUser && !id.startsWith('local_')) {
        try {
          const docRef = doc(state.firebase.db, 'artifacts', appId, 'public', 'data', 'atenciones', id);
          const updates = canEditStudentCode
            ? { registro, fecha, mesAnio, canalAtencion, tramites, congelamientoDetalle, observaciones }
            : { canalAtencion, tramites, congelamientoDetalle, observaciones };
          const batch = writeBatch(state.firebase.db);
          batch.update(docRef, updates);
          if (canEditStudentCode && existingRecord.registro !== registro) {
            batch.delete(getStudentTimelineRecordRef(existingRecord.registro, id));
          }
          batch.set(
            getStudentTimelineRecordRef(registro, id),
            createStudentTimelineRecordData({ ...existingRecord, ...updates, id })
          );
          await batch.commit();
       } catch (err) {
  console.error('Error actualizando en Firestore:', err);

  const mensajes = {
    'permission-denied':
      'Firestore rechazó la modificación. Verifique que sea su registro y que su rol tenga permiso para editar esos campos.',
    'not-found':
      'El registro ya no existe en Firestore. Actualice la página e inténtelo de nuevo.',
    'unavailable':
      'No hay conexión con Firestore. Revise internet e inténtelo de nuevo.'
  };

  showToast(
    mensajes[err?.code] || `No se pudo guardar: ${err?.message || 'error desconocido'}`,
    'error'
  );
  return;
}
      } else {
        const idx = state.records.findIndex((r) => r.id === id);
        if (idx !== -1) {
          state.records[idx] = { ...state.records[idx], registro, fecha, mesAnio, canalAtencion, tramites, congelamientoDetalle, observaciones };
          refreshAllViews();
        }
      }
      closeModal('modal-edit');
      showToast('Registro actualizado correctamente.', 'success');
    };

    window.requestDeleteRecord = function (id, registroCode) {
      if (!state.currentUser || state.currentUser.role !== 'Administrador') {
        showToast('Solo un administrador puede eliminar registros.', 'error');
        return;
      }

      const recordToDelete = state.records.find((record) => record.id === id);
      const procedureNames = recordToDelete
        ? PROCEDURES.filter((procedure) => recordToDelete.tramites?.[procedure.key]).map((procedure) => procedure.label)
        : [];
      const recordDetails = recordToDelete
        ? `Fecha: ${formatDateDisplay(recordToDelete.fecha)}\nAsesor: ${recordToDelete.asesor || 'No disponible'}\nTrámites: ${procedureNames.length ? procedureNames.join(', ') : 'Sin detalle'}`
        : 'No se encontró el detalle de la atención en la lista actual.';

      openConfirmModal(
        'Confirmar eliminación de atención',
        `¿Seguro que deseas eliminar este registro de atención?\n\nEstudiante: ${registroCode}\n${recordDetails}\n\nSe eliminará de Registro, Historial y del Expediente Cronológico SAE. Esta acción no se puede deshacer.`,
        async () => {
          if (state.firebase.db && state.firebase.auth?.currentUser && !String(id).startsWith('local_')) {
            try {
              const docRef = doc(state.firebase.db, 'artifacts', appId, 'public', 'data', 'atenciones', id);
              const batch = writeBatch(state.firebase.db);
              batch.delete(docRef);
              batch.delete(getStudentTimelineRecordRef(registroCode, id));
              await batch.commit();
              state.records = state.records.filter((r) => r.id !== id);
              refreshAllViews();
              showToast(`Registro ${registroCode} eliminado correctamente.`, 'success');
            } catch (err) {
              console.error('Error eliminando en Firestore:', err);
              showToast('Error al eliminar en Firestore. Verifique permisos.', 'error');
            }
          } else {
            state.records = state.records.filter((r) => r.id !== id);
            refreshAllViews();
            showToast(`Registro ${registroCode} eliminado.`, 'info');
          }
        }
      );
    };

    function renderStudentTimelineCards(studentCode, studentRecords) {
      const totalProcedures = studentRecords.reduce(
        (acc, r) => acc + PROCEDURES.filter((p) => r.tramites?.[p.key]).length,
        0
      );
      const watiVisits = studentRecords.filter((r) => r.canalAtencion === 'wati').length;
      const platVisits = studentRecords.length - watiVisits;

      document.getElementById('timeline-modal-summary').innerHTML = `
        <span>${studentRecords.length} atención(es) en los últimos 12 meses · ${totalProcedures} trámite(s)</span>
        <span class="text-slate-500">${platVisits} Plataforma · ${watiVisits} WATI</span>
      `;

      const body = document.getElementById('timeline-modal-body');
      if (studentRecords.length === 0) {
        body.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">No se encontraron atenciones para este estudiante.</p>`;
        return;
      }

      body.innerHTML = studentRecords.map((rec, idx) => {
        const activeProcs = PROCEDURES.filter((p) => rec.tramites?.[p.key]).map((p) => p.label);
        const isWati = rec.canalAtencion === 'wati';
        const isOwn = rec.asesorUid
          ? rec.asesorUid === state.currentUser?.uid
          : rec.asesor === state.currentUser?.name;

        return `
          <div class="p-4 rounded-2xl border ${idx === 0 ? 'border-orange-300 bg-orange-50/40' : 'border-slate-200 bg-white'} space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-black text-slate-800">${escapeHtml(formatDateDisplay(rec.fecha))} · ${formatTimeDisplay(rec.createdAt)}</span>
                ${idx === 0 ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-orange-200 text-orange-900">Más reciente</span>' : ''}
                ${isOwn
                  ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">Tu atención</span>'
                  : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800">Otro asesor</span>'}
              </div>
              <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                isWati ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-[#C8102E]'
              }">${isWati ? 'WATI' : 'Plataforma'}</span>
            </div>
            <p class="text-xs text-slate-600"><span class="font-bold text-slate-700">Asesor:</span> <span class="font-extrabold ${isOwn ? 'text-slate-800' : 'text-[#C8102E]'}">${escapeHtml(rec.asesor || '-')}</span></p>
            <div class="flex flex-wrap gap-1.5">
              ${activeProcs.map((lbl) => `
                <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#FDF2F4] text-[#C8102E] border border-red-100">X ${lbl}</span>
              `).join('')}
            </div>
            <p class="text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
              <span class="font-bold text-slate-700">Obs:</span> ${escapeHtml(rec.observaciones || '-')}
            </p>
          </div>
        `;
      }).join('');
    }

   window.openStudentTimelineModal = async function (studentCode) {
      if (!studentCode) return;

      const cutoffDate = new Date();
      cutoffDate.setFullYear(cutoffDate.getFullYear() - 1);
      const cutoffISO = `${cutoffDate.getFullYear()}-${String(cutoffDate.getMonth() + 1).padStart(2, '0')}-${String(cutoffDate.getDate()).padStart(2, '0')}`;
      const isWithinLast12Months = (record) => /^\d{4}-\d{2}-\d{2}$/.test(record.fecha || '')
        && record.fecha >= cutoffISO;

      const sortRecords = (list) => list.sort((a, b) => {
        if (b.fecha !== a.fecha) return b.fecha.localeCompare(a.fecha);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

      const timelineMap = new Map();

      // 1. Cargar las atenciones locales disponibles
      state.records
        .filter((record) => String(record.registro).trim() === String(studentCode).trim())
        .filter(isWithinLast12Months)
        .forEach((record) => timelineMap.set(record.id, record));

      document.getElementById('timeline-modal-title').textContent = `Estudiante: ${studentCode}`;
      renderStudentTimelineCards(studentCode, sortRecords(Array.from(timelineMap.values())));
      document.getElementById('modal-student-timeline').classList.remove('hidden');

      // 2. Consultar directamente en Firestore todas las atenciones globales de este estudiante
      if (state.firebase.db && state.firebase.auth?.currentUser) {
        try {
          const timelineRef = getStudentTimelineCollectionRef(String(studentCode).trim());
          const snap = await getDocs(timelineRef);

          snap.forEach((docSnap) => {
            const record = mapFirestoreRecord(docSnap);
            if (isWithinLast12Months(record) && !timelineMap.has(docSnap.id)) {
              timelineMap.set(docSnap.id, record);
            }
          });

          // Refrescar el modal con el consolidado total de todos los asesores
          if (document.getElementById('timeline-modal-title').textContent === `Estudiante: ${studentCode}`) {
            renderStudentTimelineCards(studentCode, sortRecords(Array.from(timelineMap.values())));
          }
        } catch (err) {
          console.error('Error al sincronizar el expediente global del estudiante:', err);
          showToast('No se pudo cargar el expediente (' + (err?.code || 'error-desconocido') + ').', 'error');
        }
      }
    };
