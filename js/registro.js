import './app.js?v=80';
import './atenciones.js?v=4';

const core = window.SAECore;
if (!core) throw new Error('Could not initialize the shared registration context.');
if (!document.getElementById('view-registro')) throw new Error('Registration page is missing its main view.');

const { state, PROCEDURES, QUICK_MODULE_TAGS, QUICK_OBS_TAGS, appId, getTodayISO, getStudentMonthCounts, getAttendanceTimestampMillis, toAttendanceTimestamp, getAdvisorLatestAttendanceSummaryRef, getStudentTimelineRecordRef, getStudentTimelineCollectionRef, createStudentTimelineRecordData, createAdvisorAttendanceSummaryData, mapFirestoreRecord, isAdvisorRole, canUserAccessProcedure, getAllowedProceduresForCurrentUser, normalizeStudentCodeInput, isValidStudentCode, formatDateDisplay, formatTimeDisplay, formatMonthName, escapeHtml, showToast, openConfirmModal, refreshAllViews, updateFirebaseStatusUI, bindRecordActionHandlers, firebaseSdk } = core;
const { collection, doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, onSnapshot, query, where, limit, documentId, orderBy, startAfter, writeBatch, serverTimestamp } = firebaseSdk;

function hasCompleteAttendanceDetails(record) {
  return PROCEDURES.some((procedure) => Boolean(record?.tramites?.[procedure.key]))
    && typeof record?.observaciones === 'string'
    && record.observaciones.trim().length > 0;
}

// =========================================================================
// NOTAS PERSONALES DEL ASESOR
// =========================================================================
const ADVISOR_NOTES_COLLECTION = 'asesor_notas';
const ADVISOR_NOTES_STORAGE_PREFIX = 'utepsa-sae-advisor-notes:';
const ADVISOR_NOTE_MAX_TITLE_LENGTH = 100;
const ADVISOR_NOTE_MAX_CONTENT_LENGTH = 12000;

let advisorNotes = [];
let advisorNotesSearch = '';
let activeAdvisorNoteId = '';
let unsubscribeAdvisorNotes = null;
let advisorNotesSessionToken = 0;
let advisorNotesErrorShown = false;

function getAdvisorNotesCollectionRef() {
  return collection(state.firebase.db, 'artifacts', appId, 'public', 'data', ADVISOR_NOTES_COLLECTION);
}

function getAdvisorNotesStorageKey(uid = state.currentUser?.uid) {
  return uid ? `${ADVISOR_NOTES_STORAGE_PREFIX}${uid}` : '';
}

function normalizeAdvisorNote(rawNote, id = rawNote?.id) {
  const createdAt = Number(rawNote?.createdAt) || 0;
  const updatedAt = Number(rawNote?.updatedAt)
    || Number(rawNote?.updatedAtServer?.toMillis?.())
    || createdAt;
  const rawRegistro = String(rawNote?.registro || '').trim();
  const registro = rawRegistro ? normalizeStudentCodeInput(rawRegistro) : '';
  return {
    id: String(id || rawNote?.id || ''),
    titulo: String(rawNote?.titulo || '').trim().slice(0, ADVISOR_NOTE_MAX_TITLE_LENGTH),
    contenido: String(rawNote?.contenido || '').slice(0, ADVISOR_NOTE_MAX_CONTENT_LENGTH),
    registro,
    asesorUid: String(rawNote?.asesorUid || ''),
    asesor: String(rawNote?.asesor || ''),
    createdAt,
    updatedAt,
    pendingSync: Boolean(rawNote?.pendingSync),
    localOnly: Boolean(rawNote?.localOnly)
  };
}

function readLocalAdvisorNotes(uid) {
  const key = getAdvisorNotesStorageKey(uid);
  if (!key) return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || '[]');
    return Array.isArray(parsed)
      ? parsed.map((note) => normalizeAdvisorNote(note)).filter((note) => note.id && note.contenido)
      : [];
  } catch (error) {
    console.warn('No se pudieron recuperar las notas locales del asesor:', error);
    return [];
  }
}

function persistLocalAdvisorNotes() {
  const key = getAdvisorNotesStorageKey();
  if (!key) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(advisorNotes));
  } catch (error) {
    console.warn('No se pudieron guardar las notas locales del asesor:', error);
  }
}

function setAdvisorNotesStatus(message, tone = 'muted') {
  const status = document.getElementById('advisor-note-sync-status');
  if (!status) return;
  const toneClasses = {
    muted: 'text-slate-400',
    success: 'text-emerald-600',
    warning: 'text-amber-600',
    error: 'text-[#C8102E]'
  };
  status.className = `text-[10px] font-bold text-right ${toneClasses[tone] || toneClasses.muted}`;
  status.textContent = message;
}

function formatAdvisorNoteDate(timestamp) {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-BO', {
    timeZone: 'America/La_Paz',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date(timestamp));
}

