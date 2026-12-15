import './app.js?v=80';

const core = window.SAECore;
if (!core) throw new Error('Could not initialize the shared Reports context.');
if (!document.getElementById('view-reportes')) throw new Error('Reports page is missing its main view.');

const { state, PROCEDURES, isAdvisorRole, getDateRangeFilter, isDateInRange, getTodayISO, formatDateDisplay, formatMonthName, escapeHtml, showToast, triggerDownload, ensureMonthsLoaded, updateMonthLoadBanners, refreshAllViews, getMonthsBetweenDates } = core;

// =========================================================================
    // 10. DASHBOARD DE REPORTE MENSUAL, KPIs Y GRÁFICOS (Chart.js)
    // =========================================================================
  function getFilteredReportRecords(advisorFilter, channelFilter = state.reportChannelFilter) {
      const selectedMonth = document.getElementById('report-month-select').value || getTodayISO().slice(0, 7);
      const selectedAdvisor = advisorFilter
        || document.getElementById('report-advisor-select').value
        || 'ALL';
      const selectedChannel = channelFilter || 'ALL';
      const dateRange = getDateRangeFilter('report');

      return state.records.filter((record) => {
        if (!isDateInRange(record.fecha || '', dateRange)) return false;
        if (!dateRange.hasRange && record.mesAnio !== selectedMonth) return false;

        // Si es administrador o supervisor, ve todo. Si es asesor, por defecto ve lo suyo, 
        // pero permite consolidar si el filtro global está activo.
        if (advisorFilter !== 'ALL' && selectedAdvisor !== 'ALL') {
          const recAsesor = (record.asesor || '').trim().toLowerCase();
          const targetAdv = selectedAdvisor.trim().toLowerCase();
          const matchesName = recAsesor === targetAdv || recAsesor.includes(targetAdv) || targetAdv.includes(recAsesor);
          const matchesUid = record.asesorUid && record.asesorUid === selectedAdvisor;
          if (!matchesName && !matchesUid) return false;
        } else if (isAdvisorRole() && advisorFilter === 'ALL' && selectedAdvisor === 'ALL') {
          const currentUid = state.currentUser?.uid;
          const currentName = (state.currentUser?.name || '').trim().toLowerCase();
          const recUid = record.asesorUid || '';
          const recAsesor = (record.asesor || '').trim().toLowerCase();

          const matchesUid = currentUid && recUid && recUid === currentUid;
          const matchesName = currentName && recAsesor && (
            recAsesor === currentName || 
            currentName.includes(recAsesor) || 
            recAsesor.includes(currentName)
          );
          if (!matchesUid && !matchesName) return false;
        }

        if (selectedChannel !== 'ALL' && record.canalAtencion !== selectedChannel) return false;
        return true;
      });
    }

    const REPORT_SECTION_LABELS = {
      kpis: 'Tarjetas KPI',
      tramites: 'Trámites (Gráfico y Tabla)',
      diario: 'Evolución Diaria',
      asesores: 'Asesores y Horarios',
    congelamientos: 'Retiro / Congelamiento'
  };

    function applyReportSectionsVisibilityUI() {
      Object.entries(REPORT_SECTION_LABELS).forEach(([key, label]) => {
        const visible = state.reportSections[key] !== false;
        const sectionEl = document.getElementById(`report-section-${key}`);
        const btnEl = document.getElementById(`sec-toggle-${key}`);

        if (sectionEl) sectionEl.classList.toggle('hidden', !visible);
        if (btnEl) {
          btnEl.innerHTML = `<span>${visible ? '✓' : '✕'} ${label}</span>`;
          btnEl.className = visible
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border bg-[#FDF2F4] text-[#C8102E] border-red-200 transition'
            : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border bg-slate-50 text-slate-400 border-slate-200 hover:text-slate-600 transition';
        }
      });

      // Redimensionar instancias Chart.js al volver a mostrarlas
      requestAnimationFrame(() => {
        if (state.reportSections.tramites) state.charts.procedures?.resize();
        if (state.reportSections.diario) state.charts.daily?.resize();
        if (state.reportSections.asesores) {
          state.charts.advisors?.resize();
          state.charts.hourly?.resize();
        }
      });
    }

    window.toggleReportSection = function (sectionKey) {
      if (!(sectionKey in state.reportSections)) return;
      const activeCount = Object.values(state.reportSections).filter(Boolean).length;
      if (state.reportSections[sectionKey] && activeCount <= 1) {
        showToast('Debe mantener al menos una sección visible en el reporte.', 'info');
        return;
      }
      state.reportSections[sectionKey] = !state.reportSections[sectionKey];
      applyReportSectionsVisibilityUI();
    };

    window.setReportSectionsPreset = function (preset) {
      if (preset === 'CONG_ONLY') {
        state.reportSections = {
          kpis: false,
          tramites: false,
          diario: false,
          asesores: false,
          congelamientos: true
        };
      } else {
        state.reportSections = {
          kpis: true,
          tramites: true,
          diario: true,
          asesores: true,
          congelamientos: true
        };
      }
      applyReportSectionsVisibilityUI();
    };

    window.setReportChannelFilter = function (channel) {
      state.reportChannelFilter = ['wati', 'plataforma'].includes(channel) ? channel : 'ALL';
      renderMonthlyReport();
    };

    function updateReportChannelUI() {
      const active = state.reportChannelFilter || 'ALL';
      const btnAll = document.getElementById('report-channel-btn-ALL');
      const btnPlat = document.getElementById('report-channel-btn-plataforma');
      const btnWati = document.getElementById('report-channel-btn-wati');
      const dotPlat = document.getElementById('report-channel-dot-plataforma');
      const dotWati = document.getElementById('report-channel-dot-wati');
      const statusBadge = document.getElementById('report-channel-status-badge');
      const cardPlat = document.getElementById('kpi-card-platform');
      const cardWati = document.getElementById('kpi-card-wati');
      const badgePlat = document.getElementById('kpi-badge-platform');
      const badgeWati = document.getElementById('kpi-badge-wati');

      const baseBtn = 'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition';
      const inactiveBtn = `${baseBtn} bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100`;

      if (btnAll) {
        btnAll.className = active === 'ALL'
          ? `${baseBtn} bg-slate-800 text-white border-slate-800 shadow-sm`
          : inactiveBtn;
      }
      if (btnPlat) {
        btnPlat.className = active === 'plataforma'
          ? `${baseBtn} bg-[#C8102E] text-white border-[#C8102E] shadow-sm`
          : inactiveBtn;
      }
      if (btnWati) {
        btnWati.className = active === 'wati'
          ? `${baseBtn} bg-emerald-600 text-white border-emerald-600 shadow-sm`
          : inactiveBtn;
      }

      if (dotPlat) {
        dotPlat.className = `w-2 h-2 rounded-full ${active === 'plataforma' ? 'bg-white' : 'bg-[#C8102E]'}`;
      }
      if (dotWati) {
        dotWati.className = `w-2 h-2 rounded-full ${active === 'wati' ? 'bg-white' : 'bg-emerald-500'}`;
      }

      if (statusBadge) {
        if (active === 'wati') {
          statusBadge.textContent = 'Mostrando solo WATI';
          statusBadge.className = 'px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200';
        } else if (active === 'plataforma') {
          statusBadge.textContent = 'Mostrando solo Plataforma';
          statusBadge.className = 'px-3 py-1 rounded-full text-[11px] font-bold bg-[#FDF2F4] text-[#C8102E] border border-red-200';
        } else {
          statusBadge.textContent = 'Mostrando todos los canales';
          statusBadge.className = 'px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200';
        }
      }

      if (cardPlat && badgePlat) {
        if (active === 'plataforma') {
          cardPlat.className = 'bg-[#FDF2F4]/40 p-4 rounded-2xl border-2 border-[#C8102E] ring-4 ring-red-100 shadow-md transition-all duration-200';
          badgePlat.classList.remove('hidden');
        } else if (active === 'wati') {
          cardPlat.className = 'bg-white p-4 rounded-2xl border border-slate-200 shadow-sm opacity-50 transition-all duration-200';
          badgePlat.classList.add('hidden');
        } else {
          cardPlat.className = 'bg-white p-4 rounded-2xl border border-red-200 shadow-sm transition-all duration-200';
          badgePlat.classList.add('hidden');
        }
      }

      if (cardWati && badgeWati) {
        if (active === 'wati') {
          cardWati.className = 'bg-emerald-50/40 p-4 rounded-2xl border-2 border-emerald-500 ring-4 ring-emerald-100 shadow-md transition-all duration-200';
          badgeWati.classList.remove('hidden');
        } else if (active === 'plataforma') {
          cardWati.className = 'bg-white p-4 rounded-2xl border border-slate-200 shadow-sm opacity-50 transition-all duration-200';
          badgeWati.classList.add('hidden');
        } else {
          cardWati.className = 'bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm transition-all duration-200';
          badgeWati.classList.add('hidden');
        }
      }
    }

    function renderMonthlyReport() {
      updateReportAdvisorsHeading();
      updateReportChannelUI();
      applyReportSectionsVisibilityUI();
      const selectedMonth = document.getElementById('report-month-select').value || getTodayISO().slice(0, 7);
      const selectedAdvisor = document.getElementById('report-advisor-select').value || 'ALL';
      const selectedChannel = state.reportChannelFilter || 'ALL';
      const dateRange = getDateRangeFilter('report');

     const periodAllRecords = getFilteredReportRecords('ALL', selectedChannel);
      const advisorAllChannelsRecords = getFilteredReportRecords(selectedAdvisor, 'ALL');
      const filteredRecords = getFilteredReportRecords(selectedAdvisor, selectedChannel);

      // Cálculo de Atendidos Hoy respetando el filtro de asesor seleccionado
      const todayISO = getTodayISO();
      const isAdminUser = state.currentUser?.role === 'Administrador';
      const todayAllChannelRecords = state.records.filter(
        (r) => r.fecha === todayISO && (selectedChannel === 'ALL' || r.canalAtencion === selectedChannel)
      );

      const todayLabelEl = document.getElementById('kpi-today-label');
      const todayScopeEl = document.getElementById('kpi-today-scope-badge');
      const todayCountEl = document.getElementById('kpi-today-attentions');
      const todayBreakEl = document.getElementById('kpi-today-breakdown');

      if (todayCountEl && todayLabelEl && todayScopeEl && todayBreakEl) {
        if (isAdminUser && selectedAdvisor === 'ALL') {
          const ownTodayCount = todayAllChannelRecords.filter(
            (r) => r.asesorUid === state.currentUser?.uid || r.asesor === state.currentUser?.name
          ).length;
          const teamTodayCount = Math.max(0, todayAllChannelRecords.length - ownTodayCount);

          todayLabelEl.textContent = 'Atendidos Hoy (General)';
          todayScopeEl.textContent = 'Global SAE';
          todayScopeEl.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FDF2F4] text-[#C8102E]';
          todayCountEl.textContent = todayAllChannelRecords.length.toLocaleString('es-BO');
          todayBreakEl.textContent = `Tuyas: ${ownTodayCount} · Equipo: ${teamTodayCount}`;
        } else if (isAdminUser && selectedAdvisor !== 'ALL') {
          const advisorTodayCount = todayAllChannelRecords.filter(
            (r) => r.asesor === selectedAdvisor || r.asesorUid === selectedAdvisor
          ).length;

          todayLabelEl.textContent = 'Atendidos Hoy';
          todayScopeEl.textContent = 'Por asesor';
          todayScopeEl.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700';
          todayCountEl.textContent = advisorTodayCount.toLocaleString('es-BO');
          todayBreakEl.textContent = `${selectedAdvisor} · ${formatDateDisplay(todayISO)}`;
        } else {
          const targetName = state.currentUser?.name || '';
          const targetUid = state.currentUser?.uid || '';
          const myTodayRecords = todayAllChannelRecords.filter(
            (r) => r.asesorUid === targetUid || r.asesor === targetName
          );
          todayLabelEl.textContent = 'Total Atendidos Hoy';
          todayScopeEl.textContent = 'Mis atenciones';
          todayScopeEl.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700';
          todayCountEl.textContent = myTodayRecords.length.toLocaleString('es-BO');
          todayBreakEl.textContent = `${formatDateDisplay(todayISO)} · Solo tus registros`;
        }
      }

      const totalAttentions = filteredRecords.length;
      const totalChannelBase = advisorAllChannelsRecords.length;
      const watiAttentions = advisorAllChannelsRecords.filter((record) => record.canalAtencion === 'wati').length;
      const platformAttentions = totalChannelBase - watiAttentions;
      const platformPct = totalChannelBase > 0
        ? Math.round((platformAttentions / totalChannelBase) * 100)
        : 0;
      const watiPct = totalChannelBase > 0
        ? Math.round((watiAttentions / totalChannelBase) * 100)
        : 0;

      document.getElementById('kpi-channel-platform-count').textContent =
        platformAttentions.toLocaleString('es-BO');
      document.getElementById('kpi-channel-platform-pct').textContent = `${platformPct}%`;
      document.getElementById('kpi-channel-platform-bar').style.width = `${platformPct}%`;
      document.getElementById('kpi-channel-wati-count').textContent =
        watiAttentions.toLocaleString('es-BO');
      document.getElementById('kpi-channel-wati-pct').textContent = `${watiPct}%`;
      document.getElementById('kpi-channel-wati-bar').style.width = `${watiPct}%`;

      const uniqueAdvisorsInPeriod = new Set(periodAllRecords.map((r) => r.asesor));
      const advisorMultiplier = selectedAdvisor === 'ALL' ? Math.max(1, uniqueAdvisorsInPeriod.size) : 1;
      const minGoal = 1000 * advisorMultiplier;
      const maxGoal = 1500 * advisorMultiplier;
      const midGoal = 1250 * advisorMultiplier;
      const goalPct = dateRange.hasRange
        ? null
        : Math.min(100, Math.round((totalAttentions / midGoal) * 100));

     const isWatiTheme = selectedChannel === 'wati';

      const goalBadgeEl = document.getElementById('kpi-goal-badge');
      goalBadgeEl.textContent = dateRange.hasRange
        ? 'Rango seleccionado'
        : `Meta: ${minGoal.toLocaleString('es-BO')}-${maxGoal.toLocaleString('es-BO')}`;
      goalBadgeEl.className = isWatiTheme
        ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700'
        : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FDF2F4] text-[#C8102E]';

      document.getElementById('kpi-total-attentions').textContent = totalAttentions.toLocaleString('es-BO');

      const goalPctEl = document.getElementById('kpi-goal-pct');
      goalPctEl.textContent = goalPct === null ? '—' : `${goalPct}%`;
      goalPctEl.className = isWatiTheme ? 'text-emerald-700 font-bold' : 'text-[#C8102E] font-bold';

      const goalBarEl = document.getElementById('kpi-goal-bar');
      goalBarEl.style.width = `${goalPct || 0}%`;
      goalBarEl.className = isWatiTheme
        ? 'h-full bg-emerald-600 rounded-full transition-all duration-500'
        : 'h-full bg-[#C8102E] rounded-full transition-all duration-500';

     document.getElementById('kpi-total-label').textContent =
        dateRange.hasRange ? 'Total de atenciones del periodo' : 'Total de atenciones del mes';
      document.getElementById('kpi-goal-caption').textContent =
        dateRange.hasRange ? 'Meta mensual no aplicable' : 'Meta mensual por asesor';

      const studentFreq = new Map();
      filteredRecords.forEach((r) => {
        studentFreq.set(r.registro, (studentFreq.get(r.registro) || 0) + 1);
      });
      const uniqueStudentsCount = studentFreq.size;
      const repeatAttentionsCount = Math.max(0, totalAttentions - uniqueStudentsCount);
      const repeatPct = totalAttentions > 0 ? ((repeatAttentionsCount / totalAttentions) * 100).toFixed(1) : '0.0';

      document.getElementById('kpi-unique-students').textContent = uniqueStudentsCount.toLocaleString('es-BO');
      document.getElementById('kpi-repeat-count').textContent = `+${repeatAttentionsCount.toLocaleString('es-BO')} re-consultas`;
      document.getElementById('kpi-repeat-rate').textContent =
        `${repeatPct}% de atenciones recurrentes en el ${dateRange.hasRange ? 'periodo' : 'mes'}`;

      const procCounts = PROCEDURES.map((p) => {
        let count = 0;
        filteredRecords.forEach((r) => {
          if (r.tramites?.[p.key]) count++;
        });
        return { ...p, count };
      }).sort((a, b) => b.count - a.count);

      const totalProcMarks = procCounts.reduce((acc, item) => acc + item.count, 0);
      document.getElementById('total-marks-badge').textContent = `${totalProcMarks.toLocaleString('es-BO')} trámites (X)`;

      const topProcDotEl = document.getElementById('kpi-top-procedure-dot');
      if (topProcDotEl) {
        topProcDotEl.className = isWatiTheme
          ? 'w-2.5 h-2.5 rounded-full bg-emerald-500'
          : 'w-2.5 h-2.5 rounded-full bg-[#C8102E]';
      }

      const topProcEl = document.getElementById('kpi-top-procedure');
      topProcEl.className = isWatiTheme
        ? 'text-xl font-black text-emerald-700 truncate mt-1'
        : 'text-xl font-black text-[#C8102E] truncate mt-1';

      const topProc = procCounts[0];
      if (topProc && topProc.count > 0) {
        const sharePct = totalProcMarks > 0 ? ((topProc.count / totalProcMarks) * 100).toFixed(1) : '0.0';
        topProcEl.textContent = topProc.label;
        document.getElementById('kpi-top-procedure-stats').textContent =
          `${topProc.count.toLocaleString('es-BO')} solicitudes (${sharePct}% de trámites)`;
      } else {
        topProcEl.textContent = 'Sin datos';
        document.getElementById('kpi-top-procedure-stats').textContent = '0 solicitudes';
      }

      const dailyMap = new Map();
      filteredRecords.forEach((r) => {
        dailyMap.set(r.fecha, (dailyMap.get(r.fecha) || 0) + 1);
      });
      const activeDays = dailyMap.size;
      const dailyAvg = activeDays > 0 ? (totalAttentions / activeDays).toFixed(1) : '0';

      let peakDate = '-';
      let peakCount = 0;
      dailyMap.forEach((cnt, dt) => {
        if (cnt > peakCount) {
          peakCount = cnt;
          peakDate = formatDateDisplay(dt);
        }
      });

      document.getElementById('kpi-daily-avg').textContent = dailyAvg;
      document.getElementById('kpi-peak-day').textContent =
        peakCount > 0 ? `Día pico: ${peakDate} (${peakCount} est.)` : 'Día pico: -';

      document.getElementById('report-procedures-table').innerHTML = procCounts.map((item, idx) => {
        const pct = totalProcMarks > 0 ? ((item.count / totalProcMarks) * 100).toFixed(1) : '0.0';
        const rankBadgeClass = idx < 3
          ? (isWatiTheme ? 'bg-emerald-600 text-white' : 'bg-[#C8102E] text-white')
          : 'bg-slate-100 text-slate-600';
        const pctTextClass = isWatiTheme ? 'text-emerald-700' : 'text-[#C8102E]';
        return `
          <tr class="hover:bg-slate-50">
            <td class="py-2 px-2.5 font-bold text-slate-800 flex items-center gap-2">
              <span class="w-4 h-4 rounded text-[10px] font-black flex items-center justify-center ${rankBadgeClass}">${idx + 1}</span>
              <span>${item.label}</span>
            </td>
            <td class="py-2 px-2 text-right font-extrabold text-slate-900">${item.count.toLocaleString('es-BO')}</td>
            <td class="py-2 px-2.5 text-right font-bold ${pctTextClass}">${pct}%</td>
          </tr>
        `;
      }).join('');

      const periodLabel = dateRange.hasRange
        ? `Del ${dateRange.from ? formatDateDisplay(dateRange.from) : 'inicio'} al ${dateRange.to ? formatDateDisplay(dateRange.to) : 'presente'}`
        : formatMonthName(selectedMonth);
      const channelSuffix = selectedChannel === 'wati'
        ? ' — Solo WATI'
        : selectedChannel === 'plataforma'
          ? ' — Solo Plataforma'
          : '';
      const channelMetaLabel = selectedChannel === 'wati'
        ? 'Solo WATI'
        : selectedChannel === 'plataforma'
          ? 'Solo Plataforma'
          : 'Todos los canales';

      document.getElementById('report-title').textContent =
        (dateRange.hasRange ? 'Reporte de Atención SAE' : 'Reporte Mensual de Atención SAE') + channelSuffix;
      document.getElementById('print-meta-period').textContent = `Periodo: ${periodLabel}`;
      document.getElementById('print-meta-advisor').textContent =
        `Asesor: ${selectedAdvisor === 'ALL' ? 'Consolidado General SAE' : selectedAdvisor}`;
      const printChannelEl = document.getElementById('print-meta-channel');
      if (printChannelEl) printChannelEl.textContent = `Canal: ${channelMetaLabel}`;
      document.getElementById('print-meta-date').textContent = `Generado: ${formatDateDisplay(getTodayISO())}`;

     renderProceduresChart(procCounts);
      renderDailyTrendChart(selectedMonth, dailyMap, dateRange.hasRange);
      renderAdvisorsChart(periodAllRecords);
      renderHourlyChart(filteredRecords);
      renderCongelamientosReport(filteredRecords);
      
    }

    function renderCongelamientosReport(recordsList) {
      const congRecords = recordsList.filter((r) => r.tramites?.congelamiento);
      const totalCong = congRecords.length;
      const totalAll = recordsList.length;

      let cartasSi = 0;
      const buckets = {
        GRATIS: { label: 'Retiro Gratis', count: 0, cartas: 0, sinCarta: 0 },
        '300': { label: 'Arancel 300 Bs', count: 0, cartas: 0, sinCarta: 0 },
        '500': { label: 'Arancel 500 Bs', count: 0, cartas: 0, sinCarta: 0 },
        SIN_DETALLE: { label: 'Sin especificar (Histórico)', count: 0, cartas: 0, sinCarta: 0 }
      };

      congRecords.forEach((r) => {
        const det = r.congelamientoDetalle;
        const hasCarta = Boolean(det?.cartaRecepcionada);
        if (hasCarta) cartasSi++;

        const key = ['GRATIS', '300', '500'].includes(det?.tipoArancel) ? det.tipoArancel : 'SIN_DETALLE';
        buckets[key].count++;
        if (hasCarta) buckets[key].cartas++;
        else buckets[key].sinCarta++;
      });

      const shareAllPct = totalAll > 0 ? ((totalCong / totalAll) * 100).toFixed(1) : '0.0';
      const cartasPct = totalCong > 0 ? ((cartasSi / totalCong) * 100).toFixed(1) : '0.0';
      const gratisPct = totalCong > 0 ? ((buckets.GRATIS.count / totalCong) * 100).toFixed(1) : '0.0';
      const pagadosCount = buckets['300'].count + buckets['500'].count;

      const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      setTxt('cong-kpi-total', totalCong.toLocaleString('es-BO'));
      setTxt('cong-kpi-share', `${shareAllPct}% del total de atenciones`);
      setTxt('cong-kpi-cartas', `${cartasSi} / ${totalCong}`);
      setTxt('cong-kpi-cartas-pct', `${cartasPct}% con carta entregada`);
      setTxt('cong-kpi-gratis', buckets.GRATIS.count.toLocaleString('es-BO'));
      setTxt('cong-kpi-gratis-pct', `${gratisPct}% de retiros/congelamientos`);
      setTxt('cong-kpi-pagados', pagadosCount.toLocaleString('es-BO'));
      setTxt('cong-kpi-pagados-desglose', `${buckets['300'].count} de 300 Bs · ${buckets['500'].count} de 500 Bs`);

      const tbody = document.getElementById('cong-report-table-body');
      if (!tbody) return;

      if (totalCong === 0) {
        tbody.innerHTML = `
          <tr>
           <td colspan="5" class="py-6 text-center text-slate-400">No se registraron retiros/congelamientos en el periodo seleccionado.</td>
          </tr>
        `;
        return;
      }

      const order = ['GRATIS', '300', '500', 'SIN_DETALLE'].filter((k) => k !== 'SIN_DETALLE' || buckets[k].count > 0);
      tbody.innerHTML = order.map((k) => {
        const b = buckets[k];
        const pct = totalCong > 0 ? ((b.count / totalCong) * 100).toFixed(1) : '0.0';
        return `
          <tr class="hover:bg-slate-50">
            <td class="py-2.5 px-3 font-bold text-slate-800">${b.label}</td>
            <td class="py-2.5 px-3 text-right font-extrabold text-slate-900">${b.count}</td>
            <td class="py-2.5 px-3 text-right font-semibold text-slate-600">${pct}%</td>
            <td class="py-2.5 px-3 text-right font-bold text-emerald-700">${b.cartas}</td>
            <td class="py-2.5 px-3 text-right font-semibold text-amber-700">${b.sinCarta}</td>
          </tr>
        `;
      }).join('');
    }

    window.exportCongelamientosExcel = function () {
      const congRows = getFilteredReportRecords().filter((r) => r.tramites?.congelamiento);
      if (congRows.length === 0) {
      showToast('No hay retiros/congelamientos para exportar en el filtro actual.', 'error');
      return;
    }

      const thStyle = 'background-color:#C8102E;color:#FFFFFF;font-family:Calibri,sans-serif;font-size:11pt;font-weight:bold;text-align:center;border:1px solid #9E0B22;padding:5px 8px;';
      const tdStyle = 'font-family:Calibri,sans-serif;font-size:11pt;border:1px solid #D9D9D9;padding:4px 8px;';

      const bodyRows = congRows.map((r) => {
        const det = r.congelamientoDetalle;
        const cartaTxt = det?.cartaRecepcionada ? 'SÍ' : 'NO';
        const modalTxt = det?.tipoArancel === 'GRATIS'
          ? 'RETIRO GRATIS'
          : det?.tipoArancel === '300'
            ? '300 BS'
            : det?.tipoArancel === '500'
              ? '500 BS'
              : 'SIN ESPECIFICAR';

        return `
          <tr>
            <td style="${tdStyle}text-align:center;">${escapeHtml(formatDateDisplay(r.fecha))}</td>
            <td style="${tdStyle}text-align:center;font-weight:bold;">${escapeHtml(r.registro)}</td>
            <td style="${tdStyle}text-align:center;">${r.canalAtencion === 'wati' ? 'WATI' : 'PLATAFORMA'}</td>
            <td style="${tdStyle}text-align:center;font-weight:bold;color:${det?.cartaRecepcionada ? '#047857' : '#B45309'};">${cartaTxt}</td>
            <td style="${tdStyle}text-align:center;font-weight:bold;">${modalTxt}</td>
            <td style="${tdStyle}">${escapeHtml(r.observaciones || '')}</td>
            <td style="${tdStyle}text-align:center;">${escapeHtml(r.asesor || '')}</td>
          </tr>
        `;
      }).join('');

      const html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
        <head><meta charset="UTF-8"></head>
        <body>
          <table style="border-collapse:collapse;">
            <tr>
             <td colspan="7" style="font-family:Calibri,sans-serif;font-size:12pt;font-weight:bold;color:#C8102E;padding:6px 2px;">UTEPSA SAE — CONTROL DE RETIRO / CONGELAMIENTO Y CARTAS RECEPCIONADAS</td>
            </tr>
            <tr>
              <th style="${thStyle}">FECHA</th>
              <th style="${thStyle}">REGISTRO</th>
              <th style="${thStyle}">CANAL</th>
              <th style="${thStyle}">CARTA RECEPCIONADA</th>
              <th style="${thStyle}">MODALIDAD</th>
              <th style="${thStyle}">OBSERVACIONES</th>
              <th style="${thStyle}">ASESOR</th>
            </tr>
            ${bodyRows}
          </table>
        </body>
        </html>
      `;

      const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      triggerDownload(blob, `Reporte_Retiro_Congelamiento_UTEPSA_SAE_${getTodayISO()}.xls`);
    showToast(`Reporte de Retiro / Congelamiento exportado (${congRows.length} registros).`, 'success');
    };

 window.handleRenderMonthlyReport = function () {
      renderMonthlyReport();

      const selectedMonth = document.getElementById('report-month-select')?.value || getTodayISO().slice(0, 7);
      const dateRange = getDateRangeFilter('report');
      if (!dateRange.valid) return;

      const monthsNeeded = dateRange.hasRange
        ? getMonthsBetweenDates(dateRange.from, dateRange.to)
        : [selectedMonth];

      const missing = monthsNeeded.filter((ym) => ym && !state.loadedMonths.has(ym));
      if (missing.length === 0) return;

      const button = document.querySelector('[onclick="handleRenderMonthlyReport()"]');
      if (button) button.disabled = true;
      ensureMonthsLoaded(missing).then((loadedNew) => {
        if (loadedNew) {
          updateMonthLoadBanners();
          refreshAllViews();
          showToast('Datos del reporte cargados correctamente.', 'success');
        }
      }).finally(() => {
        if (button) button.disabled = false;
      });
    };
    window.clearReportFilters = function () {
      document.getElementById('report-month-select').value = getTodayISO().slice(0, 7);
      document.getElementById('report-date-from').value = '';
      document.getElementById('report-date-to').value = '';
      document.getElementById('report-advisor-select').value =
        isAdvisorRole() ? state.currentUser.name : 'ALL';
      state.reportChannelFilter = 'ALL';
      renderMonthlyReport();
    };

    function updateReportAdvisorsHeading() {
      const title = document.getElementById('report-advisors-title');
      const description = document.getElementById('report-advisors-description');
      if (!title || !description) return;
      const isAdvisor = isAdvisorRole();
      title.textContent = isAdvisor
        ? 'Atención global del asesor'
        : 'Comparativa de atenciones por asesor';
      description.textContent = isAdvisor
        ? 'Total de atenciones registradas por usted en el periodo seleccionado'
        : 'Distribución de carga operativa entre asesores SAE';
    }

   function renderProceduresChart(procCounts) {
      const ctx = document.getElementById('chart-procedures').getContext('2d');
      if (state.charts.procedures) state.charts.procedures.destroy();
      const isWati = state.reportChannelFilter === 'wati';

      state.charts.procedures = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: procCounts.map((p) => p.label),
          datasets: [{
            label: 'Solicitudes (X)',
            data: procCounts.map((p) => p.count),
            backgroundColor: procCounts.map((_, i) =>
              isWati
                ? (i === 0 ? '#059669' : i < 3 ? '#10B981' : '#63666A')
                : (i === 0 ? '#C8102E' : i < 3 ? '#E11D48' : '#63666A')
            ),
            borderRadius: 6,
            barPercentage: 0.72
          }]
        },
        options: {
          animation: isPrintingExecutiveReport ? false : undefined,
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1E293B',
              padding: 10,
              cornerRadius: 10
            }
          },
          scales: {
            x: {
              grid: { color: '#F1F5F9' },
              ticks: { font: { size: 11, weight: '600' }, color: '#64748B' }
            },
            y: {
              grid: { display: false },
              ticks: { font: { size: 11, weight: '700' }, color: '#1E293B' }
            }
          }
        }
      });
    }

    function renderDailyTrendChart(selectedMonth, dailyMap, hasDateRange) {
      const ctx = document.getElementById('chart-daily-trend').getContext('2d');
      if (state.charts.daily) state.charts.daily.destroy();
      const isWati = state.reportChannelFilter === 'wati';

      const labels = [];
      const values = [];

      if (hasDateRange) {
        Array.from(dailyMap.entries())
          .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
          .forEach(([date, count]) => {
            labels.push(formatDateDisplay(date));
            values.push(count);
          });
      } else {
        const [yStr, mStr] = selectedMonth.split('-');
        const daysInMonth = new Date(parseInt(yStr, 10), parseInt(mStr, 10), 0).getDate();
        for (let d = 1; d <= daysInMonth; d++) {
          const iso = `${selectedMonth}-${String(d).padStart(2, '0')}`;
          labels.push(`${String(d).padStart(2, '0')}/${mStr}`);
          values.push(dailyMap.get(iso) || 0);
        }
      }

      state.charts.daily = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [{
            label: 'Estudiantes Atendidos',
            data: values,
            borderColor: isWati ? '#059669' : '#C8102E',
            backgroundColor: isWati ? 'rgba(16, 185, 129, 0.14)' : 'rgba(200, 16, 46, 0.12)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.32,
            pointRadius: 3,
            pointHoverRadius: 6,
            pointBackgroundColor: isWati ? '#059669' : '#C8102E'
          }]
        },
        options: {
          animation: isPrintingExecutiveReport ? false : undefined,
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1E293B',
              padding: 10,
              cornerRadius: 10
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12, font: { size: 10 }, color: '#64748B' }
            },
            y: {
              beginAtZero: true,
              grid: { color: '#F1F5F9' },
              ticks: { font: { size: 11 }, color: '#64748B' }
            }
          }
        }
      });
    }

    function renderAdvisorsChart(periodRecords) {
      const canvas = document.getElementById('chart-advisors');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (state.charts.advisors) state.charts.advisors.destroy();
      const isWati = state.reportChannelFilter === 'wati';

      const sourceRecords = (!periodRecords || periodRecords.length === 0) ? state.records : periodRecords;

      const advMap = new Map();
      sourceRecords.forEach((r) => {
        let rawName = (r.asesor || 'Sin asignar').trim();
        if (!rawName || rawName === 'undefined') rawName = 'Sin asignar';
        advMap.set(rawName, (advMap.get(rawName) || 0) + 1);
      });

      const sortedAdvisors = Array.from(advMap.entries()).sort((a, b) => b[1] - a[1]);
      const totalPeriod = sourceRecords.length;

      const summaryContainer = document.getElementById('advisors-percentage-summary');
      if (summaryContainer) {
        if (sortedAdvisors.length === 0) {
          summaryContainer.innerHTML = '<span class="text-xs text-slate-400">No hay atenciones en este periodo</span>';
        } else {
          summaryContainer.innerHTML = sortedAdvisors.map(([name, count], idx) => {
            const pct = totalPeriod > 0 ? ((count / totalPeriod) * 100).toFixed(1) : '0.0';
            const badgeStyle = idx === 0
              ? (isWati ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-[#FDF2F4] text-[#C8102E] border-red-200')
              : 'bg-slate-50 text-slate-700 border-slate-200';
            return `
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${badgeStyle}">
                <span>${escapeHtml(name)}:</span>
                <span>${count.toLocaleString('es-BO')} (${pct}%)</span>
              </span>
            `;
          }).join('');
        }
      }

      state.charts.advisors = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: sortedAdvisors.map((a) => a[0]),
          datasets: [{
            label: 'Atenciones del Periodo',
            data: sortedAdvisors.map((a) => a[1]),
            backgroundColor: isWati
              ? ['#059669', '#63666A', '#10B981', '#94A3B8']
              : ['#C8102E', '#63666A', '#94A3B8', '#E11D48'],
            borderRadius: 8,
            barPercentage: 0.55
          }]
        },
        options: {
          animation: isPrintingExecutiveReport ? false : undefined,
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1E293B',
              padding: 10,
              cornerRadius: 10,
              callbacks: {
                label: (context) => {
                  const val = context.parsed.y || 0;
                  const pct = totalPeriod > 0 ? ((val / totalPeriod) * 100).toFixed(1) : '0.0';
                  return ` Atenciones: ${val.toLocaleString('es-BO')} (${pct}%)`;
                }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 11, weight: '700' }, color: '#1E293B' }
            },
            y: {
              beginAtZero: true,
              grid: { color: '#F1F5F9' },
              ticks: { font: { size: 11 }, color: '#64748B' }
            }
          }
        }
      });
    }

    function renderHourlyChart(recordsList) {
      const canvas = document.getElementById('chart-hourly');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (state.charts.hourly) state.charts.hourly.destroy();
      const isWati = state.reportChannelFilter === 'wati';

      const sourceRecords = (!recordsList || recordsList.length === 0) ? state.records : recordsList;

      const hourFormatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/La_Paz',
        hour: '2-digit',
        hourCycle: 'h23'
      });

      const hourCounts = new Map();
      for (let h = 7; h <= 22; h++) {
        hourCounts.set(h, 0);
      }

      sourceRecords.forEach((r) => {
        if (!Number.isFinite(r.createdAt) || r.createdAt <= 0) return;
        const h = parseInt(hourFormatter.format(new Date(r.createdAt)), 10);
        if (!Number.isNaN(h)) {
          hourCounts.set(h, (hourCounts.get(h) || 0) + 1);
        }
      });

      const sortedHours = Array.from(hourCounts.keys()).sort((a, b) => a - b);
      const labels = sortedHours.map((h) => `${String(h).padStart(2, '0')}:00`);
      const values = sortedHours.map((h) => hourCounts.get(h) || 0);

      let peakHourLabel = '-';
      let peakHourVal = 0;
      sortedHours.forEach((h) => {
        const val = hourCounts.get(h) || 0;
        if (val > peakHourVal) {
          peakHourVal = val;
          peakHourLabel = `${String(h).padStart(2, '0')}:00 - ${String(h + 1).padStart(2, '0')}:00`;
        }
      });

      const peakBadge = document.getElementById('kpi-peak-hour-badge');
      if (peakBadge) {
        peakBadge.textContent = peakHourVal > 0
          ? `Hora pico: ${peakHourLabel} (${peakHourVal})`
          : 'Hora pico: -';
      }

      state.charts.hourly = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Atenciones',
            data: values,
            backgroundColor: values.map((v) =>
              v === peakHourVal && v > 0
                ? (isWati ? '#059669' : '#C8102E')
                : (isWati ? 'rgba(16, 185, 129, 0.55)' : 'rgba(200, 16, 46, 0.45)')
            ),
            borderRadius: 6,
            barPercentage: 0.72
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1E293B',
              padding: 10,
              cornerRadius: 10
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 10, weight: '600' }, color: '#64748B' }
            },
            y: {
              beginAtZero: true,
              grid: { color: '#F1F5F9' },
              ticks: { precision: 0, font: { size: 11 }, color: '#64748B' }
            }
          }
        }
      });
    }

let isPrintingExecutiveReport = false;

function setPrintingMode(active) {
  isPrintingExecutiveReport = Boolean(active);
}

window.SAEReports = Object.freeze({
  getFilteredReportRecords,
  renderMonthlyReport,
  updateReportAdvisorsHeading,
  setPrintingMode
});
