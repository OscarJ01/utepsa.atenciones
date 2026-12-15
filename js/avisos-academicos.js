import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
    import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
    import {
      initializeFirestore,
      persistentLocalCache,
      persistentMultipleTabManager,
      collection,
      doc,
      getDoc,
      setDoc,
      deleteDoc,
      onSnapshot,
      query,
      limit,
      serverTimestamp
    } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

    const FIREBASE_CONFIG = {
      apiKey: "AIzaSyCZYmxKIiXXYb-iAm7o-jiPbJ9RX1e3VBg",
      authDomain: "portalsaeutepsa.firebaseapp.com",
      projectId: "portalsaeutepsa",
      storageBucket: "portalsaeutepsa.firebasestorage.app",
      messagingSenderId: "448731681018",
      appId: "1:448731681018:web:42b72099bfa63eddda3943"
    };
    // El proyecto cambió, pero los documentos migrados conservan este namespace.
    const appId = 'utepsa-sae-atencion';
    const INITIAL_ADMIN_EMAIL = 'oscarjunior0327@gmail.com';

    const LEGACY_TEXT_REPLACEMENTS = [
      ['\u00C3\u00A1', 'á'], ['\u00C3\u00A9', 'é'], ['\u00C3\u00AD', 'í'],
      ['\u00C3\u00B3', 'ó'], ['\u00C3\u00BA', 'ú'], ['\u00C3\u00B1', 'ñ'],
      ['\u00C3\u0081', 'Á'], ['\u00C3\u2030', 'É'], ['\u00C3\u008D', 'Í'],
      ['\u00C3\u201C', 'Ó'], ['\u00C3\u0161', 'Ú'], ['\u00C3\u2018', 'Ñ'],
      ['\u00C2\u00BF', '¿'], ['\u00C2\u00A1', '¡'], ['\u00C2\u00B7', '·'],
      ['\u00E2\u20AC\u201C', '–'], ['\u00E2\u20AC\u201D', '—'],
      ['\u00E2\u20AC\u2122', '’'], ['\u00E2\u20AC\u00A6', '…'],
      ['\u00E2\u0153\u201C', '✓'], ['\u00E2\u0153\u2022', '✕'],
      ['\u00E2\u2020\u00BB', '↻'], ['\u00E2\u2021\u201E', '⇄']
    ];

    function normalizeLegacyText(value) {
      return LEGACY_TEXT_REPLACEMENTS.reduce(
        (text, [legacy, corrected]) => text.split(legacy).join(corrected),
        value
      );
    }

    function normalizeLegacyData(value) {
      if (typeof value === 'string') return normalizeLegacyText(value);
      if (Array.isArray(value)) return value.map(normalizeLegacyData);
      if (value && Object.getPrototypeOf(value) === Object.prototype) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeLegacyData(item)]));
      }
      return value;
    }

    const CAREER_HEADS = Object.freeze({
      'Administración General': 'Viviana Gricel Sandoval Rios',
      'Ingeniería Comercial': 'Guzman Castro, Jean Paul',
      'Comercio Internacional': 'Montenegro Muñoz, Maria Renee',
      'Ingeniería en Marketing y Publicidad': 'Pedro Cesar Saavedra Romero',
      'Contaduría Pública': 'Mendez Carreño, Aracely',
      'Ingeniería Financiera': 'Mendez Carreño, Aracely',
      'Comunicación Estratégica y Digital': 'Peña Gutierrez, Juan Carlos',
      'Ingeniería Industrial y Comercial': 'Juan Ernesto Ribera Torrez',
      'Ingeniería Electrónica y Sistemas': 'Cabezas Gutierrez, Gabriel Alejandro',
      'Ingeniería Mecánica Automotriz y Agroindustrial': 'Aguilera Cernades, Jonny',
      'Ingeniería de Sistemas': 'Mendez Hurtado, Walter Javier',
      'Ingeniería en Redes y Telecomunicaciones': 'Mendez Hurtado, Walter Javier',
      'Ingeniería Eléctrica': 'Linares Rodriguez, Onel Caridad',
      'Derecho': 'Defilippis Chavez, Erika Paulina',
      'Psicología': 'Martinez Guillen, Elizabeth Monica'
    });

    const COURSE_TURN_SCHEDULES = Object.freeze({
      'Turno Mañana': ['07:15 - 10:00', '10:15 - 13:00'],
      'Turno Tarde': ['13:15 - 16:00', '16:15 - 19:00'],
      'Turno Noche': ['19:00 - 21:45'],
      'Turno Semi': [
        'Lunes y miércoles: 19:30 - 21:30',
        'Martes y jueves: 19:30 - 21:30',
        'Sábados: 15:00 - 19:00'
      ]
    });

    const actionStyles = {
      Apertura: { badge: 'badge-open', icon: '↗', iconClass: 'icon-open' },
      Cierre: { badge: 'badge-close', icon: '×', iconClass: 'icon-close' },
      'Unificación': { badge: 'badge-merge', icon: '⇄', iconClass: 'icon-merge' },
      'Reactivación': { badge: 'badge-reactivate', icon: '↻', iconClass: 'icon-reactivate' }
    };

    let notices = [];
    let currentUserProfile = { uid: '', name: 'Invitado', role: 'Asesor', email: '' };
    let editingNoticeId = null;
    let courseRowSequence = 0;
    let initialSnapshotDone = false;
    let db = null;
    let auth = null;

    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);

    function normalizeAffectedStudentCode(value) {
      const cleaned = String(value)
        .toUpperCase()
        .replace(/[^0-9A]/g, '')
        .replace(/^0+/, '');

      let code = '';
      for (const character of cleaned) {
        if (/\d/.test(character) && code.length < 6 && !code.endsWith('A')) {
          code += character;
        } else if (character === 'A' && code.length === 5) {
          code += character;
        }
      }
      return code;
    }

    const formatDate = (iso) => {
      if (!iso) return 'Sin fecha';
      return new Intl.DateTimeFormat('es-BO', { day: '2-digit', month: 'short', year: 'numeric' })
        .format(new Date(`${iso}T12:00:00`));
    };

    const localDateISO = () => {
      const date = new Date();
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };

    let toastTimer;
    let pendingToastMessage = '';
    function showToast(message) {
      const toast = document.getElementById('toast');
      if (toast.classList.contains('toast-notice') && toast.classList.contains('show')) {
        pendingToastMessage = message;
        return;
      }
      toast.classList.remove('toast-notice');
      toast.textContent = message;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
    }

    function confirmNoticeDeletion(notice) {
      const dialog = document.getElementById('delete-notice-dialog');
      if (!dialog) return Promise.resolve(false);

      document.getElementById('delete-notice-action').textContent = normalizeLegacyText(notice?.action || 'Aviso');
      document.getElementById('delete-notice-title').textContent = normalizeLegacyText(notice?.title || 'Anuncio académico');
      document.getElementById('delete-notice-date').textContent = notice?.date || 'Sin fecha';

      return new Promise((resolve) => {
        const cancelButton = document.getElementById('delete-notice-cancel');
        const confirmButton = document.getElementById('delete-notice-confirm');
        const finish = (confirmed) => {
          dialog.close();
          resolve(confirmed);
        };
        cancelButton.onclick = () => finish(false);
        confirmButton.onclick = () => finish(true);
        dialog.oncancel = (event) => {
          event.preventDefault();
          finish(false);
        };
        dialog.showModal();
      });
    }
    function showNoticeToast(notice, label) {
      const toast = document.getElementById('toast');
      const courses = (notice.courses || []).map((course) => {
        const facts = [
          ['C\u00f3digo', course.code],
          ['Sigla / grupo', [course.sigla, course.group].filter(Boolean).join(' / ')],
          ['Turno', course.turn],
          ['Materia', course.subject],
          ['Horario', course.schedule],
          ['Aula', course.room],
          ['Inscritos', course.enrolled],
          ['Acci\u00f3n', course.action || notice.action]
        ].filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '');
        const factsMarkup = facts.map(([key, value]) =>
          `<span><strong>${escapeHtml(key)}:</strong> ${escapeHtml(value)}</span>`
        ).join('');
        return `
          <div class="toast-notice-course">
            <strong class="toast-notice-course-name">${escapeHtml(course.subject || course.sigla || 'Grupo acad\u00e9mico')}</strong>
            <div class="toast-notice-course-facts">${factsMarkup}</div>
            ${course.observations ? `<p class="toast-notice-observation"><strong>Observaci\u00f3n:</strong> ${escapeHtml(course.observations)}</p>` : ''}
          </div>`;
      }).join('');
      const affectedStudentCount = (notice.affectedStudents || []).length;
      toast.innerHTML = `
        <div class="toast-notice-head">
          <span class="toast-notice-label">${escapeHtml(label)} - ${escapeHtml(notice.action)}</span>
          <button class="toast-notice-close" type="button" data-toast-close aria-label="Cerrar notificaci\u00f3n">&times;</button>
        </div>
        <div class="toast-notice-body">
          <h2 class="toast-notice-title">${escapeHtml(notice.title)}</h2>
          <p class="toast-notice-summary"><strong>${escapeHtml(notice.area || '\u00c1rea no especificada')}</strong> | Responsable: ${escapeHtml(notice.owner || 'No indicado')}<br>Periodo: ${escapeHtml(notice.period)} | M\u00f3dulo: ${escapeHtml(notice.module)}<br>Vigencia: ${formatDate(notice.effective || notice.date)}</p>
          <div class="toast-notice-courses">${courses || '<p class="toast-notice-summary">No se detallaron materias o grupos.</p>'}</div>
          <div class="toast-notice-footer">${escapeHtml(notice.audience || 'Asesores y Asesores Especiales')}${affectedStudentCount ? ` | ${affectedStudentCount} estudiante(s) con seguimiento` : ''}</div>
        </div>`;
      toast.classList.add('toast-notice', 'show');
      clearTimeout(toastTimer);
      toast.querySelector('[data-toast-close]').addEventListener('click', () => {
        clearTimeout(toastTimer);
        toast.classList.remove('show', 'toast-notice');
        toast.textContent = '';
        const pendingMessage = pendingToastMessage;
        pendingToastMessage = '';
        if (pendingMessage) showToast(pendingMessage);
      });
    }

    function isAdmin() {
      return currentUserProfile.role === 'Administrador';
    }
    function updateHeaderFirebaseStatus(isConnected, isConnecting = false, permissionDenied = false) {
      const dot = document.getElementById('header-firebase-dot');
      const label = document.getElementById('header-firebase-label');
      dot.classList.toggle('is-live', isConnected);
      dot.classList.toggle('is-offline', !isConnected && !isConnecting);
      label.textContent = isConnected ? 'Firebase Live' : permissionDenied ? 'Permiso denegado' : isConnecting ? 'Firebase conectando' : 'Sin conexión';
    }

    function setNoticesConnectionState(status) {
      const note = document.querySelector('.demo-note');
      const states = {
        connecting: {
          icon: '…', title: 'Conectando con Firestore.', detail: 'Cargando avisos académicos.' ,
          background: '#fffbeb', border: '#fde68a', color: '#854d0e'
        },
        connected: {
          icon: '✓', title: 'Avisos académicos sincronizados con el SAE.', detail: 'Los cambios se guardan en Firestore y se notifican en tiempo real a los asesores.',
          background: '#f0fdf4', border: '#bbf7d0', color: '#166534'
        },
        denied: {
          icon: '!', title: 'Firestore rechazó el acceso a los avisos.', detail: 'Publique reglas que permitan leer la colección avisos_academicos a los usuarios autenticados autorizados.',
          background: '#fff1f2', border: '#fecdd3', color: '#9f1239'
        },
        offline: {
          icon: '!', title: 'No hay conexión con Firestore.', detail: 'Revise la conexión e inténtelo de nuevo.',
          background: '#fff1f2', border: '#fecdd3', color: '#9f1239'
        }
      }[status];
      updateHeaderFirebaseStatus(status === 'connected', status === 'connecting', status === 'denied');
      note.style.background = states.background;
      note.style.borderColor = states.border;
      note.style.color = states.color;
      note.innerHTML = '<span aria-hidden="true">' + states.icon + '</span><div><strong>' + states.title + '</strong> ' + states.detail + '</div>';
    }

    function actionBadge(action) {
      const style = actionStyles[action] || actionStyles.Apertura;
      return `<span class="badge ${style.badge}">${escapeHtml(action)}</span>`;
    }

    function formatCourseLabel(course) {
      return [course.sigla, course.group, course.turn, course.subject, course.code ? `Código ${course.code}` : '']
        .filter(Boolean)
        .join(' · ');
    }

    function getAffectedCourseLabel(notice, student) {
      const course = (notice.courses || []).find((item) => item.id === student.affectedCourseId);
      return course ? formatCourseLabel(course) : (student.subject || 'Grupo no especificado');
    }

    function renderFeed() {
      const qText = document.getElementById('search-notices').value.trim().toLowerCase();
      const action = document.getElementById('filter-action').value;
      const filtered = notices.filter((notice) => {
        const courses = (notice.courses || []).map((course) => `${course.code} ${course.sigla} ${course.subject} ${course.group} ${course.turn}`).join(' ');
        const students = (notice.affectedStudents || [])
          .map((student) => `${student.registration} ${student.fullName} ${student.phone} ${student.contactStatus} ${student.destination}`)
          .join(' ');
        const searchable = `${notice.title} ${notice.area} ${notice.owner} ${courses} ${students}`.toLowerCase();
        return (!action || notice.action === action) && (!qText || searchable.includes(qText));
      }).sort((a, b) => (b.updatedAtMillis || b.createdAtMillis || 0) - (a.updatedAtMillis || a.createdAtMillis || 0));

      document.getElementById('notice-feed').innerHTML = filtered.map((notice) => {
        const style = actionStyles[notice.action] || actionStyles.Apertura;
        const courses = notice.courses || [];
        const affectedStudentCount = (notice.affectedStudents || []).length;
        const courseTags = courses.slice(0, 3).map((course) =>
          `<span class="course-chip">${escapeHtml(course.sigla)} \u00b7 ${escapeHtml(course.group || 'Sin grupo')}</span>`
        ).join('');

        return `
          <article class="notice">
            <div class="notice-icon ${style.iconClass}" aria-hidden="true">${style.icon}</div>
            <div class="notice-main">
              <div class="notice-meta">${actionBadge(notice.action)}<span class="badge badge-neutral">${escapeHtml(notice.period)}</span><span class="badge badge-neutral">M\u00f3dulo ${escapeHtml(notice.module)}</span></div>
              <h3 class="notice-title">${escapeHtml(notice.title)}</h3>
              <p class="notice-description">${escapeHtml(notice.area)} \u00b7 Responsable: ${escapeHtml(notice.owner)} \u00b7 Vigencia ${formatDate(notice.effective || notice.date)}</p>
              <div class="notice-course-preview">${courseTags}${courses.length > 3 ? `<span class="course-chip">+${courses.length - 3} m\u00e1s</span>` : ''}</div>
              <div class="notice-footer"><span>&#9635; ${formatDate(notice.date)}</span><span>&#9673; ${courses.length} grupo(s)</span>${affectedStudentCount ? `<span>&#9678; ${affectedStudentCount} estudiante(s)</span>` : ''}<span>&#9678; Todos los asesores</span></div>
            </div>
            <div class="notice-action" style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="button button-light" type="button" data-detail="${escapeHtml(notice.id)}">Ver detalles &rarr;</button>
              ${isAdmin() ? `<button class="button button-light" type="button" data-edit="${escapeHtml(notice.id)}">Editar</button>` : ''}
              ${isAdmin() ? `<button class="button button-light" style="color:#b42336" type="button" data-delete="${escapeHtml(notice.id)}">Eliminar</button>` : ''}
            </div>
          </article>`;
      }).join('');

      document.getElementById('empty-feed').style.display = filtered.length ? 'none' : 'block';
      document.getElementById('stat-notices').textContent = notices.length;
      document.getElementById('stat-open').textContent = notices.filter((notice) => notice.action === 'Apertura').length;
      document.getElementById('stat-close').textContent = notices.filter((notice) => notice.action === 'Cierre').length;
      document.getElementById('stat-courses').textContent = notices.reduce((count, notice) => count + (notice.courses || []).length, 0);
      applyRolePermissionsUI();
    }

    function getFilteredNotices() {
      const action = document.getElementById('report-action').value;
      const from = document.getElementById('report-from').value;
      const to = document.getElementById('report-to').value;
      return notices.filter((notice) =>
        (!action || notice.action === action)
        && (!from || notice.date >= from)
        && (!to || notice.date <= to)
      ).sort((a, b) => b.date.localeCompare(a.date));
    }

    function renderReport() {
      const filtered = getFilteredNotices();
      const categories = ['Apertura', 'Cierre', 'Unificación', 'Reactivación'];
      document.getElementById('report-cards').innerHTML = categories.map((category) => {
        const count = filtered.filter((notice) => notice.action === category)
          .reduce((sum, notice) => sum + (notice.courses || []).length, 0);
        return `<div class="report-card">${actionBadge(category)}<strong>${count}</strong><span>grupos con ${escapeHtml(category.toLowerCase())}</span></div>`;
      }).join('');

      document.getElementById('report-table').innerHTML = filtered.map((notice) => `
        <tr>
          <td>${formatDate(notice.date)}</td>
          <td>${actionBadge(notice.action)}</td>
          <td><strong>${escapeHtml(notice.title)}</strong></td>
          <td>${escapeHtml(notice.period)} · Módulo ${escapeHtml(notice.module)}</td>
          <td>${escapeHtml(notice.area)}</td>
          <td>${(notice.courses || []).length}</td>
        </tr>`).join('');
      document.getElementById('empty-report').style.display = filtered.length ? 'none' : 'block';

      const affectedStudents = filtered.reduce((items, notice) => {
        if (['Cierre', 'Unificación'].includes(notice.action)) {
          (notice.affectedStudents || []).forEach((student) => items.push({ student, notice }));
        }
        return items;
      }, []);

      document.getElementById('affected-student-count').textContent =
        `${affectedStudents.length} estudiante${affectedStudents.length === 1 ? '' : 's'}`;
      document.getElementById('export-students-report').disabled = affectedStudents.length === 0;
      document.getElementById('affected-students-table').innerHTML = affectedStudents.map(({ notice, student }) => `
        <tr>
          <td>${formatDate(notice.date)}</td>
          <td>${actionBadge(notice.action)}</td>
          <td>${escapeHtml(getAffectedCourseLabel(notice, student))}</td>
          <td><strong>${escapeHtml(student.registration)}</strong></td>
          <td>${escapeHtml(student.fullName)}</td>
          <td>${escapeHtml(student.phone || 'Sin número')}</td>
          <td>${escapeHtml(student.contactStatus)}</td>
          <td>${escapeHtml(student.destination || 'No aplica')}</td>
          <td>${escapeHtml(notice.title)}</td>
        </tr>`).join('');
      document.getElementById('empty-affected-students').style.display =
        affectedStudents.length ? 'none' : 'block';
    }

    function setView(view) {
      const showReport = view === 'report';
      document.getElementById('feed-view').classList.toggle('hidden', showReport);
      document.getElementById('report-view').classList.toggle('hidden', !showReport);
      document.querySelectorAll('.section-tab').forEach((tab) => {
        tab.classList.toggle('active', tab.dataset.view === view);
      });
      if (showReport) renderReport();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function openDetails(id) {
      const notice = notices.find((item) => item.id === id);
      if (!notice) return;
      const courses = (notice.courses || []).map((course) => `
        <tr>
          <td>${escapeHtml(course.code)}</td>
          <td><strong>${escapeHtml(course.sigla)}</strong><br>${escapeHtml(course.group || '—')}</td>
          <td>${escapeHtml(course.subject)}</td>
          <td>${escapeHtml(course.turn || '—')}</td>
          <td>${escapeHtml(course.schedule).replace(/\r?\n/g, '<br>')}<br>Aula: ${escapeHtml(course.room || 'No indicada')}</td>
          <td>${escapeHtml(course.enrolled || '0')}</td>
          <td>${escapeHtml(course.action || notice.action)}${course.observations ? `<br><span style="color:#64748b">${escapeHtml(course.observations)}</span>` : ''}</td>
        </tr>`).join('');
      const affectedStudents = notice.affectedStudents || [];
      const studentRows = affectedStudents.map((student) => `
        <tr>
          <td>${escapeHtml(getAffectedCourseLabel(notice, student))}</td>
          <td><strong>${escapeHtml(student.registration)}</strong></td>
          <td>${escapeHtml(student.fullName)}</td>
          <td>${escapeHtml(student.phone || 'Sin número')}</td>
          <td>${escapeHtml(student.contactStatus)}</td>
          <td>${escapeHtml(student.destination || 'No aplica')}</td>
        </tr>`).join('');
      const studentsSection = affectedStudents.length ? `
        <h3 class="form-section-title">Estudiantes afectados (${affectedStudents.length})</h3>
        <div class="table-wrap"><table class="student-report-table">
          <thead><tr><th>Grupo afectado</th><th>Registro</th><th>Nombre completo</th><th>Teléfono</th><th>Seguimiento</th><th>Se incorporará a</th></tr></thead>
          <tbody>${studentRows}</tbody>
        </table></div>` : '';

      document.getElementById('detail-title').textContent = notice.title;
      document.getElementById('edit-notice-button').dataset.noticeId = notice.id;
      document.getElementById('detail-body').innerHTML = `
        <div class="detail-meta">
          <div><span>Acción</span><strong>${escapeHtml(notice.action)}</strong></div>
          <div><span>Periodo / módulo</span><strong>${escapeHtml(notice.period)} · ${escapeHtml(notice.module)}</strong></div>
          <div><span>Área</span><strong>${escapeHtml(notice.area)}</strong></div>
          <div><span>Vigencia</span><strong>${formatDate(notice.effective || notice.date)}</strong></div>
          <div><span>Fecha del aviso</span><strong>${formatDate(notice.date)}</strong></div>
          <div><span>Responsable</span><strong>${escapeHtml(notice.owner)}</strong></div>
          <div><span>Destinatarios</span><strong>${escapeHtml(notice.audience || 'Asesores y Asesores Especiales')}</strong></div>
          <div><span>Grupos incluidos</span><strong>${(notice.courses || []).length}</strong></div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Código</th><th>Sigla / grupo</th><th>Materia</th><th>Turno</th><th>Horario / aula</th><th>Inscritos</th><th>Acción / observación</th></tr></thead>
          <tbody>${courses}</tbody>
        </table></div>
        ${studentsSection}`;
      applyRolePermissionsUI();
      document.getElementById('detail-dialog').showModal();
    }

    function updateCourseSchedule(row, scheduleToPreserve = '') {
      const turn = row.querySelector('[data-field="turn"]').value;
      const schedule = row.querySelector('[data-field="schedule"]');
      const times = COURSE_TURN_SCHEDULES[turn] || [];
      const legacySchedule = scheduleToPreserve || (turn === '__legacy__' ? row.dataset.legacySchedule : '');
      schedule.replaceChildren(new Option('Selecciona un horario', ''));
      schedule.disabled = !times.length && turn !== '__legacy__';

      if (turn === '__legacy__') {
        if (legacySchedule) {
          const option = document.createElement('option');
          option.value = legacySchedule;
          option.textContent = `Horario anterior: ${legacySchedule.replace(/\s+/g, ' ')}`;
          schedule.appendChild(option);
          schedule.value = legacySchedule;
          schedule.disabled = false;
        } else {
          schedule.disabled = true;
        }
        return;
      }

      times.forEach((time) => {
        const option = document.createElement('option');
        option.value = time;
        option.textContent = time;
        schedule.appendChild(option);
      });

      if (legacySchedule && !times.includes(legacySchedule)) {
        const option = document.createElement('option');
        option.value = legacySchedule;
        option.textContent = `Horario anterior: ${legacySchedule.replace(/\s+/g, ' ')}`;
        schedule.appendChild(option);
      }
      if (legacySchedule) schedule.value = legacySchedule;
    }

    function courseRow(course = {}) {
      const row = document.createElement('div');
      row.className = 'course-row';
      row.dataset.courseId = course.id || `course-${Date.now()}-${++courseRowSequence}`;
      row.dataset.legacySchedule = course.schedule || '';
      const hasKnownTurn = Boolean(course.turn && COURSE_TURN_SCHEDULES[course.turn]);
      const preserveLegacySchedule = Boolean(course.schedule) && !hasKnownTurn;
      const selectedTurn = hasKnownTurn ? course.turn : (preserveLegacySchedule ? '__legacy__' : '');
      row.innerHTML = `
        <div class="course-row-head"><strong>Detalle de materia / grupo</strong><button type="button" class="remove-row">Quitar</button></div>
        <div class="field-grid">
          <div class="field-wrap"><label>Código de materia (5 dígitos)</label><input class="field" data-field="code" value="${escapeHtml(course.code)}" inputmode="numeric" pattern="[0-9]{5}" minlength="5" maxlength="5" title="Ingresa exactamente 5 dígitos." placeholder="Ej. 03000" required></div>
          <div class="field-wrap"><label>Sigla</label><input class="field" data-field="sigla" value="${escapeHtml(course.sigla)}" placeholder="Ej. PAT-305" required></div>
          <div class="field-wrap"><label>Grupo</label><input class="field" data-field="group" value="${escapeHtml(course.group)}" placeholder="Ej. 10"></div>
          <div class="field-wrap"><label>Inscritos</label><input class="field" data-field="enrolled" type="number" min="0" value="${escapeHtml(course.enrolled ?? '0')}"></div>
          <div class="field-wrap"><label>Turno</label><select class="field" data-field="turn" required>
            <option value="">Selecciona un turno</option>
            <option value="Turno Mañana" ${selectedTurn === 'Turno Mañana' ? 'selected' : ''}>Turno Mañana</option>
            <option value="Turno Tarde" ${selectedTurn === 'Turno Tarde' ? 'selected' : ''}>Turno Tarde</option>
            <option value="Turno Noche" ${selectedTurn === 'Turno Noche' ? 'selected' : ''}>Turno Noche</option>
            <option value="Turno Semi" ${selectedTurn === 'Turno Semi' ? 'selected' : ''}>Turno Semi</option>
            ${preserveLegacySchedule ? '<option value="__legacy__" selected>Horario anterior (mantener)</option>' : ''}
          </select></div>
          <div class="field-wrap" style="grid-column:span 2"><label>Materia</label><input class="field" data-field="subject" value="${escapeHtml(course.subject)}" placeholder="Nombre de la materia" required></div>
          <div class="field-wrap" style="grid-column:span 2"><label>Horario asignado</label><select class="field" data-field="schedule" required disabled><option value="">Selecciona primero el turno</option></select></div>
          <div class="field-wrap"><label>Aula</label><input class="field" data-field="room" value="${escapeHtml(course.room)}" placeholder="Ej. E-205"></div>
          <div class="field-wrap" style="grid-column:span 4"><label>Observaciones / materia relacionada</label><input class="field" data-field="observations" value="${escapeHtml(course.observations)}" placeholder="Paralelo con código, nuevo grupo, detalle del cambio..."></div>
        </div>`;
      if (hasKnownTurn || preserveLegacySchedule) updateCourseSchedule(row, course.schedule || '');
      return row;
    }

    function updateAffectedCourseOptions() {
      const courses = Array.from(document.querySelectorAll('.course-row')).map((row) => {
        const value = (name) => row.querySelector(`[data-field="${name}"]`).value.trim();
        const course = {
          id: row.dataset.courseId,
          code: value('code'),
          sigla: value('sigla'),
          group: value('group'),
          subject: value('subject'),
          turn: value('turn') === '__legacy__' ? '' : value('turn')
        };
        return { ...course, label: formatCourseLabel(course) || 'Materia / grupo pendiente de completar' };
      });

      document.querySelectorAll('[data-student-field="affectedCourseId"]').forEach((select) => {
        const studentRow = select.closest('.student-row');
        const selectedId = select.value || studentRow.dataset.affectedCourseId;
        select.innerHTML = '<option value="">Selecciona la materia o grupo afectado</option>'
          + courses.map((course) => `<option value="${escapeHtml(course.id)}">${escapeHtml(course.label)}</option>`).join('');
        if (courses.some((course) => course.id === selectedId)) select.value = selectedId;
        studentRow.dataset.affectedCourseId = select.value;
      });
    }

    function updateStudentContactFields(row) {
      const status = row.querySelector('[data-student-field="contactStatus"]').value;
      const phone = row.querySelector('[data-student-field="phone"]');
      const hasNoPhone = status === 'No tiene número de teléfono';
      phone.disabled = hasNoPhone;
      phone.required = ['Se llamó para informar', 'No contestó'].includes(status);
      phone.placeholder = hasNoPhone ? 'No tiene número registrado' : 'Número de teléfono';
      if (hasNoPhone) phone.value = '';
    }

    function updateStudentDestinationRequirement() {
      const isUnification = document.getElementById('notice-action').value === 'Unificación';
      document.querySelectorAll('[data-student-field="destination"]').forEach((input) => {
        input.required = isUnification;
        input.placeholder = isUnification
          ? 'Materia o grupo donde se incorporará'
          : 'Materia o grupo de destino (si aplica)';
        input.closest('.field-wrap').querySelector('[data-student-label="destination"]').textContent =
          isUnification ? 'Materia o grupo de incorporación (requerido)' : 'Materia o grupo de incorporación (si aplica)';
      });
    }

    function affectedStudentRow(student = {}) {
      const row = document.createElement('div');
      row.className = 'student-row';
      row.innerHTML = `
        <div class="course-row-head">
          <strong>Estudiante y seguimiento</strong>
          <button type="button" class="remove-row remove-student-row">Quitar</button>
        </div>
        <div class="field-grid">
          <div class="field-wrap"><label>Materia o grupo afectado</label><select class="field" data-student-field="affectedCourseId" aria-label="Materia o grupo afectado" required><option value="">Selecciona la materia o grupo afectado</option></select></div>
          <div class="field-wrap"><label>Registro del estudiante</label><input class="field" data-student-field="registration" aria-label="Registro del estudiante" value="${escapeHtml(student.registration)}" inputmode="text" maxlength="12" pattern="(?:[0-9]{4,6}|[0-9]{5}A)" title="Ingresa el registro como en Atenciones: 4–6 dígitos o 5 dígitos seguidos de A." placeholder="Ej. 12345A" required /></div>
          <div class="field-wrap"><label>Nombre completo</label><input class="field" data-student-field="fullName" aria-label="Nombre completo del estudiante" value="${escapeHtml(student.fullName)}" placeholder="Nombre y apellidos" required /></div>
          <div class="field-wrap"><label>Número de teléfono</label><input class="field" data-student-field="phone" aria-label="Número de teléfono del estudiante" type="tel" value="${escapeHtml(student.phone)}" placeholder="Número de teléfono" /></div>
          <div class="field-wrap"><label>Seguimiento de contacto</label><select class="field" data-student-field="contactStatus" aria-label="Seguimiento de contacto" required>
            <option value="">Selecciona el resultado</option>
            <option value="Se llamó para informar" ${student.contactStatus === 'Se llamó para informar' ? 'selected' : ''}>Se llamó para informar</option>
            <option value="No contestó" ${student.contactStatus === 'No contestó' ? 'selected' : ''}>No contestó</option>
            <option value="No tiene número de teléfono" ${student.contactStatus === 'No tiene número de teléfono' ? 'selected' : ''}>No tiene número de teléfono</option>
          </select></div>
          <div class="field-wrap"><label data-student-label="destination">Materia o grupo de incorporación</label><input class="field" data-student-field="destination" aria-label="Materia o grupo donde se incorporará" value="${escapeHtml(student.destination)}" placeholder="Materia o grupo de destino (si aplica)" /></div>
        </div>`;
      row.dataset.affectedCourseId = student.affectedCourseId || '';
      updateStudentContactFields(row);
      return row;
    }

    function updateAffectedStudentsVisibility() {
      const isApplicable = ['Cierre', 'Unificación'].includes(
        document.getElementById('notice-action').value
      );
      const section = document.getElementById('affected-students-section');
      section.classList.toggle('hidden', !isApplicable);
      if (!isApplicable) {
        document.getElementById('affected-student-rows').replaceChildren();
      }
      updateAffectedCourseOptions();
      updateStudentDestinationRequirement();
    }

    function getAcademicPeriod(isoDate = localDateISO()) {
      const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(isoDate || '') ? isoDate : localDateISO();
      const [year, month] = dateValue.split('-').map(Number);
      return `${month <= 6 ? 'I' : 'II'}-${year}`;
    }

    function updateNoticePeriod() {
      document.getElementById('notice-period').value = getAcademicPeriod(document.getElementById('notice-date').value);
    }

    function applyCareerHead(preserveManualValue = false) {
      const area = document.getElementById('notice-area').value;
      const owner = document.getElementById('notice-owner');
      const assignedHead = CAREER_HEADS[area];
      owner.readOnly = Boolean(assignedHead);
      if (assignedHead) owner.value = assignedHead;
      else if (!preserveManualValue) owner.value = '';
      owner.placeholder = assignedHead ? 'Jefe asignado automáticamente' : 'Ingrese el responsable';
    }

    function resetComposeForm() {
      const areaField = document.getElementById('notice-area');
      areaField.querySelectorAll('[data-legacy-area="true"]').forEach((option) => option.remove());
      document.getElementById('compose-form').reset();
      editingNoticeId = null;
      document.getElementById('compose-title').textContent = 'Crear aviso académico';
      document.getElementById('compose-submit').textContent = 'Publicar y notificar';
      document.getElementById('notice-module').value = '';
      document.getElementById('notice-area').value = '';
      document.getElementById('notice-owner').value = '';
      applyCareerHead();
      document.getElementById('notice-date').value = localDateISO();
      updateNoticePeriod();
      document.getElementById('notice-effective').value = localDateISO();
      document.getElementById('course-rows').replaceChildren(courseRow());
      document.getElementById('affected-student-rows').replaceChildren();
      updateAffectedStudentsVisibility();
    }

    function openComposeDialog(notice = null) {
      if (!isAdmin()) {
        showToast('Solo el administrador puede crear o modificar avisos académicos.');
        return;
      }

      resetComposeForm();
      if (notice) {
        editingNoticeId = notice.id;
        document.getElementById('compose-title').textContent = 'Modificar aviso académico';
        document.getElementById('compose-submit').textContent = 'Guardar cambios y notificar';
        document.getElementById('notice-action').value = notice.action;
        document.getElementById('notice-title').value = notice.title;
        document.getElementById('notice-period').value = notice.period || getAcademicPeriod(notice.date);
        document.getElementById('notice-module').value = notice.module;
        document.getElementById('notice-date').value = notice.date;
        const areaField = document.getElementById('notice-area');
        if (notice.area && !Array.from(areaField.options).some((option) => option.value === notice.area)) {
          const legacyArea = document.createElement('option');
          legacyArea.value = notice.area;
          legacyArea.textContent = `${notice.area} (aviso anterior)`;
          legacyArea.dataset.legacyArea = 'true';
          areaField.appendChild(legacyArea);
        }
        areaField.value = notice.area;
        document.getElementById('notice-owner').value = notice.owner;
        applyCareerHead(true);
        document.getElementById('notice-effective').value = notice.effective || '';
        document.getElementById('course-rows').replaceChildren(...(notice.courses || []).map(courseRow));
        document.getElementById('affected-student-rows').replaceChildren(
          ...(notice.affectedStudents || []).map(affectedStudentRow)
        );
        updateAffectedStudentsVisibility();
      }

      document.getElementById('compose-dialog').showModal();
    }

    function applyRolePermissionsUI() {
      const adminAllowed = isAdmin();
      document.querySelectorAll('.admin-only').forEach((item) => item.classList.toggle('hidden', !adminAllowed));
      document.getElementById('hero-create').classList.toggle('hidden', !adminAllowed);
    }
    function startRealtimeNoticesListener() {
      if (!db) return;
      const noticesRef = collection(db, 'artifacts', appId, 'public', 'data', 'avisos_academicos');

      onSnapshot(
        query(noticesRef, limit(100)),
        { includeMetadataChanges: true },
        (snapshot) => {
          setNoticesConnectionState(snapshot.metadata.fromCache ? 'connecting' : 'connected');
          const prevIds = new Set(notices.map((n) => n.id));
          const loaded = [];

          snapshot.forEach((docSnap) => {
            const d = normalizeLegacyData(docSnap.data());
            loaded.push({
              id: docSnap.id,
              action: d.action || 'Apertura',
              title: String(d.title || '').trim(),
              date: d.date || localDateISO(),
              effective: d.effective || d.date || localDateISO(),
              period: String(d.period || '').trim(),
              module: String(d.module || '').trim(),
              area: String(d.area || '').trim(),
              owner: String(d.owner || '').trim(),
              audience: d.audience || 'Asesores y Asesores Especiales',
              courses: Array.isArray(d.courses) ? d.courses : [],
              affectedStudents: Array.isArray(d.affectedStudents) ? d.affectedStudents : [],
              createdAtMillis: Number(d.createdAtMillis) || 0,
              updatedAtMillis: Number(d.updatedAtMillis) || 0,
              createdByUid: d.createdByUid || '',
              createdByName: d.createdByName || 'Administrador'
            });
          });

          if (initialSnapshotDone && !isAdmin()) {
            snapshot.docChanges().forEach((change) => {
              if (change.type === 'added' && !prevIds.has(change.doc.id)) {
                const item = loaded.find((n) => n.id === change.doc.id);
                if (item) showNoticeToast(item, 'Nuevo aviso acad\u00e9mico');
              } else if (change.type === 'modified') {
                const item = loaded.find((n) => n.id === change.doc.id);
                if (item) showNoticeToast(item, 'Aviso acad\u00e9mico modificado');
              }
            });
          }

          notices = loaded;
          initialSnapshotDone = true;
          renderFeed();
          renderReport();
        },
        (error) => {
          console.error('Error sincronizando avisos académicos:', error);
          const permissionDenied = error?.code === 'permission-denied';
          setNoticesConnectionState(permissionDenied ? 'denied' : 'offline');
          showToast(permissionDenied
            ? 'Sin permiso para leer avisos en Firestore. Revise las reglas de seguridad.'
            : 'No se pudieron cargar los avisos (' + (error?.code || 'error') + ').');
        }
      );
    }

    async function initFirebaseSession() {
      const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
      auth = getAuth(app);
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });

      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          window.location.href = '../index.html';
          return;
        }

        const email = String(user.email || '').trim().toLowerCase();
        let profile = {};
        try {
          const snap = await getDoc(doc(db, 'usuarios', user.uid));
          if (snap.exists()) profile = snap.data();
        } catch (err) {
          console.error('Error leyendo perfil:', err);
        }

        const isAdminUser = email === INITIAL_ADMIN_EMAIL || profile.rol === 'Administrador';
        const userName = String(profile.nombre || (isAdminUser ? 'Oscar Vargas' : email)).trim();
        const roleLabel = (isAdminUser ? 'Administrador' : profile.rol || 'Asesor') + ' SAE';
        const initials = userName.split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'US';
        document.getElementById('header-user-name').textContent = userName;
        document.getElementById('header-user-role').textContent = roleLabel;
        document.getElementById('header-user-initials').textContent = initials;
        const sbName = document.getElementById('sidebar-user-name');
        const sbRole = document.getElementById('sidebar-user-role');
        const sbInit = document.getElementById('sidebar-user-initials');
        if (sbName) sbName.textContent = userName;
        if (sbRole) sbRole.textContent = roleLabel;
        if (sbInit) sbInit.textContent = initials;

        currentUserProfile = {
          uid: user.uid,
          email,
          name: String(profile.nombre || (isAdminUser ? 'Oscar Vargas' : email)).trim(),
          role: isAdminUser ? 'Administrador' : (profile.rol === 'Asesor Especial' ? 'Asesor Especial' : 'Asesor')
        };
        applyRolePermissionsUI();
        setNoticesConnectionState('connecting');
        startRealtimeNoticesListener();
      });
    }

    const menuToggle = document.getElementById('header-menu-toggle');
    const headerMenu = document.getElementById('header-menu');
    const sideMenu = document.getElementById('sae-side-menu');
    const sideBackdrop = document.getElementById('sae-sidebar-backdrop');
    const sideClose = document.getElementById('sidebar-menu-close');

    function setSideDrawerOpen(open) {
      if (sideMenu) {
        sideMenu.classList.toggle('is-open', open);
        sideMenu.setAttribute('aria-hidden', String(!open));
      }
      if (sideBackdrop) {
        sideBackdrop.classList.toggle('is-visible', open);
        sideBackdrop.setAttribute('aria-hidden', String(!open));
      }
      document.body.classList.toggle('sae-sidebar-open', open);
      if (menuToggle) menuToggle.setAttribute('aria-expanded', String(open));
    }

    menuToggle?.addEventListener('click', (event) => {
      event.stopPropagation();
      const willOpen = !sideMenu?.classList.contains('is-open');
      setSideDrawerOpen(willOpen);
      headerMenu?.classList.add('hidden');
    });

    sideClose?.addEventListener('click', () => setSideDrawerOpen(false));
    sideBackdrop?.addEventListener('click', () => setSideDrawerOpen(false));

    document.addEventListener('click', (event) => {
      if (headerMenu && !headerMenu.contains(event.target) && !menuToggle?.contains(event.target)) {
        headerMenu.classList.add('hidden');
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        headerMenu?.classList.add('hidden');
        setSideDrawerOpen(false);
      }
    });

    document.getElementById('header-logout').addEventListener('click', async () => {
      try {
        await signOut(auth);
        window.location.href = '../index.html';
      } catch (error) {
        console.error('No se pudo cerrar la sesión:', error);
        showToast('No se pudo cerrar la sesión. Inténtelo nuevamente.');
      }
    });
    document.querySelectorAll('[data-view]').forEach((button) => {
      button.addEventListener('click', () => setView(button.dataset.view));
    });
    document.getElementById('search-notices').addEventListener('input', renderFeed);
    document.getElementById('filter-action').addEventListener('change', renderFeed);
    document.getElementById('report-action').addEventListener('change', renderReport);
    document.getElementById('report-from').addEventListener('change', renderReport);
    document.getElementById('report-to').addEventListener('change', renderReport);
    document.getElementById('notice-action').addEventListener('change', updateAffectedStudentsVisibility);
    document.getElementById('notice-area').addEventListener('change', () => applyCareerHead());
    document.getElementById('notice-date').addEventListener('change', updateNoticePeriod);

    document.getElementById('notice-feed').addEventListener('click', async (event) => {
      const detailBtn = event.target.closest('[data-detail]');
      if (detailBtn) {
        openDetails(detailBtn.dataset.detail);
        return;
      }

      const editBtn = event.target.closest('[data-edit]');
      if (editBtn) {
        const notice = notices.find((item) => item.id === editBtn.dataset.edit);
        if (notice) openComposeDialog(notice);
        return;
      }

      const deleteBtn = event.target.closest('[data-delete]');
      if (deleteBtn && isAdmin() && db) {
        const id = deleteBtn.dataset.delete;
        const notice = notices.find((item) => item.id === id);
        const confirmed = await confirmNoticeDeletion(notice);
        if (!confirmed) return;
        try {
          await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'avisos_academicos', id));
          showToast('Aviso académico eliminado.');
        } catch (err) {
          console.error('Error eliminando aviso:', err);
          showToast('No se pudo eliminar el aviso.');
        }
      }
    });

    document.querySelectorAll('[data-close]').forEach((button) => {
      button.addEventListener('click', () => document.getElementById(button.dataset.close).close());
    });

    document.getElementById('new-notice').addEventListener('click', () => openComposeDialog());
    document.getElementById('hero-create').addEventListener('click', () => openComposeDialog());

    document.getElementById('edit-notice-button').addEventListener('click', (event) => {
      const notice = notices.find((item) => item.id === event.currentTarget.dataset.noticeId);
      if (!notice) {
        showToast('No se encontró el aviso que desea editar.');
        return;
      }
      document.getElementById('detail-dialog').close();
      openComposeDialog(notice);
    });

    document.getElementById('add-course').addEventListener('click', () => {
      document.getElementById('course-rows').appendChild(courseRow());
      updateAffectedCourseOptions();
    });

    document.getElementById('course-rows').addEventListener('click', (event) => {
      if (event.target.closest('.remove-row')) {
        const rows = document.querySelectorAll('.course-row');
        if (rows.length === 1) {
          showToast('El aviso debe incluir al menos una materia o grupo.');
          return;
        }
        event.target.closest('.course-row').remove();
        updateAffectedCourseOptions();
      }
    });
    document.getElementById('course-rows').addEventListener('input', (event) => {
      if (event.target.matches('[data-field="code"]')) {
        event.target.value = event.target.value.replace(/\D/g, '').slice(0, 5);
      }
      updateAffectedCourseOptions();
    });
    document.getElementById('course-rows').addEventListener('change', (event) => {
      if (event.target.matches('[data-field="turn"]')) updateCourseSchedule(event.target.closest('.course-row'));
      updateAffectedCourseOptions();
    });

    document.getElementById('add-affected-student').addEventListener('click', () => {
      document.getElementById('affected-student-rows').appendChild(affectedStudentRow());
      updateAffectedCourseOptions();
      updateStudentDestinationRequirement();
    });

    document.getElementById('affected-student-rows').addEventListener('input', (event) => {
      if (event.target.matches('[data-student-field="registration"]')) {
        event.target.value = normalizeAffectedStudentCode(event.target.value);
      }
    });

    document.getElementById('affected-student-rows').addEventListener('change', (event) => {
      if (event.target.matches('[data-student-field="contactStatus"]')) {
        updateStudentContactFields(event.target.closest('.student-row'));
      } else if (event.target.matches('[data-student-field="affectedCourseId"]')) {
        event.target.closest('.student-row').dataset.affectedCourseId = event.target.value;
      }
    });

    document.getElementById('affected-student-rows').addEventListener('click', (event) => {
      if (event.target.closest('.remove-student-row')) {
        event.target.closest('.student-row').remove();
      }
    });

    document.getElementById('compose-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!isAdmin() || !db) return;

      const rows = Array.from(document.querySelectorAll('.course-row')).map((row) => {
        const value = (name) => row.querySelector(`[data-field="${name}"]`).value.trim();
        return {
          id: row.dataset.courseId,
          code: value('code'),
          sigla: value('sigla'),
          group: value('group'),
          turn: value('turn') === '__legacy__' ? '' : value('turn'),
          subject: value('subject'),
          schedule: value('schedule'),
          room: value('room'),
          enrolled: value('enrolled') || '0',
          action: document.getElementById('notice-action').value,
          observations: value('observations')
        };
      });

      const action = document.getElementById('notice-action').value;
      const actionNoun = { Apertura: 'Apertura', Cierre: 'Cierre', Unificación: 'Unificación', Reactivación: 'Reactivación' }[action];
      const affectedStudents = ['Cierre', 'Unificación'].includes(action)
        ? Array.from(document.querySelectorAll('.student-row')).map((row) => {
            const value = (name) => row.querySelector(`[data-student-field="${name}"]`).value.trim();
            return {
              affectedCourseId: row.querySelector('[data-student-field="affectedCourseId"]').value,
              registration: value('registration'),
              fullName: value('fullName'),
              phone: value('phone'),
              contactStatus: value('contactStatus'),
              destination: value('destination')
            };
          })
        : [];

      const studentCourseRegistrations = affectedStudents.map((student) =>
        `${student.affectedCourseId}:${student.registration.toLocaleUpperCase()}`
      );
      if (new Set(studentCourseRegistrations).size !== studentCourseRegistrations.length) {
        showToast('No repita el registro del mismo estudiante dentro de la misma materia o grupo.');
        return;
      }

      const now = Date.now();
      const isEditing = Boolean(editingNoticeId);
      const existing = isEditing ? notices.find((item) => item.id === editingNoticeId) : null;
      const targetId = isEditing ? editingNoticeId : `aviso-${now}`;

      const payload = {
        action,
        title: document.getElementById('notice-title').value.trim() || `${actionNoun} de materias y grupos`,
        date: document.getElementById('notice-date').value,
        effective: document.getElementById('notice-effective').value || document.getElementById('notice-date').value,
        period: document.getElementById('notice-period').value.trim(),
        module: document.getElementById('notice-module').value,
        area: document.getElementById('notice-area').value.trim(),
        owner: document.getElementById('notice-owner').value.trim(),
        audience: 'Asesores y Asesores Especiales',
        courses: rows,
        affectedStudents,
        createdAtMillis: existing?.createdAtMillis || now,
        updatedAtMillis: now,
        createdByUid: existing?.createdByUid || currentUserProfile.uid,
        createdByName: existing?.createdByName || currentUserProfile.name,
        updatedAtServer: serverTimestamp()
      };

      const submitBtn = document.getElementById('compose-submit');
      submitBtn.disabled = true;

      try {
        await setDoc(
          doc(db, 'artifacts', appId, 'public', 'data', 'avisos_academicos', targetId),
          payload
        );
        document.getElementById('compose-dialog').close();
        resetComposeForm();
        setView('feed');
        showToast(
          isEditing
            ? 'Aviso académico modificado y sincronizado en tiempo real con los asesores.'
            : 'Aviso académico publicado y enviado en tiempo real a todos los asesores.'
        );
      } catch (err) {
        console.error('Error guardando aviso académico:', err);
        showToast(`No se pudo guardar el aviso (${err?.code || 'error'}).`);
      } finally {
        submitBtn.disabled = false;
      }
    });

    function downloadCsv(filename, rows) {
      const csv = rows.map((row) => row.map((field) => `"${String(field ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    document.getElementById('export-report').addEventListener('click', () => {
      const filtered = getFilteredNotices();
      const rows = [['Fecha', 'Acción', 'Aviso', 'Periodo', 'Módulo', 'Área', 'Responsable', 'Código', 'Sigla', 'Grupo', 'Turno', 'Materia', 'Horario', 'Aula', 'Inscritos', 'Observaciones']];
      filtered.forEach((notice) => (notice.courses || []).forEach((course) => {
        rows.push([
          notice.date, notice.action, notice.title, notice.period, notice.module, notice.area,
          notice.owner, course.code, course.sigla, course.group, course.turn, course.subject, course.schedule,
          course.room, course.enrolled, course.observations
        ]);
      }));
      downloadCsv('reporte-avisos-academicos.csv', rows);
    });

    document.getElementById('export-students-report').addEventListener('click', () => {
      const students = getFilteredNotices()
        .filter((notice) => ['Cierre', 'Unificación'].includes(notice.action))
        .flatMap((notice) => (notice.affectedStudents || []).map((student) => ({ notice, student })));
      const rows = [['Fecha', 'Acción', 'Aviso', 'Materia o grupo afectado', 'Registro', 'Nombre completo', 'Teléfono', 'Seguimiento de contacto', 'Materia o grupo de incorporación', 'Periodo', 'Módulo', 'Área', 'Responsable']];
      students.forEach(({ notice, student }) => rows.push([
        notice.date, notice.action, notice.title, getAffectedCourseLabel(notice, student),
        student.registration, student.fullName, student.phone, student.contactStatus,
        student.destination, notice.period, notice.module, notice.area, notice.owner
      ]));
      downloadCsv('reporte-estudiantes-afectados.csv', rows);
    });

    const today = localDateISO();
    document.getElementById('notice-date').value = today;
    document.getElementById('notice-effective').value = today;
    document.getElementById('course-rows').appendChild(courseRow());
    initFirebaseSession();