function renderAdvisorNotes() {
  const list = document.getElementById('advisor-notes-list');
  const count = document.getElementById('advisor-notes-count');
  if (!list || !count) return;

  renderLinkedStudentNotes(document.getElementById('entry-registro')?.value || '');

  const total = advisorNotes.length;
  count.textContent = `${total} nota${total === 1 ? '' : 's'}`;

  const search = advisorNotesSearch.trim().toLocaleLowerCase('es');
  const visibleNotes = advisorNotes
    .filter((note) => {
      if (!search) return true;
      return `${note.titulo} ${note.contenido} ${note.registro}`.toLocaleLowerCase('es').includes(search);
    })
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

  if (visibleNotes.length === 0) {
    list.innerHTML = `
      <div class="advisor-notes-empty col-span-full rounded-2xl border border-dashed border-slate-200 p-8 text-center">
        <div class="w-10 h-10 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center" aria-hidden="true">✎</div>
        <p class="text-sm font-bold text-slate-600 mt-3">${search ? 'No encontramos esa nota' : 'Aún no tienes notas guardadas'}</p>
        <p class="text-xs text-slate-400 mt-1">${search ? 'Prueba con otro término de búsqueda.' : 'Crea una lista de requisitos o una respuesta frecuente para tenerla a mano.'}</p>
      </div>
    `;
    return;
  }

  list.innerHTML = visibleNotes.map((note) => {
    const noteTitle = note.titulo || 'Nota sin título';
    const noteScope = note.registro
      ? `<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-extrabold">Est. ${escapeHtml(note.registro)}</span>`
      : '<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-extrabold">General</span>';
    const syncBadge = note.pendingSync
      ? '<span class="text-amber-600">· Pendiente de sincronizar</span>'
      : note.localOnly
        ? '<span class="text-amber-600">· Solo en este equipo</span>'
        : '';
    return `
      <article class="advisor-note-card rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col min-h-[12rem] hover:border-slate-300 transition" data-note-id="${escapeHtml(note.id)}">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="text-sm font-extrabold text-slate-800 break-words">${escapeHtml(noteTitle)}</h3>
            <div class="mt-1.5">${noteScope}</div>
          </div>
          <span class="shrink-0 w-8 h-8 rounded-xl bg-white border border-slate-200 text-[#C8102E] flex items-center justify-center" aria-hidden="true">✎</span>
        </div>
        <pre class="advisor-note-content mt-3 flex-1 text-xs leading-relaxed text-slate-600 font-sans">${escapeHtml(note.contenido)}</pre>
        <div class="mt-4 pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
          <span class="text-[10px] font-semibold text-slate-400">${formatAdvisorNoteDate(note.updatedAt || note.createdAt)} ${syncBadge}</span>
          <div class="flex items-center gap-1.5">
            <button type="button" data-note-action="copy" data-note-id="${escapeHtml(note.id)}" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[10px] font-extrabold text-slate-600 hover:text-[#C8102E] hover:border-red-200 transition">Copiar</button>
            <button type="button" data-note-action="edit" data-note-id="${escapeHtml(note.id)}" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[10px] font-extrabold text-slate-600 hover:text-slate-900 hover:border-slate-300 transition">Editar</button>
            <button type="button" data-note-action="delete" data-note-id="${escapeHtml(note.id)}" class="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-[#C8102E] hover:bg-red-50 hover:border-red-200 transition" aria-label="Eliminar nota" title="Eliminar nota">✕</button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderLinkedStudentNotes(studentCode) {
  const box = document.getElementById('student-linked-notes-box');
  const list = document.getElementById('student-linked-notes-list');
  const summary = document.getElementById('student-linked-notes-summary');
  if (!box || !list || !summary) return;

  const clean = normalizeStudentCodeInput(studentCode || '');
  if (!isValidStudentCode(clean)) {
    box.classList.add('hidden');
    list.replaceChildren();
    return;
  }

  const linkedNotes = advisorNotes
    .filter((note) => note.registro === clean)
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

  if (linkedNotes.length === 0) {
    box.classList.add('hidden');
    list.replaceChildren();
    return;
  }

  box.classList.remove('hidden');
  summary.textContent = `${linkedNotes.length} nota${linkedNotes.length === 1 ? '' : 's'}`;
  list.innerHTML = linkedNotes.map((note) => `
    <div class="rounded-xl border border-indigo-100 bg-white/80 p-3">
      <div class="flex items-start justify-between gap-2">
        <p class="text-xs font-extrabold text-indigo-950 break-words">${escapeHtml(note.titulo || 'Nota sin título')}</p>
        <button type="button" data-linked-note-action="copy" data-note-id="${escapeHtml(note.id)}" class="shrink-0 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-extrabold transition">Copiar</button>
      </div>
      <pre class="advisor-note-content mt-2 text-xs leading-relaxed text-slate-600 font-sans">${escapeHtml(note.contenido)}</pre>
    </div>
  `).join('');
}

function bindAdvisorNotesActionHandlers() {
  const list = document.getElementById('advisor-notes-list');
  if (!list || list.dataset.bound === 'true') return;
  list.dataset.bound = 'true';
  list.addEventListener('click', (event) => {
    const button = event.target?.closest?.('button[data-note-action]');
    if (!button) return;
    const noteId = button.dataset.noteId;
    const action = button.dataset.noteAction;
    if (action === 'copy') window.copyAdvisorNote(noteId);
    if (action === 'edit') window.editAdvisorNote(noteId);
    if (action === 'delete') window.deleteAdvisorNote(noteId);
  });
}

function bindLinkedStudentNotesActionHandlers() {
  const list = document.getElementById('student-linked-notes-list');
  if (!list || list.dataset.bound === 'true') return;
  list.dataset.bound = 'true';
  list.addEventListener('click', (event) => {
    const button = event.target?.closest?.('button[data-linked-note-action="copy"]');
    if (button) window.copyAdvisorNote(button.dataset.noteId);
  });
}

function createLocalNoteId() {
  return `local_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function canPersistAdvisorNoteRemotely() {
  return Boolean(state.firebase.db && state.firebase.auth?.currentUser && state.currentUser?.uid);
}

function handleAdvisorNoteWriteError(noteId, error) {
  const note = advisorNotes.find((item) => item.id === noteId);
  if (note) {
    note.pendingSync = false;
    note.localOnly = true;
    persistLocalAdvisorNotes();
    renderAdvisorNotes();
  }
  setAdvisorNotesStatus('Respaldo local', 'warning');
  const message = error?.code === 'permission-denied'
    ? 'Firestore rechazó la nota. Se conservó solo en este equipo; publique las reglas actualizadas.'
    : 'No se pudo sincronizar la nota. Se conservó solo en este equipo.';
  showToast(message, 'error');
}

function persistAdvisorNoteRemotely(note, isNewNote) {
  if (!canPersistAdvisorNoteRemotely()) {
    setAdvisorNotesStatus('Solo en este equipo', 'warning');
    return;
  }

  const noteRef = doc(getAdvisorNotesCollectionRef(), note.id);
  const payload = isNewNote
    ? {
        titulo: note.titulo,
        contenido: note.contenido,
        registro: note.registro || '',
        asesorUid: note.asesorUid,
        asesor: note.asesor,
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
        createdAtServer: serverTimestamp(),
        updatedAtServer: serverTimestamp()
      }
    : {
        titulo: note.titulo,
        contenido: note.contenido,
        registro: note.registro || '',
        updatedAt: note.updatedAt,
        updatedAtServer: serverTimestamp()
      };

  setAdvisorNotesStatus('Sincronizando...', 'muted');
  const writePromise = isNewNote ? setDoc(noteRef, payload) : updateDoc(noteRef, payload);
  writePromise
    .then(() => {
      const current = advisorNotes.find((item) => item.id === note.id);
      if (current) {
        current.pendingSync = false;
        current.localOnly = false;
      }
      persistLocalAdvisorNotes();
      renderAdvisorNotes();
      setAdvisorNotesStatus('Sincronizado', 'success');
    })
    .catch((error) => {
      console.error('No se pudo sincronizar la nota del asesor:', error);
      handleAdvisorNoteWriteError(note.id, error);
    });
}

function resetAdvisorNoteForm() {
  activeAdvisorNoteId = '';
  const titleInput = document.getElementById('advisor-note-title');
  const registroInput = document.getElementById('advisor-note-registro');
  const contentInput = document.getElementById('advisor-note-content');
  const formTitle = document.getElementById('advisor-note-form-title');
  const submitButton = document.getElementById('advisor-note-submit');
  const cancelButton = document.getElementById('advisor-note-cancel');
  if (titleInput) titleInput.value = '';
  if (registroInput) registroInput.value = '';
  if (contentInput) contentInput.value = '';
  if (formTitle) formTitle.textContent = 'Nueva nota';
  if (submitButton) submitButton.querySelector('span').textContent = 'Guardar nota';
  cancelButton?.classList.add('hidden');
}

function formatNoteForClipboard(note) {
  const title = note.titulo || 'Nota sin título';
  return note.titulo ? `${title}\n\n${note.contenido}` : note.contenido;
}

window.initializeAdvisorNotes = function () {
  const panel = document.getElementById('advisor-notes-panel');
  if (!panel) return;

  if (unsubscribeAdvisorNotes) {
    unsubscribeAdvisorNotes();
    unsubscribeAdvisorNotes = null;
  }
  advisorNotesSessionToken += 1;
  advisorNotesErrorShown = false;
  advisorNotesSearch = '';
  resetAdvisorNoteForm();
  const searchInput = document.getElementById('advisor-notes-search');
  if (searchInput) searchInput.value = '';

  const user = state.currentUser;
  advisorNotes = user?.uid ? readLocalAdvisorNotes(user.uid) : [];
  renderAdvisorNotes();
  bindAdvisorNotesActionHandlers();
  bindLinkedStudentNotesActionHandlers();

  if (!user?.uid) {
    setAdvisorNotesStatus('Inicie sesión', 'muted');
    return;
  }

  if (!canPersistAdvisorNoteRemotely()) {
    setAdvisorNotesStatus('Solo en este equipo', 'warning');
    return;
  }

  const sessionToken = advisorNotesSessionToken;
  const notesQuery = query(getAdvisorNotesCollectionRef(), where('asesorUid', '==', user.uid));
  setAdvisorNotesStatus('Cargando...', 'muted');
  unsubscribeAdvisorNotes = onSnapshot(
    notesQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (sessionToken !== advisorNotesSessionToken || state.currentUser?.uid !== user.uid) return;
      const remoteNotes = [];
      snapshot.forEach((docSnapshot) => {
        remoteNotes.push(normalizeAdvisorNote({ ...docSnapshot.data(), pendingSync: docSnapshot.metadata.hasPendingWrites }, docSnapshot.id));
      });
      const remoteIds = new Set(remoteNotes.map((note) => note.id));
      const pendingLocalNotes = advisorNotes.filter((note) => note.pendingSync && !remoteIds.has(note.id));
      const localOnlyNotes = advisorNotes.filter((note) => note.localOnly && !remoteIds.has(note.id));
      advisorNotes = [...remoteNotes, ...pendingLocalNotes, ...localOnlyNotes.filter((note) => !pendingLocalNotes.some((pending) => pending.id === note.id))];
      persistLocalAdvisorNotes();
      renderAdvisorNotes();
      setAdvisorNotesStatus(
        snapshot.metadata.fromCache ? 'Caché local' : 'Sincronizado',
        snapshot.metadata.fromCache ? 'warning' : 'success'
      );
    },
    (error) => {
      if (sessionToken !== advisorNotesSessionToken) return;
      console.error('No se pudieron cargar las notas del asesor:', error);
      setAdvisorNotesStatus('Respaldo local', 'warning');
      if (!advisorNotesErrorShown) {
        advisorNotesErrorShown = true;
        showToast('No se pudieron sincronizar tus notas. Puedes seguir usándolas en este equipo.', 'error');
      }
      renderAdvisorNotes();
    }
  );
};

window.destroyAdvisorNotes = function () {
  advisorNotesSessionToken += 1;
  if (unsubscribeAdvisorNotes) {
    unsubscribeAdvisorNotes();
    unsubscribeAdvisorNotes = null;
  }
  advisorNotes = [];
  advisorNotesSearch = '';
  activeAdvisorNoteId = '';
  renderLinkedStudentNotes('');
};

window.handleAdvisorNotesSearch = function (value) {
  advisorNotesSearch = String(value || '');
  renderAdvisorNotes();
};

window.handleAdvisorNoteStudentCodeInput = function (input) {
  if (!input) return;
  const clean = normalizeStudentCodeInput(input.value);
  input.value = clean;
  renderLinkedStudentNotes(clean);
};

window.handleSaveAdvisorNote = function (event) {
  event.preventDefault();
  if (!state.currentUser?.uid) {
    showToast('Inicie sesión para guardar sus notas.', 'error');
    return;
  }

  const titleInput = document.getElementById('advisor-note-title');
  const registroInput = document.getElementById('advisor-note-registro');
  const contentInput = document.getElementById('advisor-note-content');
  const title = String(titleInput?.value || '').trim().slice(0, ADVISOR_NOTE_MAX_TITLE_LENGTH);
  const registro = normalizeStudentCodeInput(registroInput?.value || '');
  const content = String(contentInput?.value || '').trim().slice(0, ADVISOR_NOTE_MAX_CONTENT_LENGTH);
  if (registro && !isValidStudentCode(registro)) {
    showToast('El registro vinculado debe tener entre 4 y 6 dígitos o cinco dígitos seguidos de A.', 'error');
    registroInput?.focus();
    return;
  }
  if (!content) {
    showToast('Escriba el contenido de la nota antes de guardarla.', 'error');
    contentInput?.focus();
    return;
  }

  const now = Date.now();
  const isEditing = Boolean(activeAdvisorNoteId);
  const existing = advisorNotes.find((note) => note.id === activeAdvisorNoteId);
  const shouldCreateRemoteNote = !isEditing || Boolean(existing?.localOnly);
  const note = normalizeAdvisorNote({
    ...(existing || {}),
    id: existing?.id || createLocalNoteId(),
    titulo: title,
    contenido: content,
    registro,
    asesorUid: state.currentUser.uid,
    asesor: state.currentUser.name || '',
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    pendingSync: canPersistAdvisorNoteRemotely(),
    localOnly: !canPersistAdvisorNoteRemotely()
  }, existing?.id || undefined);

  if (isEditing && existing) {
    advisorNotes = advisorNotes.map((item) => item.id === note.id ? note : item);
  } else {
    advisorNotes = [note, ...advisorNotes];
  }
  persistLocalAdvisorNotes();
  renderAdvisorNotes();
  resetAdvisorNoteForm();
  setAdvisorNotesStatus(note.localOnly ? 'Solo en este equipo' : 'Sincronizando...', note.localOnly ? 'warning' : 'muted');
  if (!note.localOnly) persistAdvisorNoteRemotely(note, shouldCreateRemoteNote);
  else showToast(isEditing ? 'Nota actualizada en este equipo.' : 'Nota guardada en este equipo.', 'info');
};

window.editAdvisorNote = function (noteId) {
  const note = advisorNotes.find((item) => item.id === noteId);
  if (!note) return;
  activeAdvisorNoteId = note.id;
  document.getElementById('advisor-note-title').value = note.titulo;
  document.getElementById('advisor-note-registro').value = note.registro;
  document.getElementById('advisor-note-content').value = note.contenido;
  document.getElementById('advisor-note-form-title').textContent = 'Editar nota';
  document.getElementById('advisor-note-submit').querySelector('span').textContent = 'Actualizar nota';
  document.getElementById('advisor-note-cancel').classList.remove('hidden');
  document.getElementById('advisor-note-content').focus();
};

window.cancelAdvisorNoteEdit = function () {
  resetAdvisorNoteForm();
};

window.copyAdvisorNote = async function (noteId) {
  const note = advisorNotes.find((item) => item.id === noteId);
  if (!note) return;
  const text = formatNoteForClipboard(note);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      document.execCommand('copy');
      helper.remove();
    }
    showToast('Nota copiada al portapapeles.', 'success');
  } catch (error) {
    console.error('No se pudo copiar la nota:', error);
    showToast('No se pudo copiar la nota. Seleccione el texto manualmente.', 'error');
  }
};

