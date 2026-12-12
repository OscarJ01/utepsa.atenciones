import './app.js?v=80';
import './atenciones.js?v=3';

const core = window.SAECore;
if (!core) throw new Error('Could not initialize the shared History context.');
if (!document.getElementById('view-historial')) throw new Error('History page is missing its main view.');

const { state, PROCEDURES, getDateRangeFilter, isDateInRange, getStudentMonthCounts, getTodayISO, getMonthsBetweenDates, getRecentMonthsList, formatDateDisplay, formatTimeDisplay, formatMonthName, escapeHtml, isAdvisorRole, openConfirmModal, ensureMonthsLoaded, updateMonthLoadBanners, refreshAllViews, showToast, bindRecordActionHandlers } = core;

    function getFilteredHistoryRecords() {
      const search = (document.getElementById('hist-search')?.value || '').trim().toLowerCase();
      const monthFilter = document.getElementById('hist-filter-month')?.value || 'ALL';
      const procFilter = document.getElementById('hist-filter-proc')?.value || 'ALL';
      const advisorFilter = document.getElementById('hist-filter-advisor')?.value || 'ALL';
      const channelFilter = document.getElementById('hist-filter-channel')?.value || 'ALL';
      const onlyRepeats = document.getElementById('hist-filter-repeats')?.checked || false;
      const dateRange = getDateRangeFilter('hist');

      const monthCounts = getStudentMonthCounts(state.records);
return state.records.filter((r) => {
        if (!isDateInRange(r.fecha || '', dateRange)) return false;
        if (!dateRange.hasRange && monthFilter !== 'ALL' && r.mesAnio !== monthFilter) return false;
        if (isAdvisorRole()) {
          if (r.asesorUid ? r.asesorUid !== state.currentUser?.uid : r.asesor !== state.currentUser?.name) return false;
        } else if (advisorFilter !== 'ALL' && r.asesor !== advisorFilter) {
          return false;
        }
        if (channelFilter !== 'ALL' && r.canalAtencion !== channelFilter) return false;
        if (procFilter !== 'ALL' && !r.tramites?.[procFilter]) return false;
        if (onlyRepeats && (monthCounts.get(`${r.mesAnio}|${r.registro}`) || 0) <= 1) return false;
        if (search) {
          const matchCode = r.registro.toLowerCase().includes(search);
          const matchObs = (r.observaciones || '').toLowerCase().includes(search);
          if (!matchCode && !matchObs) return false;
        }
        return true;
      });
    }

   window.resetHistoryPageAndRender = function () {
      state.historyPage = 1;
      renderHistoryTable();

      // Si aún está en Modo Ahorro (solo hoy), filtrar únicamente en memoria local sin consultar Firestore
      if (!state.loadedMonths.has(getTodayISO().slice(0, 7))) return;

      const monthFilter = document.getElementById('hist-filter-month')?.value || 'ALL';
      const dateRange = getDateRangeFilter('hist');
      if (!dateRange.valid) return;

      const monthsNeeded = dateRange.hasRange
        ? getMonthsBetweenDates(dateRange.from, dateRange.to)
        : monthFilter === 'ALL'
          ? getRecentMonthsList(12)
          : [monthFilter];

      const missing = monthsNeeded.filter((ym) => ym && !state.loadedMonths.has(ym));
      if (missing.length === 0) return;

      const desc = missing.length === 1
        ? `el mes de ${formatMonthName(missing[0])}`
        : `${missing.length} meses (${formatMonthName(missing[missing.length - 1])} a ${formatMonthName(missing[0])})`;

      openConfirmModal(
        'Consultar Base de Datos (Historial)',
        `El filtro seleccionado incluye ${desc}, que aún no está descargado. ¿Desea consultar Firestore para cargar estos registros?`,
        async () => {
          const loadedNew = await ensureMonthsLoaded(missing);
          if (loadedNew) {
            updateMonthLoadBanners();
            refreshAllViews();
            showToast('Registros históricos cargados correctamente.', 'success');
          }
        }
      );
    };

   window.clearHistoryFilters = function () {
      document.getElementById('hist-search').value = '';
      document.getElementById('hist-date-from').value = '';
      document.getElementById('hist-date-to').value = '';
      document.getElementById('hist-filter-month').value = getTodayISO().slice(0, 7);
      document.getElementById('hist-filter-proc').value = 'ALL';
      document.getElementById('hist-filter-advisor').value =
        isAdvisorRole() ? state.currentUser.name : 'ALL';
      document.getElementById('hist-filter-channel').value = 'ALL';
      document.getElementById('hist-filter-repeats').checked = false;
      state.historyPage = 1;
      renderHistoryTable();
    };

    window.changeHistoryPage = function (dir) {
      const filtered = getFilteredHistoryRecords();
      const pageSize = parseInt(document.getElementById('pagination-size').value, 10) || 10;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

      if (dir === 'first') state.historyPage = 1;
      else if (dir === 'prev' && state.historyPage > 1) state.historyPage--;
      else if (dir === 'next' && state.historyPage < totalPages) state.historyPage++;
      else if (dir === 'last') state.historyPage = totalPages;

      renderHistoryTable();
    };

    function renderHistoryTable() {
      const filtered = getFilteredHistoryRecords();
      const pageSize = parseInt(document.getElementById('pagination-size').value, 10) || 10;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (state.historyPage > totalPages) state.historyPage = totalPages;

      const startIdx = (state.historyPage - 1) * pageSize;
      const pageSlice = filtered.slice(startIdx, startIdx + pageSize);
      const monthCounts = getStudentMonthCounts(state.records);
      const canDeleteRecords = state.currentUser?.role === 'Administrador';

      const tbody = document.getElementById('history-table-body');
     if (pageSlice.length === 0) {
        tbody.innerHTML = `
          <tr>
          <td colspan="18" class="py-12 text-center text-slate-500">
              No se encontraron registros que coincidan con los filtros seleccionados.
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = pageSlice.map((rec) => {
          const repeatTotal = monthCounts.get(`${rec.mesAnio}|${rec.registro}`) || 0;
          const isRepeat = repeatTotal > 1;

          const procCells = PROCEDURES.map((p) => {
            const marked = Boolean(rec.tramites?.[p.key]);
            return `
              <td class="py-2.5 px-2 text-center border-r border-slate-100">
                ${marked
                  ? '<span class="inline-flex items-center justify-center w-5 h-5 rounded bg-[#FDF2F4] text-[#C8102E] font-black text-[11px]">X</span>'
                  : '<span class="text-slate-300">-</span>'}
              </td>
            `;
          }).join('');

          return `
            <tr class="hover:bg-slate-50/90 transition">
              <td class="py-2.5 px-3 font-semibold text-slate-700 border-r border-slate-100">
                <span class="block">${escapeHtml(formatDateDisplay(rec.fecha))}</span>
                <span class="block text-[10px] font-medium text-slate-400 mt-0.5">${formatTimeDisplay(rec.createdAt)}</span>
              </td>
             <td class="py-2.5 px-3 border-r border-slate-100 ${isRepeat ? 'bg-orange-100/90' : ''}">
                <button
                  type="button"
                  onclick="openStudentTimelineModal('${escapeHtml(rec.registro)}')"
                  title="Ver expediente cronológico de ${escapeHtml(rec.registro)}"
                  class="font-black underline decoration-dotted underline-offset-2 hover:text-[#C8102E] transition ${isRepeat ? 'text-orange-900' : 'text-slate-900'}"
                >${escapeHtml(rec.registro)}</button>
                ${isRepeat ? `<span class="ml-1 text-[10px] font-bold text-orange-700" title="Atendido ${repeatTotal} veces en este mes">(${repeatTotal}x)</span>` : ''}
              </td>
              ${procCells}
              <td class="py-2.5 px-3 font-medium text-slate-700 border-r border-slate-100 max-w-[220px] truncate" title="${escapeHtml(rec.observaciones || '')}">${escapeHtml(rec.observaciones || '-')}</td>
              <td class="py-2.5 px-3 border-r border-slate-100">
                <span class="px-2 py-1 rounded-md text-[10px] font-bold ${
                  rec.canalAtencion === 'wati'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-[#C8102E]'
                }">${rec.canalAtencion === 'wati' ? 'WATI' : 'Plataforma'}</span>
              </td>
              <td class="py-2.5 px-3 text-slate-600 font-semibold border-r border-slate-100">${escapeHtml(rec.asesor)}</td>
              <td class="py-2.5 px-3 text-center">
                <div class="inline-flex items-center gap-1">
                  <button type="button" data-record-action="edit" data-record-id="${escapeHtml(rec.id)}" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]">Editar</button>
                  ${canDeleteRecords ? `<button type="button" data-record-action="delete" data-record-id="${escapeHtml(rec.id)}" data-record-code="${escapeHtml(rec.registro)}" class="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-[#C8102E] font-bold text-[11px]">Eliminar</button>` : ''}
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }
     bindRecordActionHandlers(tbody);

      // Renderizar Fila de Totales Dinámicos al pie de la tabla
      const tfoot = document.getElementById('history-table-foot');
      if (tfoot) {
        if (filtered.length === 0) {
          tfoot.innerHTML = '';
        } else {
          const uniqueStudents = new Set(filtered.map((r) => r.registro)).size;
          const watiTotal = filtered.filter((r) => r.canalAtencion === 'wati').length;
          const platTotal = filtered.length - watiTotal;
          let totalMarks = 0;

          const procTotalsHtml = PROCEDURES.map((p) => {
            const cnt = filtered.reduce((acc, r) => acc + (r.tramites?.[p.key] ? 1 : 0), 0);
            totalMarks += cnt;
            return `<td class="py-2.5 px-2 text-center border-r border-red-200/80 ${cnt > 0 ? 'text-[#C8102E] font-black' : 'text-red-300 font-semibold'}">${cnt}</td>`;
          }).join('');

          tfoot.innerHTML = `
            <tr>
              <td class="py-2.5 px-3 border-r border-red-200/80 text-[#9E0B22]">TOTALES (${filtered.length})</td>
              <td class="py-2.5 px-3 border-r border-red-200/80 text-slate-700">${uniqueStudents} únicos</td>
              ${procTotalsHtml}
              <td class="py-2.5 px-3 border-r border-red-200/80 text-[#C8102E]">${totalMarks} trámites (X)</td>
              <td class="py-2.5 px-3 border-r border-red-200/80 text-slate-700">${platTotal} Plat · ${watiTotal} WATI</td>
              <td class="py-2.5 px-3 border-r border-red-200/80 text-slate-400">—</td>
              <td class="py-2.5 px-3 text-center text-slate-400">—</td>
            </tr>
          `;
        }
      }

      const showingFrom = filtered.length === 0 ? 0 : startIdx + 1;
      const showingTo = Math.min(filtered.length, startIdx + pageSize);
      document.getElementById('pagination-info').textContent =
        `Mostrando ${showingFrom.toLocaleString('es-BO')} - ${showingTo.toLocaleString('es-BO')} de ${filtered.length.toLocaleString('es-BO')} registros`;
      document.getElementById('pagination-page-indicator').textContent =
        `Página ${state.historyPage} de ${totalPages}`;

      document.getElementById('btn-page-first').disabled = state.historyPage <= 1;
      document.getElementById('btn-page-prev').disabled = state.historyPage <= 1;
      document.getElementById('btn-page-next').disabled = state.historyPage >= totalPages;
      document.getElementById('btn-page-last').disabled = state.historyPage >= totalPages;
    }

    // =========================================================================

window.SAEHistory = Object.freeze({ getFilteredHistoryRecords, renderHistoryTable });