window.deleteAdvisorNote = function (noteId) {
  const note = advisorNotes.find((item) => item.id === noteId);
  if (!note) return;
  const label = note.titulo || 'esta nota';
  openConfirmModal(
    'Eliminar nota',
    `¿Desea eliminar ${label}? Esta acción no se puede deshacer.`,
    () => {
      const previousNotes = advisorNotes;
      advisorNotes = advisorNotes.filter((item) => item.id !== noteId);
      persistLocalAdvisorNotes();
      renderAdvisorNotes();
      if (activeAdvisorNoteId === noteId) resetAdvisorNoteForm();

      if (note.localOnly || !canPersistAdvisorNoteRemotely()) {
        setAdvisorNotesStatus('Solo en este equipo', 'warning');
        showToast('Nota eliminada.', 'success');
        return;
      }

      setAdvisorNotesStatus('Sincronizando...', 'muted');
      deleteDoc(doc(getAdvisorNotesCollectionRef(), noteId))
        .then(() => {
          setAdvisorNotesStatus('Sincronizado', 'success');
          showToast('Nota eliminada.', 'success');
        })
        .catch((error) => {
          console.error('No se pudo eliminar la nota del asesor:', error);
          advisorNotes = previousNotes;
          const restored = advisorNotes.find((item) => item.id === noteId);
          if (restored) restored.localOnly = true;
          persistLocalAdvisorNotes();
          renderAdvisorNotes();
          setAdvisorNotesStatus('Respaldo local', 'warning');
          showToast('No se pudo eliminar la nota en Firebase; se conservó localmente.', 'error');
        });
    }
  );
};

    function renderProcedureButtons() {
    const container = document.getElementById('procedures-grid');
    const visibleProcedures = getAllowedProceduresForCurrentUser();
    container.innerHTML = visibleProcedures.map((proc) => {
        const active = state.selectedProcedures.has(proc.key);
        return `
          <button
            type="button"
            onclick="toggleProcedure('${proc.key}')"
            class="p-3 rounded-2xl border-2 text-left transition flex items-center justify-between gap-2 select-none ${
              active
                ? 'bg-[#C8102E] border-[#C8102E] text-white shadow-md shadow-red-600/15'
                : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-[#C8102E]/60 hover:bg-white'
            }"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-6 h-6 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                active ? 'bg-white text-[#C8102E]' : 'bg-white border border-slate-300 text-slate-400'
              }">
                ${active ? 'X' : ''}
              </span>
              <span class="text-xs font-extrabold tracking-tight truncate">${proc.label}</span>
            </div>
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${
              active ? 'bg-black/20 text-white' : 'bg-slate-200/70 text-slate-500'
            }">${proc.hotkey}</span>
          </button>
        `;
      }).join('');

      document.getElementById('selected-procs-count').textContent = `${state.selectedProcedures.size} seleccionado${state.selectedProcedures.size === 1 ? '' : 's'}`;
    }

    function updateCongelamientoSubpanelUI() {
      const subpanel = document.getElementById('congelamiento-subpanel');
      if (!subpanel) return;
      const isSelected = state.selectedProcedures.has('congelamiento');
      subpanel.classList.toggle('hidden', !isSelected);
      if (!isSelected) {
        state.congelamientoFee = '';
        const check = document.getElementById('cong-carta-check');
        if (check) check.checked = false;
      }
      ['GRATIS', '300', '500'].forEach((fee) => {
        const btn = document.getElementById(`cong-fee-btn-${fee}`);
        if (!btn) return;
        const active = state.congelamientoFee === fee;
        btn.className = active
          ? 'py-2.5 px-3 rounded-xl border-2 border-[#C8102E] bg-[#C8102E] text-white text-xs font-extrabold shadow-sm transition text-center'
          : 'py-2.5 px-3 rounded-xl border-2 border-slate-200 bg-white text-slate-700 hover:border-[#C8102E] text-xs font-extrabold transition text-center';
      });
    }

    window.selectCongelamientoFee = function (fee) {
      state.congelamientoFee = fee;
      updateCongelamientoSubpanelUI();
    };

    window.toggleProcedure = function (key) {
    const proc = PROCEDURES.find((p) => p.key === key);
    if (!proc || !canUserAccessProcedure(proc)) return;
    if (state.selectedProcedures.has(key)) {
      state.selectedProcedures.delete(key);
    } else {
      state.selectedProcedures.add(key);
    }
    renderProcedureButtons();
    updateCongelamientoSubpanelUI();
  };

    function renderQuickObsTags() {
      const container = document.getElementById('quick-obs-tags');

      const modulesHtml = `
        <div class="w-full flex flex-wrap items-center gap-1.5 pb-1.5 mb-0.5 border-b border-slate-100">
          <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1">Módulo:</span>
          ${QUICK_MODULE_TAGS.map((mod) => {
            const num = mod.replace('MOD ', '');
            return `
              <button
                type="button"
                onclick="applyQuickObsTag('${mod}')"
                title="Insertar módulo ${num}"
                class="w-7 h-7 rounded-lg text-xs font-extrabold bg-slate-100 hover:bg-[#C8102E] text-slate-700 hover:text-white border border-slate-200 hover:border-[#C8102E] transition flex items-center justify-center"
              >
                ${num}
              </button>
            `;
          }).join('')}
        </div>
      `;

      const tagsHtml = QUICK_OBS_TAGS.map((item) => {
        const isDerivacion = item.type === 'derivacion';
        const styleClasses = isDerivacion
          ? 'bg-amber-50/80 hover:bg-amber-100 text-amber-800 border-amber-200 hover:border-amber-300'
          : 'bg-slate-50 hover:bg-[#FDF2F4] text-slate-700 hover:text-[#C8102E] border-slate-200 hover:border-red-200';

        return `
          <button
            type="button"
            onclick="applyQuickObsTag('${item.value}')"
            title="${item.value}"
            class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${styleClasses}"
          >
            + ${item.label}
          </button>
        `;
      }).join('');

      container.innerHTML = `${modulesHtml}${tagsHtml}`;
    }

    window.applyQuickObsTag = function (tag) {
      const input = document.getElementById('entry-observaciones');
      const current = input.value.trim();
      const moduleMatch = /^MOD\s+(\d+)$/i.exec(tag);
      const observationTag = moduleMatch ? `Módulo ${moduleMatch[1]}` : tag;
      if (!current) {
        input.value = observationTag;
      } else if (!current.toUpperCase().includes(observationTag.toUpperCase())) {
        input.value = `${current} - ${observationTag}`;
      }
      input.focus();
    };

    function getStudentAttendanceSummary(studentCode) {
      const cached = state.studentSummaryCache.get(studentCode);
      if (cached && (Date.now() - cached.cachedAt) < 60000) {
        return Promise.resolve(cached.data);
      }

      const cachedLookup = state.latestAttendanceLookup;
      if (cachedLookup.key === studentCode && cachedLookup.promise) return cachedLookup.promise;

      const promise = (async () => {
        let globalSummary = null;
        let summaryReadError = null;
        try {
          const snapshot = await getDoc(getAdvisorLatestAttendanceSummaryRef(studentCode));
          if (snapshot.exists()) {
            const raw = snapshot.data();
            globalSummary = {
              found: true,
              recordId: raw.recordId || '',
              fecha: raw.fecha,
              asesor: raw.asesor,
              canalAtencion: raw.canalAtencion || '',
              tramites: raw.tramites || {},
              observaciones: raw.observaciones || '',
              createdAtMillis: raw.createdAtServer?.toMillis?.() ?? null
            };
          }
        } catch (error) {
          summaryReadError = error;
          console.error('No se pudo leer el resumen global de última atención:', error);
        }

        let advisorLatest = null;
        if (state.currentUser && (isAdvisorRole() || state.currentUser.role === 'Administrador')) {
          try {
            const recordsRef = collection(
              state.firebase.db,
              'artifacts',
              appId,
              'public',
              'data',
              'atenciones'
            );
            const advisorRecordsQuery = query(
              recordsRef,
              where('asesorUid', '==', state.currentUser.uid),
              where('registro', '==', studentCode)
            );
            const recordsSnapshot = await getDocs(advisorRecordsQuery);
            recordsSnapshot.forEach((recordSnapshot) => {
              const record = mapFirestoreRecord(recordSnapshot);
              const timestamp = getAttendanceTimestampMillis(record);
              if (!advisorLatest || timestamp > advisorLatest.createdAtMillis) {
                advisorLatest = {
                  found: true,
                  recordId: record.id,
                  fecha: record.fecha,
                  asesor: record.asesor,
                  canalAtencion: record.canalAtencion || '',
                  tramites: record.tramites || {},
                  observaciones: record.observaciones || '',
                  createdAtMillis: timestamp
                };
              }
            });
          } catch (error) {
            console.error('No se pudieron consultar las atenciones anteriores del asesor:', error);
            if (!globalSummary) throw error;
          }
        }

        const summaryTimestamp = globalSummary?.createdAtMillis
          ?? (globalSummary ? getAttendanceTimestampMillis(globalSummary) : 0);
        const advisorHasBetterDetails = advisorLatest
          && advisorLatest.createdAtMillis === summaryTimestamp
          && !hasCompleteAttendanceDetails(globalSummary)
          && hasCompleteAttendanceDetails(advisorLatest);
        let latest = advisorLatest && (
          advisorLatest.createdAtMillis > summaryTimestamp
          || advisorHasBetterDetails
        )
          ? advisorLatest
          : globalSummary;

        if (!latest) {
          const timelineSnapshot = await getDocs(getStudentTimelineCollectionRef(studentCode));
          timelineSnapshot.forEach((recordSnapshot) => {
            const record = mapFirestoreRecord(recordSnapshot);
            const timestamp = getAttendanceTimestampMillis(record);
            if (!latest || timestamp > latest.createdAtMillis) {
              latest = { found: true, recordId: record.id, fecha: record.fecha, asesor: record.asesor,
                canalAtencion: record.canalAtencion || '', tramites: record.tramites || {},
                observaciones: record.observaciones || '', createdAtMillis: timestamp };
            }
          });
        }

        if (!latest && summaryReadError) throw summaryReadError;
        const result = latest || { found: false };
        state.studentSummaryCache.set(studentCode, { data: result, cachedAt: Date.now() });
        return result;
      })()
        .finally(() => {
          if (state.latestAttendanceLookup.promise === promise) {
            state.latestAttendanceLookup = { key: '', promise: null };
          }
        });
      state.latestAttendanceLookup = { key: studentCode, promise };
      return promise;
    }

    function buildDetailedAttendanceCard({ headingText, fecha, createdAtMillis, asesor, canalAtencion, tramites, observaciones }) {
      const attendanceTime = formatTimeDisplay(createdAtMillis);
      const attendanceProcedures = PROCEDURES
        .filter((procedure) => tramites?.[procedure.key])
        .map((procedure) => procedure.label);

      const card = document.createElement('div');
      card.className = 'bg-white/90 border border-orange-200 rounded-xl p-3 shadow-sm space-y-3';

      const header = document.createElement('div');
      header.className = 'flex flex-wrap items-center justify-between gap-2';

      const headingGroup = document.createElement('div');
      headingGroup.className = 'flex flex-wrap items-center gap-1.5';

      const heading = document.createElement('span');
      heading.className = 'inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-orange-800';
      heading.textContent = headingText;
      headingGroup.appendChild(heading);

    const channelBadge = document.createElement('span');
      if (canalAtencion === 'wati') {
        channelBadge.className = 'px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-200';
        channelBadge.textContent = 'WATI';
      } else if (canalAtencion === 'plataforma') {
        channelBadge.className = 'px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-red-100 text-[#C8102E] border border-red-200';
        channelBadge.textContent = 'Plataforma';
      } else {
        channelBadge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 text-slate-600 border border-slate-200';
        channelBadge.textContent = 'Canal previo';
      }
      headingGroup.appendChild(channelBadge);

      const dateTime = document.createElement('span');
      dateTime.className = 'text-[11px] font-semibold text-slate-500';
      dateTime.textContent = `${formatDateDisplay(fecha)} · ${attendanceTime}`;

      header.append(headingGroup, dateTime);
      card.appendChild(header);

      const advisor = document.createElement('div');
      const advisorLabel = document.createElement('p');
      advisorLabel.className = 'text-[10px] font-bold uppercase tracking-wider text-slate-400';
      advisorLabel.textContent = 'Asesor';
      const advisorName = document.createElement('p');
      advisorName.className = 'text-sm font-extrabold text-[#C8102E]';
      advisorName.textContent = asesor || 'No disponible';
      advisor.append(advisorLabel, advisorName);
      card.appendChild(advisor);

      const proceduresSection = document.createElement('div');
      const proceduresLabel = document.createElement('p');
      proceduresLabel.className = 'text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5';
      proceduresLabel.textContent = 'Atención recibida';
      const procedureTags = document.createElement('div');
      procedureTags.className = 'flex flex-wrap gap-1.5';
      const procedureNames = attendanceProcedures.length > 0 ? attendanceProcedures : ['Sin detalle registrado'];
      procedureNames.forEach((name) => {
        const tag = document.createElement('span');
        tag.className = 'px-2 py-1 rounded-lg bg-[#FDF2F4] border border-red-100 text-[10px] font-bold text-[#C8102E]';
        tag.textContent = name;
        procedureTags.appendChild(tag);
      });
      proceduresSection.append(proceduresLabel, procedureTags);
      card.appendChild(proceduresSection);

      const observation = document.createElement('div');
      observation.className = 'rounded-lg bg-orange-50/80 px-2.5 py-2';
      const observationLabel = document.createElement('p');
      observationLabel.className = 'text-[10px] font-bold uppercase tracking-wider text-orange-700';
      observationLabel.textContent = 'Observación';
      const observationText = document.createElement('p');
      observationText.className = 'text-xs text-slate-600 mt-0.5 break-words';
      observationText.textContent = observaciones || '-';
      observation.append(observationLabel, observationText);
      card.appendChild(observation);

      return card;
    }

    function setStudentLookupSpinner(visible) {
      const spinner = document.getElementById('student-lookup-spinner');
      if (spinner) spinner.classList.toggle('hidden', !visible);
    }

    async function showLatestStudentAttendance(studentCode, matches, requestId) {
      const alertBox = document.getElementById('repeat-alert-box');
      const latestAttendance = document.getElementById('repeat-alert-history');
      const hasLocalMatches = matches.length > 0;
      const cached = state.studentSummaryCache.get(studentCode);
      const isCachedFresh = cached && (Date.now() - cached.cachedAt) < 60000;
      if (!isCachedFresh) setStudentLookupSpinner(true);

      try {
        const latest = await getStudentAttendanceSummary(studentCode);
        if (
          requestId !== state.latestAttendanceRequestId
          || document.getElementById('entry-registro').value.trim() !== studentCode
          || !state.currentUser
        ) return;

        if (!latest.found) {
          if (!hasLocalMatches) alertBox.classList.add('hidden');
          return;
        }

        const selectedDate = document.getElementById('entry-fecha').value || getTodayISO();
        const isToday = latest.fecha === selectedDate;
        const detailedCard = buildDetailedAttendanceCard({
          headingText: 'Última atención en SAE',
          fecha: latest.fecha,
          createdAtMillis: latest.createdAtMillis,
          asesor: latest.asesor,
          canalAtencion: latest.canalAtencion,
          tramites: latest.tramites,
          observaciones: latest.observaciones
        });

        alertBox.classList.remove('hidden');
        document.getElementById('repeat-alert-badge').textContent =
          isToday ? '¡Atendido HOY!' : 'Última atención';
        let monthCount = matches.length;
        try {
          const timelineSnapshot = await getDocs(getStudentTimelineCollectionRef(studentCode));
          monthCount = 0;
          timelineSnapshot.forEach((recordSnapshot) => {
            if ((recordSnapshot.data().fecha || '').slice(0, 7) === selectedDate.slice(0, 7)) monthCount++;
          });
        } catch (error) {
          console.warn('No se pudo obtener el total mensual global del estudiante:', error);
        }
        if (requestId !== state.latestAttendanceRequestId) return;
        document.getElementById('repeat-alert-summary').textContent =
          `Última atención registrada el ${formatDateDisplay(latest.fecha)} por ${latest.asesor}. ${monthCount} atención(es) en ${formatMonthName(selectedDate.slice(0, 7))}.`;
        latestAttendance.replaceChildren(detailedCard);
        const timelineButton = document.createElement('button');
        timelineButton.type = 'button';
        timelineButton.className = 'mt-3 px-3 py-2 rounded-xl bg-white border border-orange-300 text-orange-900 text-xs font-bold hover:bg-orange-100 transition';
        timelineButton.textContent = 'Ver Expediente Cronológico SAE';
        timelineButton.addEventListener('click', () => window.openStudentTimelineModal?.(studentCode));
        latestAttendance.appendChild(timelineButton);
      } catch (error) {
        console.error('Error al consultar el resumen de última atención:', error);
        if (requestId !== state.latestAttendanceRequestId) return;
        if (!hasLocalMatches) alertBox.classList.add('hidden');
        showToast(
          `No se pudo consultar la última atención${error?.code ? ` (${error.code})` : ''}${error?.message ? `: ${error.message}` : '.'}`,
          'error'
        );
      } finally {
        if (requestId === state.latestAttendanceRequestId) {
          setStudentLookupSpinner(false);
        }
      }
    }
    // Detección instantánea usando los registros disponibles para la sesión actual.
    window.handleStudentCodeInput = function (rawVal) {
      const requestId = ++state.latestAttendanceRequestId;
      const input = document.getElementById('entry-registro');
      const clean = normalizeStudentCodeInput(rawVal);
      input.value = clean;
      document.getElementById('registro-char-counter').textContent = `${clean.length}/6`;
      renderLinkedStudentNotes(clean);

      clearTimeout(state.studentLookupTimer);
      setStudentLookupSpinner(false);

      const alertBox = document.getElementById('repeat-alert-box');
      if (!isValidStudentCode(clean)) {
        alertBox.classList.add('hidden');
        return;
      }

      const selectedDate = document.getElementById('entry-fecha').value || getTodayISO();
      const targetMonth = selectedDate.slice(0, 7);
     const matches = state.records.filter(
        (r) => r.registro === clean && r.mesAnio === targetMonth
      );

      if (matches.length === 0) {
     if (state.currentUser) {
          state.studentLookupTimer = setTimeout(() => {
            showLatestStudentAttendance(clean, matches, requestId);
          }, 300);
          return;
        }
        alertBox.classList.add('hidden');
        return;
      }

      const todayMatches = matches.filter((r) => r.fecha === selectedDate);
      const latestMatch = [...matches].sort((a, b) => {
        const aTimestamp = a.createdAt || Date.parse(`${a.fecha}T00:00:00Z`) || 0;
        const bTimestamp = b.createdAt || Date.parse(`${b.fecha}T00:00:00Z`) || 0;
        return bTimestamp - aTimestamp;
      })[0];
      alertBox.classList.remove('hidden');

      document.getElementById('repeat-alert-badge').textContent =
        todayMatches.length > 0 ? '¡Atendido HOY!' : 'Última atención';

      document.getElementById('repeat-alert-summary').textContent =
        `${matches.length} atención(es) registrada(s) este mes. Consultando el total global...`;
      getDocs(getStudentTimelineCollectionRef(clean)).then((snapshot) => {
        if (requestId !== state.latestAttendanceRequestId) return;
        let monthCount = 0;
        snapshot.forEach((recordSnapshot) => {
          if ((recordSnapshot.data().fecha || '').slice(0, 7) === targetMonth) monthCount++;
        });
        document.getElementById('repeat-alert-summary').textContent =
          `${monthCount} atención(es) recibida(s) en ${formatMonthName(targetMonth)}. Consultando la última atención global...`;
      }).catch((error) => console.warn('No se pudo obtener el total mensual global del estudiante:', error));

      const latestAttendance = document.getElementById('repeat-alert-history');
   latestAttendance.replaceChildren(
        buildDetailedAttendanceCard({
          headingText: 'Última atención',
          fecha: latestMatch.fecha,
          createdAtMillis: latestMatch.createdAt,
          asesor: latestMatch.asesor,
          canalAtencion: latestMatch.canalAtencion,
          tramites: latestMatch.tramites,
          observaciones: latestMatch.observaciones
        })
      );
      const timelineButton = document.createElement('button');
      timelineButton.type = 'button';
      timelineButton.className = 'mt-3 px-3 py-2 rounded-xl bg-white border border-orange-300 text-orange-900 text-xs font-bold hover:bg-orange-100 transition';
      timelineButton.textContent = 'Ver Expediente Cronológico SAE';
      timelineButton.addEventListener('click', () => window.openStudentTimelineModal?.(clean));
      latestAttendance.appendChild(timelineButton);

     if (state.currentUser) {
        state.studentLookupTimer = setTimeout(() => {
          showLatestStudentAttendance(clean, matches, requestId);
        }, 300);
      }
    };



    window.handleSaveRecord = async function (e) {
      e.preventDefault();
      const registroInput = document.getElementById('entry-registro');
      const registro = normalizeStudentCodeInput(registroInput.value);
      registroInput.value = registro;
      const fecha = state.currentUser?.role === 'Administrador'
        ? document.getElementById('entry-fecha').value || getTodayISO()
        : getTodayISO();
      const observaciones = document.getElementById('entry-observaciones').value.trim().toUpperCase();

      if (!isValidStudentCode(registro)) {
        showToast('Ingrese un código de 4 a 6 dígitos o cinco dígitos seguidos de A.', 'error');
        registroInput.focus();
        return;
      }

    if (state.selectedProcedures.size === 0) {
        showToast('Marque al menos un trámite solicitado con (X).', 'error');
        return;
      }

      const hasCongelamiento = state.selectedProcedures.has('congelamiento');
      if (hasCongelamiento && !['GRATIS', '300', '500'].includes(state.congelamientoFee)) {
        showToast('Seleccione si el congelamiento es Retiro Gratis, 300 Bs o 500 Bs.', 'error');
        return;
      }

      const congelamientoDetalle = hasCongelamiento
        ? {
            cartaRecepcionada: Boolean(document.getElementById('cong-carta-check')?.checked),
            tipoArancel: state.congelamientoFee,
            montoBs: state.congelamientoFee === '300' ? 300 : state.congelamientoFee === '500' ? 500 : 0
          }
        : null;

      const tramitesObj = {};
    PROCEDURES.forEach((p) => {
      tramitesObj[p.key] = canUserAccessProcedure(p) && state.selectedProcedures.has(p.key);
    });

      const mesAnio = fecha.slice(0, 7);
      const advisorName = state.currentUser?.name || 'Oscar Vargas';

      // Detectar posible duplicado accidental (< 2 minutos con mismos trámites y canal)
      const nowMs = Date.now();
      const recentDuplicate = state.records.find((r) => {
        if (r.registro !== registro || r.fecha !== fecha) return false;
        if (r.asesorUid && r.asesorUid !== state.currentUser?.uid) return false;
        if ((r.canalAtencion || 'plataforma') !== state.channelAtencion) return false;
        if (!r.createdAt || (nowMs - r.createdAt) > 120000) return false;
        return PROCEDURES.every((p) => Boolean(r.tramites?.[p.key]) === Boolean(tramitesObj[p.key]));
      });

      if (recentDuplicate && !e.__confirmedDuplicate) {
        const secsAgo = Math.max(1, Math.round((nowMs - recentDuplicate.createdAt) / 1000));
        const chosenNames = PROCEDURES.filter((p) => tramitesObj[p.key]).map((p) => p.label).join(', ');
        openConfirmModal(
          'Posible Registro Duplicado',
          `Ya registraste al estudiante ${registro} hace ${secsAgo} segundo(s) con exactamente los mismos trámites (${chosenNames}). ¿Deseas guardarlo nuevamente?`,
          () => window.handleSaveRecord({ preventDefault() {}, __confirmedDuplicate: true })
        );
        return;
      }

      const newPayload = {
        fecha,
        mesAnio,
        registro,
        tramites: tramitesObj,
        congelamientoDetalle,
        observaciones: observaciones || 'INFORMACION',
        asesor: advisorName,
        asesorUid: state.currentUser.uid,
        canalAtencion: state.channelAtencion,
        createdAt: Date.now(),
        createdAtServer: serverTimestamp()
      };

      const saveButton = document.querySelector('#fast-entry-form button[type="submit"]');
      if (!state.firebase.db || !state.firebase.auth?.currentUser) {
        showToast('Inicie sesión en Firebase antes de guardar. El formulario se conserva.', 'error');
        return;
      }

      saveButton.disabled = true;
      try {
        const colRef = collection(state.firebase.db, 'artifacts', appId, 'public', 'data', 'atenciones');
        const recordRef = doc(colRef);
        const batch = writeBatch(state.firebase.db);
        batch.set(recordRef, newPayload);
        batch.set(
          getStudentTimelineRecordRef(registro, recordRef.id),
          createStudentTimelineRecordData({ ...newPayload, id: recordRef.id })
        );
       batch.set(
      getAdvisorLatestAttendanceSummaryRef(registro),
      createAdvisorAttendanceSummaryData(registro, {
        ...newPayload,
        id: recordRef.id
      })
    );
 const writePromise = batch.commit();
        state.studentSummaryCache.delete(registro);
        const queuedRecord = { id: recordRef.id, ...newPayload, pendingSync: true };

        state.records = [queuedRecord, ...state.records.filter((record) => record.id !== recordRef.id)];
        state.firebase.pendingWrites = state.records.filter((record) => record.pendingSync).length;
        updateFirebaseStatusUI(state.firebase.connected, state.firebase.app?.options.projectId, true);
        refreshAllViews();

        const chosenNames = PROCEDURES.filter((p) => tramitesObj[p.key]).map((p) => p.short).join(', ');
        document.getElementById('quick-stat-last-code').textContent = registro;
        document.getElementById('quick-stat-last-proc').textContent = chosenNames;
        resetFastForm();
        saveButton.disabled = false;
        showToast('Registro guardado en este dispositivo; sincronización con Firebase pendiente.', 'info');

        writePromise.then(() => {
          state.records = state.records.map((record) =>
            record.id === recordRef.id ? { ...record, pendingSync: false } : record
          );
          state.firebase.pendingWrites = state.records.filter((record) => record.pendingSync).length;
          updateFirebaseStatusUI(state.firebase.connected, state.firebase.app?.options.projectId, true);
          refreshAllViews();
          showToast(`Registro ${registro} sincronizado con Firebase.`, 'success');
        }).catch((err) => {
          console.error('Error guardando en Firestore:', err);
          state.records = state.records.filter((record) => record.id !== recordRef.id);
          state.firebase.pendingWrites = state.records.filter((record) => record.pendingSync).length;
          updateFirebaseStatusUI(state.firebase.connected, state.firebase.app?.options.projectId, true);
          refreshAllViews();
          const errorCode = err?.code || 'error-desconocido';
          const message = err?.code === 'permission-denied'
            ? 'Firestore rechazó el registro por permisos. Revise las reglas de escritura.'
            : `Firebase no pudo guardar el registro (${errorCode}). Revise la conexión e inténtelo de nuevo.`;
          if (
            !document.getElementById('entry-registro').value.trim() &&
            state.selectedProcedures.size === 0
          ) {
            document.getElementById('entry-registro').value = registro;
            document.getElementById('entry-observaciones').value = observaciones;
            state.selectedProcedures = new Set(
              PROCEDURES.filter((procedure) => tramitesObj[procedure.key]).map((procedure) => procedure.key)
            );
            renderProcedureButtons();
          }
          showToast(message, 'error');
        });
      } catch (err) {
        console.error('Error preparando el registro para Firestore:', err);
        saveButton.disabled = false;
        showToast(`No se pudo poner el registro en cola (${err?.code || 'error-desconocido'}).`, 'error');
      }
    };

    window.resetFastForm = function () {
      document.getElementById('entry-registro').value = '';
      document.getElementById('registro-char-counter').textContent = '0/6';
      document.getElementById('entry-observaciones').value = '';
      document.getElementById('repeat-alert-box').classList.add('hidden');
      renderLinkedStudentNotes('');
      state.selectedProcedures.clear();
      state.congelamientoFee = '';
      const congCheck = document.getElementById('cong-carta-check');
      if (congCheck) congCheck.checked = false;
      renderProcedureButtons();
      updateCongelamientoSubpanelUI();
      document.getElementById('entry-registro').focus();
    };

    // Atajos de teclado rápidos cuando no se está escribiendo en un input de texto
    document.addEventListener('keydown', (e) => {
      if (!state.currentUser || state.activeTab !== 'registro') return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

      const key = e.key.toUpperCase();
    const matchedProc = getAllowedProceduresForCurrentUser().find((p) => p.hotkey === key);
    if (matchedProc) {
        e.preventDefault();
        toggleProcedure(matchedProc.key);
      }
    });

    // =========================================================================
    // 7. CÁLCULO DE RE-CONSULTAS Y RENDERIZADO DE VISTA RÁPIDA DE HOY
    // =========================================================================

    window.setTodayFeedChannelFilter = function (channel) {
      state.todayFeedChannelFilter = ['plataforma', 'wati'].includes(channel) ? channel : 'ALL';
      renderTodayFeed();
    };

    window.handleTodayFeedSearch = function (rawVal) {
      let val = String(rawVal || '').trim();
      if (/^0+[0-9]{4,6}A?$/i.test(val)) {
        val = val.toUpperCase().replace(/^0+/, '');
        const inp = document.getElementById('today-feed-search');
        if (inp) inp.value = val;
      }
      state.todayFeedSearch = val.toLowerCase();
      renderTodayFeed();
    };

    window.clearTodayFeedFilters = function () {
      state.todayFeedChannelFilter = 'ALL';
      state.todayFeedSearch = '';
      const inp = document.getElementById('today-feed-search');
      if (inp) inp.value = '';
      renderTodayFeed();
    };

    function updateTodayChannelPillsUI(allCount, platCount, watiCount) {
      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setTxt('today-count-all', allCount);
      setTxt('today-count-plat', platCount);
      setTxt('today-count-wati', watiCount);

      const active = state.todayFeedChannelFilter || 'ALL';
      const btnAll = document.getElementById('today-filter-btn-ALL');
      const btnPlat = document.getElementById('today-filter-btn-plataforma');
      const btnWati = document.getElementById('today-filter-btn-wati');

      if (btnAll) {
        btnAll.className = active === 'ALL'
          ? 'px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-slate-800 text-white shadow-sm transition'
          : 'px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-slate-100 text-slate-600 hover:bg-slate-200 transition';
      }
      if (btnPlat) {
        btnPlat.className = active === 'plataforma'
          ? 'px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#C8102E] text-white shadow-sm transition'
          : 'px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#FDF2F4] text-[#C8102E] border border-red-200 hover:bg-red-100 transition';
      }
      if (btnWati) {
        btnWati.className = active === 'wati'
          ? 'px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-emerald-600 text-white shadow-sm transition'
          : 'px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition';
      }
    }
function animateCounter(el, targetValue) {
      if (!el) return;
      const target = Number(targetValue) || 0;
      const current = parseInt(String(el.textContent).replace(/\D/g, ''), 10) || 0;
      if (current === target || Math.abs(target - current) > 3000) {
        el.textContent = target.toLocaleString('es-BO');
        return;
      }
      const duration = 260;
      const start = performance.now();
      function step(now) {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const val = Math.round(current + (target - current) * eased);
        el.textContent = val.toLocaleString('es-BO');
        if (progress < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    function renderTodayFeed() {
      if (!document.getElementById('today-feed-container') || !document.getElementById('entry-fecha')) return;
      const todayISO = document.getElementById('entry-fecha').value || getTodayISO();
      const currentMonth = todayISO.slice(0, 7);
      const advisorName = state.currentUser?.name || '';
      const isSupervisor = state.currentUser?.role === 'Supervisor';
      const isAdmin = state.currentUser?.role === 'Administrador';
      const canDeleteRecords = state.currentUser?.role === 'Administrador';

      const displayRecords = state.records.filter(
        (r) => isSupervisor || (
          r.asesorUid
            ? r.asesorUid === state.currentUser?.uid
            : r.asesor === advisorName
        )
      );
      const monthCounts = getStudentMonthCounts(displayRecords);
      const todayRecords = displayRecords.filter((r) => r.fecha === todayISO);

      const watiToday = todayRecords.filter((r) => r.canalAtencion === 'wati').length;
      const platToday = todayRecords.length - watiToday;
      updateTodayChannelPillsUI(todayRecords.length, platToday, watiToday);

      const channelFilter = state.todayFeedChannelFilter || 'ALL';
      const searchFilter = state.todayFeedSearch || '';
      const hasActiveFeedFilter = channelFilter !== 'ALL' || Boolean(searchFilter);

      const clearBtn = document.getElementById('today-feed-clear-btn');
      if (clearBtn) clearBtn.classList.toggle('hidden', !hasActiveFeedFilter);

      const filteredToday = todayRecords.filter((rec) => {
        if (channelFilter !== 'ALL' && (rec.canalAtencion || 'plataforma') !== channelFilter) return false;
        if (searchFilter) {
          const matchCode = rec.registro.toLowerCase().includes(searchFilter);
          const matchObs = (rec.observaciones || '').toLowerCase().includes(searchFilter);
          if (!matchCode && !matchObs) return false;
        }
        return true;
      });

      document.getElementById('today-feed-subtitle').textContent = hasActiveFeedFilter
        ? `${formatDateDisplay(todayISO)} • Mostrando ${filteredToday.length} de ${todayRecords.length} atenciones`
        : `${formatDateDisplay(todayISO)} • ${todayRecords.length} atenciones registradas`;

      const container = document.getElementById('today-feed-container');
      if (filteredToday.length === 0) {
        container.innerHTML = `
          <div class="p-10 text-center">
            <p class="text-sm font-bold text-slate-600">${
              hasActiveFeedFilter
                ? 'Ningún registro de hoy coincide con el filtro'
                : 'Aún no hay registros en esta fecha'
            }</p>
            <p class="text-xs text-slate-400 mt-1">${
              hasActiveFeedFilter
                ? 'Pruebe con otro código o pulse ✕ para mostrar todos los de hoy.'
                : 'Complete el formulario de la izquierda para comenzar.'
            }</p>
          </div>
        `;
      } else {
        const listToRender = hasActiveFeedFilter ? filteredToday : filteredToday.slice(0, 40);
        container.innerHTML = listToRender.map((rec) => {
          const isRepeat = (monthCounts.get(`${rec.mesAnio}|${rec.registro}`) || 0) > 1;
          const activeLabels = PROCEDURES.filter((p) => rec.tramites?.[p.key]).map((p) => p.short);
          return `
            <div class="p-3.5 hover:bg-slate-50 transition flex items-center justify-between gap-3">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-2.5 py-0.5 rounded-lg text-xs font-black tracking-wide ${
                    isRepeat
                      ? 'bg-orange-100 text-orange-900 border border-orange-300'
                      : 'bg-slate-100 text-slate-800'
                  }">${escapeHtml(rec.registro)}</span>
                  ${isRepeat ? '<span class="text-[10px] font-extrabold text-orange-600 uppercase">Re-consulta</span>' : ''}
                  ${rec.pendingSync ? '<span class="text-[10px] font-extrabold text-amber-700 uppercase">Pendiente</span>' : ''}
                  <span class="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase ${
                    rec.canalAtencion === 'wati'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-[#C8102E]'
                  }">${rec.canalAtencion === 'wati' ? 'WATI' : 'Plataforma'}</span>
                  <span class="text-[11px] text-slate-400 truncate">• ${escapeHtml(rec.observaciones || '-')}</span>
                </div>
                <div class="flex flex-wrap gap-1 mt-1.5">
                  ${activeLabels.map((lbl) => `
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#FDF2F4] text-[#C8102E] border border-red-100">X ${lbl}</span>
                  `).join('')}
                </div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-record-action="edit" data-record-id="${escapeHtml(rec.id)}" title="Editar" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                </button>
                ${canDeleteRecords ? `<button type="button" data-record-action="delete" data-record-id="${escapeHtml(rec.id)}" data-record-code="${escapeHtml(rec.registro)}" title="Eliminar" class="p-1.5 rounded-lg text-slate-400 hover:text-[#C8102E] hover:bg-red-50">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                </button>` : ''}
              </div>
            </div>
          `;
        }).join('');
        bindRecordActionHandlers(container);
      }

     // Actualizar tarjetas superiores de Registro Rápido (Meta Diaria = 150)
      const advisorMonthRecords = displayRecords.filter((r) => r.mesAnio === currentMonth);
      const dailyGoalTarget = 150;
      const dailyPct = Math.min(100, Math.round((todayRecords.length / dailyGoalTarget) * 100));

      let repeatRowsCount = 0;
      advisorMonthRecords.forEach((r) => {
        if ((monthCounts.get(`${r.mesAnio}|${r.registro}`) || 0) > 1) repeatRowsCount++;
      });

      animateCounter(document.getElementById('quick-stat-today'), todayRecords.length);
      const dailyPctEl = document.getElementById('quick-stat-daily-pct');
      const dailyBarEl = document.getElementById('quick-stat-daily-bar');
      if (dailyPctEl) dailyPctEl.textContent = `${dailyPct}%`;
      if (dailyBarEl) dailyBarEl.style.width = `${dailyPct}%`;
      animateCounter(document.getElementById('quick-stat-repeats'), repeatRowsCount);
    }

    // =========================================================================

window.SAERegistro = Object.freeze({
  renderProcedureButtons,
  renderQuickObsTags,
  renderTodayFeed,
  handleStudentCodeInput: window.handleStudentCodeInput,
  initializeAdvisorNotes: window.initializeAdvisorNotes,
  destroyAdvisorNotes: window.destroyAdvisorNotes
});
