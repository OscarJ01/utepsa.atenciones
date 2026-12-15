import { initializeApp, deleteApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getDocsFromCache,
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  limit,
  documentId,
  orderBy,
  startAfter,
  writeBatch,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

    // =========================================================================
    // 1. CONSTANTES INSTITUCIONALES Y CATÁLOGO EXACTO DEL EXCEL UTEPSA
    // =========================================================================
    const PROCEDURES = [
      { key: 'pensum', label: 'PENSUM', short: 'PENSUM', hotkey: '1', specialOnly: true },
      { key: 'programacion', label: 'PROGRAMACION', short: 'PROGR.', hotkey: '2', specialOnly: false },
      { key: 'confirmacion', label: 'CONFIRMACION', short: 'CONFIR.', hotkey: '3', specialOnly: false },
      { key: 'plan_pago', label: 'PLAN DE PAGO', short: 'PLAN PAGO', hotkey: '4', specialOnly: false },
     { key: 'recargo', label: 'RECARGO', short: 'RECARGO', hotkey: '5', specialOnly: true },
      { key: 'congelamiento', label: 'RETIRO / CONGELAMIENTO', short: 'RET./CONG.', hotkey: '6', specialOnly: false },
      { key: 'pro_forma', label: 'PRO-FORMA', short: 'PRO-FORMA', hotkey: '7', specialOnly: true },
      { key: 'abonos', label: 'ABONOS', short: 'ABONOS', hotkey: '8', specialOnly: true },
      { key: 'informacion', label: 'INFORMACION', short: 'INFORM.', hotkey: '9', specialOnly: false },
      { key: 'reingresante', label: 'REINGRESANTE', short: 'REINGR.', hotkey: '0', specialOnly: false },
      { key: 'ex_grado', label: 'EX. DE GRADO / TESIS', short: 'EX. GRADO', hotkey: 'Q', specialOnly: false },
      { key: 'cambio_materia', label: 'CAMBIO DE MATERIA', short: 'CAMB. MAT.', hotkey: 'W', specialOnly: false },
    ];

    function isAdvisorRole(role = state.currentUser?.role) {
      return role === 'Asesor' || role === 'Asesor Especial';
    }

    function canUserAccessProcedure(proc, role = state.currentUser?.role) {
      if (!proc?.specialOnly) return true;
      return role === 'Administrador' || role === 'Asesor Especial';
    }

    function getAllowedProceduresForCurrentUser() {
      return PROCEDURES.filter((proc) => canUserAccessProcedure(proc));
    }

    const QUICK_MODULE_TAGS = ['MOD 0', 'MOD 1', 'MOD 2', 'MOD 3', 'MOD 4', 'MOD 5'];

    const QUICK_OBS_TAGS = [
      { label: 'OFERTA', value: 'OFERTA', type: 'tramite' },
      { label: 'IMP. BOLETA', value: 'IMPRESION DE BOLETA', type: 'tramite' },
      { label: 'VINC. CONTRATO', value: 'VINCULACION DE CONTRATO', type: 'tramite' },
      { label: 'CARTA PLAZO', value: 'CARTA FUERA DE PLAZO', type: 'tramite' },
      { label: 'DEUDAS', value: 'DEUDAS', type: 'tramite' },
      { label: 'HIST. NOTAS', value: 'HISTORIAL DE NOTAS', type: 'tramite' },
      { label: 'DEF. EXTERNA', value: 'DEFENSA EXTERNA', type: 'tramite' },
      { label: 'INFORMACION', value: 'INFORMACION', type: 'tramite' },
      { label: 'DERIV. REGISTRO', value: 'DERIVACION A REGISTRO', type: 'derivacion' },
      { label: 'DERIV. CAJA', value: 'DERIVACION A CAJA', type: 'derivacion' }
    ];

    const MONTH_NAMES_ES = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];

    // Identificador de App para rutas estrictas de Firestore
    const FIREBASE_CONFIG = {
      apiKey: "AIzaSyCZYmxKIiXXYb-iAm7o-jiPbJ9RX1e3VBg",
      authDomain: "portalsaeutepsa.firebaseapp.com",
      projectId: "portalsaeutepsa",
      storageBucket: "portalsaeutepsa.firebasestorage.app",
      messagingSenderId: "448731681018",
      appId: "1:448731681018:web:42b72099bfa63eddda3943"
    };
    // Mantener el espacio de datos original al usar el proyecto Firebase nuevo.
    const appId = 'utepsa-sae-atencion';
    const INITIAL_ADMIN_EMAIL = 'oscarjunior0327@gmail.com';
    const CHANNEL_MODE_STORAGE_KEY_PREFIX = 'utepsa-sae-channel-mode:';

    function loadSavedChannelMode(uid) {
      try {
        return window.localStorage.getItem(`${CHANNEL_MODE_STORAGE_KEY_PREFIX}${uid}`) === 'wati'
          ? 'wati'
          : 'plataforma';
      } catch (error) {
        console.error('No se pudo recuperar el canal de atención guardado:', error);
        showToast('No se pudo recuperar el canal de atención anterior.', 'error');
        return 'plataforma';
      }
    }

    function saveChannelMode(uid, channel) {
      try {
        window.localStorage.setItem(`${CHANNEL_MODE_STORAGE_KEY_PREFIX}${uid}`, channel);
      } catch (error) {
        console.error('No se pudo guardar el canal de atención:', error);
        showToast('No se pudo guardar el canal de atención para la próxima actualización.', 'error');
      }
    }

    // =========================================================================
    // 2. ESTADO GLOBAL EN MEMORIA
    // =========================================================================
    const state = {
      currentUser: null,
      channelAtencion: 'plataforma',
      editChannelAtencion: 'plataforma',
      reportChannelFilter: 'ALL',
      todayFeedChannelFilter: 'ALL',
      todayFeedSearch: '',
     activeTab: document.body.dataset.page || 'registro',
      records: [], // Todos los registros sincronizados (Firestore o sesión activa)
      advisors: [],
     selectedProcedures: new Set(),
      editSelectedProcedures: new Set(),
      congelamientoFee: '',
      editCongelamientoFee: '',
      historyPage: 1,
     charts: {
        procedures: null,
        daily: null,
        advisors: null,
        hourly: null
      },
      reportSections: {
        kpis: true,
        tramites: true,
        diario: true,
        asesores: true,
        congelamientos: true
      },
      firebase: {
        app: null,
        auth: null,
        db: null,
        initialized: false,
        connected: false,
        pendingWrites: 0,
        unsubscribeSnapshot: null,
        unsubscribeAcademicNotices: null,
      },
      academicNotices: [],
      academicNoticesReady: false,
      latestAttendanceLookup: { key: '', promise: null },
      latestAttendanceRequestId: 0,
      loadedMonths: new Set(),
      loadingMonths: new Set(),
      dismissedMonthPrompts: new Set(),
      studentSummaryCache: new Map(),
      studentLookupTimer: null,
      activeDateISO: getTodayISO(),
      dateWatcherInterval: null
    };

   function normalizeStudentCodeInput(value) {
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

    function isValidStudentCode(value) {
      return /^(?:\d{4,6}|\d{5}A)$/.test(value);
    }

    // =========================================================================
    // 3. INICIALIZACIÓN Y GESTIÓN DE FIREBASE (REGLAS 1, 2 Y 3)
    // =========================================================================
    function finishInitialLoading() {
      document.getElementById('app-loading-screen')?.classList.add('hidden');
      if (state.currentUser) return;
      if (document.body.dataset.page !== 'login') {
        window.location.replace('../index.html');
        return;
      }
      document.getElementById('login-screen')?.classList.remove('hidden');
    }

    async function initFirebaseFromConfig(configObj) {
      try {
        if (!configObj || !configObj.apiKey || !configObj.projectId) {
          finishInitialLoading();
          return false;
        }

        // Limpiar suscripción previa si existía
        if (state.firebase.unsubscribeSnapshot) {
          state.firebase.unsubscribeSnapshot();
          state.firebase.unsubscribeSnapshot = null;
        }

        // Eliminar instancias previas si se reconfigura dinámicamente
        const existingApps = getApps();
        for (const existing of existingApps) {
          await deleteApp(existing);
        }

        const app = initializeApp(configObj);
        const auth = getAuth(app);
        const db = initializeFirestore(app, {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager()
          })
        });

        state.firebase.app = app;
        state.firebase.auth = auth;
        state.firebase.db = db;
        state.firebase.initialized = true;
        state.firebase.connected = false;
        updateFirebaseStatusUI(false, configObj.projectId, true);

        await auth.authStateReady();

        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
          state.firebase.connected = false;
          updateFirebaseStatusUI(false, configObj.projectId, true);
        }

        if (auth.currentUser) {
          await completeAuthentication(auth.currentUser, auth.currentUser.email || '');
        }

        finishInitialLoading();
        return true;
      } catch (err) {
        console.error('Error al inicializar Firebase:', err);
        state.firebase.initialized = false;
        state.firebase.connected = false;
        updateFirebaseStatusUI(false);
        finishInitialLoading();
        const message = err?.code === 'auth/operation-not-allowed'
          ? 'Habilite el proveedor Correo/Contraseña en Authentication del proyecto Firebase.'
          : err?.code === 'auth/unauthorized-domain'
            ? 'Este dominio no está autorizado en Firebase Authentication. Agregue localhost y 127.0.0.1 a Dominios autorizados.'
            : err?.code === 'unimplemented'
              ? 'Este navegador no permite guardar registros pendientes sin conexión.'
              : err?.code === 'failed-precondition'
                ? 'No se pudo habilitar el almacenamiento local de Firebase. Cierre otras pestañas de la aplicación e inténtelo de nuevo.'
                : `No se pudo inicializar Firebase${err?.code ? ` (${err.code})` : ''}${err?.message ? `: ${err.message}` : '. Consulte la consola para más detalles.'}`;
        showToast(message, 'error');
        return false;
      }
    }

    function mapFirestoreRecord(docSnap) {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        fecha: data.fecha || getTodayISO(),
        mesAnio: data.mesAnio || (data.fecha ? data.fecha.slice(0, 7) : getTodayISO().slice(0, 7)),
        registro: String(data.registro || '').trim(),
        tramites: data.tramites || {},
        congelamientoDetalle: data.congelamientoDetalle || null,
        observaciones: data.observaciones || '',
        asesor: data.asesor || 'Oscar Vargas',
        asesorUid: data.asesorUid || '',
        canalAtencion: data.canalAtencion === 'wati' ? 'wati' : 'plataforma',
        createdAt: Number.isFinite(data.createdAt) ? data.createdAt : 0,
        createdAtServer: data.createdAtServer || null,
        pendingSync: docSnap.metadata.hasPendingWrites
      };
    }

    function startFirestoreRealtimeSync() {
      if (!state.firebase.db || !state.firebase.auth?.currentUser) return;

      if (state.firebase.unsubscribeSnapshot) {
        state.firebase.unsubscribeSnapshot();
      }

      const todayISO = getTodayISO();

      const recordsRef = collection(state.firebase.db, 'artifacts', appId, 'public', 'data', 'atenciones');
      const colRef = isAdvisorRole()
        ? query(
            recordsRef,
            where('asesorUid', '==', state.currentUser.uid),
            where('fecha', '==', todayISO)
          )
        : query(recordsRef, where('fecha', '==', todayISO));

      state.firebase.unsubscribeSnapshot = onSnapshot(
        colRef,
        { includeMetadataChanges: true },
        (snapshot) => {
          const loadedToday = [];
          snapshot.forEach((docSnap) => {
            loadedToday.push(mapFirestoreRecord(docSnap));
          });

          const historicalRecords = state.records.filter((r) => r.fecha !== todayISO);
          const merged = [...loadedToday, ...historicalRecords];
          merged.sort((a, b) => {
            if (b.fecha !== a.fecha) return b.fecha.localeCompare(a.fecha);
            return (b.createdAt || 0) - (a.createdAt || 0);
          });

          state.records = merged;
          state.firebase.pendingWrites = merged.filter((record) => record.pendingSync).length;
          state.firebase.connected = !snapshot.metadata.fromCache;

          updateFirebaseStatusUI(
            state.firebase.connected,
            state.firebase.app?.options.projectId,
            true
          );
          refreshAllViews();
        },
        (error) => {
          console.error('Error en sincronización Firestore:', error);
          state.firebase.connected = false;
          updateFirebaseStatusUI(false, state.firebase.app?.options.projectId, true);
          const message = error?.code === 'permission-denied'
            ? 'Firestore denegó el acceso de lectura. Revise las reglas para la ruta de atenciones.'
            : `Error al sincronizar Firestore (${error?.code || 'error-desconocido'}).`;
          showToast(message, 'error');
        }
      );
    }

    function getRecentMonthsList(count = 12) {
      const now = new Date();
      let y = now.getFullYear();
      let m = now.getMonth() + 1;
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push(`${y}-${String(m).padStart(2, '0')}`);
        m--;
        if (m < 1) {
          m = 12;
          y--;
        }
      }
      return list;
    }

    function getMonthsBetweenDates(fromISO, toISO) {
      const endYM = (toISO || getTodayISO()).slice(0, 7);
      const startYM = (fromISO || getRecentMonthsList(12).slice(-1)[0] + '-01').slice(0, 7);
      if (startYM > endYM) return [];
      const result = [];
      let [y, m] = startYM.split('-').map(Number);
      const [endY, endM] = endYM.split('-').map(Number);
      while (y < endY || (y === endY && m <= endM)) {
        result.push(`${y}-${String(m).padStart(2, '0')}`);
        m++;
        if (m > 12) {
          m = 1;
          y++;
        }
      }
      return result;
    }

    async function ensureMonthsLoaded(monthsToLoad) {
      if (!state.firebase.db || !state.firebase.auth?.currentUser) return false;
      const missing = monthsToLoad.filter(
        (ym) => ym && !state.loadedMonths.has(ym) && !state.loadingMonths.has(ym)
      );
      if (missing.length === 0) return false;

      missing.forEach((ym) => state.loadingMonths.add(ym));
      try {
        const recordsRef = collection(state.firebase.db, 'artifacts', appId, 'public', 'data', 'atenciones');
        const fetchedAll = [];
        for (let i = 0; i < missing.length; i += 10) {
          const chunk = missing.slice(i, i + 10);
          const q = isAdvisorRole()
            ? query(recordsRef, where('asesorUid', '==', state.currentUser.uid), where('mesAnio', 'in', chunk))
            : query(recordsRef, where('mesAnio', 'in', chunk));
          const snap = await getDocs(q);
          snap.forEach((docSnap) => fetchedAll.push(mapFirestoreRecord(docSnap)));
        }

        const loadedSet = new Set(missing);
        const kept = state.records.filter((r) => !loadedSet.has(r.mesAnio));
        const merged = [...kept, ...fetchedAll];
        merged.sort((a, b) => {
          if (b.fecha !== a.fecha) return b.fecha.localeCompare(a.fecha);
          return (b.createdAt || 0) - (a.createdAt || 0);
        });

        state.records = merged;
        missing.forEach((ym) => state.loadedMonths.add(ym));
        persistLoadedMonths();
        const historyCount = state.records.length.toLocaleString('es-BO');
        document.getElementById('nav-count-badge').textContent = historyCount;
        document.getElementById('sidebar-history-count').textContent = historyCount;
        populateDynamicFilters();
        return true;
      } catch (err) {
        console.error('Error cargando meses anteriores:', err);
        showToast('No se pudieron cargar los registros de meses anteriores.', 'error');
        return false;
      } finally {
        missing.forEach((ym) => state.loadingMonths.delete(ym));
      }
    }

    function getLoadedMonthsStorageKey(uid = state.currentUser?.uid) {
      return uid ? `utepsa-sae-loaded-months:${uid}` : '';
    }

    function persistLoadedMonths() {
      const key = getLoadedMonthsStorageKey();
      if (!key) return;
      try {
        window.localStorage.setItem(key, JSON.stringify(Array.from(state.loadedMonths).sort()));
      } catch (error) {
        console.warn('No se pudieron guardar los meses consultados:', error);
      }
    }

    async function restoreLoadedMonthsFromCache(user) {
      const key = getLoadedMonthsStorageKey(user.uid);
      if (!key || !state.firebase.db) return;
      let savedMonths = [];
      try {
        const parsed = JSON.parse(window.localStorage.getItem(key) || '[]');
        savedMonths = Array.isArray(parsed) ? parsed.filter((month) => /^\d{4}-\d{2}$/.test(month)) : [];
      } catch (error) {
        console.warn('No se pudo recuperar la lista de meses consultados:', error);
      }
      if (savedMonths.length === 0) return;

      const recordsRef = collection(state.firebase.db, 'artifacts', appId, 'public', 'data', 'atenciones');
      const cachedRecords = [];
      const restoredMonths = [];
      for (let i = 0; i < savedMonths.length; i += 10) {
        const chunk = savedMonths.slice(i, i + 10);
        const cachedQuery = (user.role === 'Asesor' || user.role === 'Asesor Especial')
          ? query(recordsRef, where('asesorUid', '==', user.uid), where('mesAnio', 'in', chunk))
          : query(recordsRef, where('mesAnio', 'in', chunk));
        try {
          const snapshot = await getDocsFromCache(cachedQuery);
          snapshot.forEach((docSnapshot) => cachedRecords.push(mapFirestoreRecord(docSnapshot)));
          restoredMonths.push(...chunk);
        } catch (error) {
          console.warn('No se pudo restaurar un periodo desde la caché local:', error);
        }
      }

      state.records = cachedRecords;
      restoredMonths.forEach((month) => state.loadedMonths.add(month));
      if (cachedRecords.length > 0) {
        state.records.sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt || 0) - (a.createdAt || 0));
        populateDynamicFilters();
      }
    }

    function getAttendanceTimestampMillis(record) {
      if (typeof record.createdAtServer?.toMillis === 'function') {
        return record.createdAtServer.toMillis();
      }
      if (Number.isFinite(record.createdAt) && record.createdAt > 0) return record.createdAt;
      return /^\d{4}-\d{2}-\d{2}$/.test(record.fecha || '')
        ? Date.parse(`${record.fecha}T00:00:00Z`)
        : 0;
    }

    function toAttendanceTimestamp(record) {
      if (typeof record.createdAtServer?.toMillis === 'function') return record.createdAtServer;
      return Timestamp.fromMillis(getAttendanceTimestampMillis(record));
    }

    function getAdvisorLatestAttendanceSummaryRef(studentCode) {
      return doc(
        state.firebase.db,
        'artifacts',
        appId,
        'public',
        'data',
        'ultimaAtencionAsesores',
        studentCode
      );
    }

    function getStudentTimelineCollectionRef(studentCode) {
      return collection(
        state.firebase.db,
        'artifacts',
        appId,
        'public',
        'data',
        'expedientes',
        studentCode,
        'atenciones'
      );
    }

    function getStudentTimelineRecordRef(studentCode, recordId) {
      return doc(getStudentTimelineCollectionRef(studentCode), recordId);
    }

    function createStudentTimelineRecordData(record) {
      return {
        registro: String(record.registro || '').trim(),
        asesor: record.asesor || 'Oscar Vargas',
        asesorUid: record.asesorUid || '',
        fecha: record.fecha || getTodayISO(),
        tramites: record.tramites && typeof record.tramites === 'object' && !Array.isArray(record.tramites)
          ? record.tramites
          : {},
        observaciones: typeof record.observaciones === 'string' ? record.observaciones : '',
        canalAtencion: record.canalAtencion === 'wati' ? 'wati' : 'plataforma',
        createdAt: Number.isFinite(record.createdAt) ? record.createdAt : 0,
        createdAtServer: record.createdAtServer || null
      };
    }

    function createAdvisorAttendanceSummaryData(studentCode, record) {
      const summary = {
        registro: studentCode,
        asesor: record.asesor,
        fecha: record.fecha,
        createdAtServer: record.createdAtServer || toAttendanceTimestamp(record),
        recordId: record.id
      };

      if (record.canalAtencion === 'wati' || record.canalAtencion === 'plataforma') {
        summary.canalAtencion = record.canalAtencion;
      }
      if (record.tramites && typeof record.tramites === 'object' && !Array.isArray(record.tramites)) {
        summary.tramites = record.tramites;
      }
      if (typeof record.observaciones === 'string') {
        summary.observaciones = record.observaciones;
      }

      return summary;
    }

    function hasCompleteAttendanceDetails(record) {
      return PROCEDURES.some((procedure) => Boolean(record?.tramites?.[procedure.key]))
        && typeof record?.observaciones === 'string'
        && record.observaciones.trim().length > 0;
    }

    async function backfillGlobalAttendanceSummaries() {
      const summariesRef = collection(
        state.firebase.db,
        'artifacts',
        appId,
        'public',
        'data',
        'ultimaAtencionAsesores'
      );
      const summariesSnapshot = await getDocs(summariesRef);
      const latestByStudent = new Map();
      let failedCount = 0;

      summariesSnapshot.forEach((summarySnapshot) => {
        const summary = summarySnapshot.data();
        const studentCode = String(summary.registro || '').trim();
        if (!isValidStudentCode(studentCode) || !summary.recordId) return;

        const timestamp = summary.createdAtServer?.toMillis?.() || 0;
        const current = latestByStudent.get(studentCode);
        const currentTimestamp = current?.data.createdAtServer?.toMillis?.() || 0;
        if (
          !current
          || timestamp > currentTimestamp
          || (timestamp === currentTimestamp && summary.recordId > current.data.recordId)
        ) {
          latestByStudent.set(studentCode, { id: summarySnapshot.id, data: summary });
        }
      });

      const summariesToWrite = [];
      const latestEntries = Array.from(latestByStudent.entries());
      for (let index = 0; index < latestEntries.length; index += 10) {
        const repairedSummaries = await Promise.all(
          latestEntries.slice(index, index + 10).map(async ([studentCode, latest]) => {
            try {
              let attendanceRecord = null;
              if (!hasCompleteAttendanceDetails(latest.data)) {
                const attendanceRef = doc(
                  state.firebase.db,
                  'artifacts',
                  appId,
                  'public',
                  'data',
                  'atenciones',
                  latest.data.recordId
                );
                const attendanceSnapshot = await getDoc(attendanceRef);
                if (attendanceSnapshot.exists()) attendanceRecord = attendanceSnapshot.data();
              }

              if (latest.id === studentCode && !attendanceRecord) return null;

              return {
                ref: getAdvisorLatestAttendanceSummaryRef(studentCode),
                data: createAdvisorAttendanceSummaryData(studentCode, {
                  ...latest.data,
                  ...(attendanceRecord || {}),
                  id: latest.data.recordId
                })
              };
            } catch (error) {
              failedCount += 1;
              console.error(`No se pudo recuperar el detalle de la atención ${studentCode}:`, error);
              return null;
            }
          })
        );
        summariesToWrite.push(...repairedSummaries.filter(Boolean));
      }

      let updatedCount = 0;
      for (let index = 0; index < summariesToWrite.length; index += 450) {
        const batchItems = summariesToWrite.slice(index, index + 450);
        const batch = writeBatch(state.firebase.db);
        batchItems.forEach(({ ref, data }) => batch.set(ref, data));
        try {
          await batch.commit();
          updatedCount += batchItems.length;
        } catch (batchError) {
          console.error('Falló un lote de resúmenes; se intentará guardar registro por registro:', batchError);
          for (const { ref, data } of batchItems) {
            try {
              await setDoc(ref, data);
              updatedCount += 1;
            } catch (error) {
              failedCount += 1;
              console.error(`No se pudo actualizar el resumen ${ref.id}:`, error);
            }
          }
        }
      }

      return { updatedCount, failedCount };
    }

    async function backfillStudentTimeline() {
      const recordsRef = collection(state.firebase.db, 'artifacts', appId, 'public', 'data', 'atenciones');
      let cursor = null;
      let updatedCount = 0;
      let failedCount = 0;

      while (true) {
        const pageQuery = cursor
          ? query(recordsRef, orderBy(documentId()), startAfter(cursor), limit(400))
          : query(recordsRef, orderBy(documentId()), limit(400));
        const page = await getDocs(pageQuery);
        if (page.empty) break;

        const projections = [];
        page.forEach((recordSnapshot) => {
          const record = mapFirestoreRecord(recordSnapshot);
          if (isValidStudentCode(record.registro)) {
            projections.push({
              ref: getStudentTimelineRecordRef(record.registro, record.id),
              data: createStudentTimelineRecordData(record)
            });
          }
        });

        if (projections.length > 0) {
          const batch = writeBatch(state.firebase.db);
          projections.forEach(({ ref, data }) => batch.set(ref, data));
          try {
            await batch.commit();
            updatedCount += projections.length;
          } catch (batchError) {
            console.error('Falló un lote de expedientes; se intentará guardar registro por registro:', batchError);
            for (const { ref, data } of projections) {
              try {
                await setDoc(ref, data);
                updatedCount += 1;
              } catch (error) {
                failedCount += 1;
                console.error(`No se pudo migrar la atención ${ref.id} al expediente:`, error);
              }
            }
          }
        }

        cursor = page.docs[page.docs.length - 1];
        if (page.size < 400) break;
      }

      return { updatedCount, failedCount };
    }

    function updateFirebaseStatusUI(isConnected, projectId = '', isReady = false) {
      const loginDot = document.getElementById('login-fb-dot');
      const loginText = document.getElementById('login-fb-text');
      const headerDot = document.getElementById('header-fb-dot');
      const headerText = document.getElementById('header-fb-text');
      const liveClass = 'w-2 h-2 rounded-full bg-emerald-500 animate-pulse';
      const readyClass = 'w-2 h-2 rounded-full bg-amber-500';
      let loginMessage = 'Sin conexión con Firebase';
      let headerMessage = 'Sin conexión';

      if (isConnected) {
        loginMessage = `Firebase Conectado (${projectId})`;
        headerMessage = state.firebase.pendingWrites > 0
          ? `Sincronizando (${state.firebase.pendingWrites})`
          : 'Firebase Live';
      } else if (isReady) {
        loginMessage = state.firebase.auth?.currentUser
          ? 'Firebase Auth conectado · Firestore pendiente'
          : 'Firebase listo';
        headerMessage = state.firebase.pendingWrites > 0
          ? `Sin conexión · ${state.firebase.pendingWrites} pendiente(s)`
          : state.firebase.auth?.currentUser ? 'Firestore pendiente' : 'Firebase listo';
      }

      if (loginDot) loginDot.className = isConnected ? liveClass : readyClass;
      if (loginText) loginText.textContent = loginMessage;
      if (headerDot) headerDot.className = isConnected ? liveClass : readyClass;
      if (headerText) headerText.textContent = headerMessage;
    }

    // =========================================================================
    // 4. AUTENTICACIÓN Y NAVEGACIÓN
    // =========================================================================
    async function completeAuthentication(authUser, emailFallback) {
      const email = String(authUser.email || emailFallback).trim().toLowerCase();
      const isInitialAdmin = email === INITIAL_ADMIN_EMAIL;
      let profile = {};

      try {
        const profileSnapshot = await getDoc(doc(state.firebase.db, 'usuarios', authUser.uid));
        if (profileSnapshot.exists()) {
          profile = profileSnapshot.data();
        }
      } catch (err) {
        console.error('Error leyendo el perfil del usuario:', err);
        showToast(`No se pudo cargar el perfil desde Firestore (${err?.code || 'error-desconocido'}).`, 'error');
        return;
      }

      if (profile.activo === false && !isInitialAdmin) {
        await signOut(state.firebase.auth);
        showToast('Su cuenta de asesor se encuentra desactivada. Contacte al Administrador SAE.', 'error');
        return;
      }

      const authEmail = String(authUser.email || emailFallback).trim().toLowerCase();
      const profileEmail = String(profile.email || (isInitialAdmin ? authEmail : '')).trim().toLowerCase();
     const isAdmin = isInitialAdmin
      || (profile.rol === 'Administrador' && profileEmail === authEmail);
    const isSpecialAdvisor = profile.rol === 'Asesor Especial' && profileEmail === authEmail;
    const isAdvisor = profile.rol === 'Asesor' && profileEmail === authEmail;
    const role = isAdmin
      ? 'Administrador'
      : isSpecialAdvisor
        ? 'Asesor Especial'
        : isAdvisor
          ? 'Asesor'
          : '';
    const name = String(profile.nombre || (isInitialAdmin ? 'Oscar Vargas' : '')).trim();
    const phone = String(profile.telefono || '').trim();

    if (!role || !name || profileEmail !== authEmail || (!isAdmin && !phone)) {
      if (!isInitialAdmin) {
        await signOut(state.firebase.auth);
      }
      showToast(
        isInitialAdmin
          ? 'El perfil del administrador no coincide con su cuenta de Firebase.'
          : 'No existe un perfil válido. Registre nombre, teléfono, correo y rol "Asesor", "Asesor Especial" o "Administrador" en Firestore.',
        'error'
      );
      return;
    }

      state.firebase.connected = false;
      state.records = [];
      state.loadedMonths.clear();
      state.currentUser = {
        uid: authUser.uid,
        name,
        email: authUser.email || emailFallback,
        phone,
        role
      };
      try {
        await restoreLoadedMonthsFromCache(state.currentUser);
      } catch (cacheError) {
        console.error('No se pudo restaurar la caché de historial; se continuará con la sesión en línea:', cacheError);
        state.loadedMonths.clear();
        state.records = [];
      }
      state.latestAttendanceLookup = { key: '', promise: null };
      state.latestAttendanceRequestId += 1;
      updateFirebaseStatusUI(false, state.firebase.app?.options.projectId, true);
      enterApplication({
        uid: authUser.uid,
        name,
        email: authUser.email || emailFallback,
        phone,
        role
      });
      if (document.body.dataset.page !== 'login') {
        startFirestoreRealtimeSync();
      }
    }


    function enterApplication(user) {
      state.currentUser = user;
      if (document.body.dataset.page === 'login') {
        window.location.replace('./pages/registro.html');
        return;
      }
      const appShell = document.getElementById('app-shell');
      if (!appShell) {
        console.error('No se encontró el contenedor de la página de Registro.');
        window.location.replace('../index.html');
        return;
      }
      state.channelAtencion = loadSavedChannelMode(user.uid);
      updateChannelModeUI();
      if (document.getElementById('view-reportes')) {
        if (!window.SAEReports) throw new Error('The Reports module is not loaded.');
        window.SAEReports.updateReportAdvisorsHeading();
      }
      document.getElementById('login-screen')?.classList.add('hidden');
      appShell.classList.remove('hidden');
      appShell.classList.add('flex');

      // Actualizar cabecera de usuario
      document.getElementById('header-user-name').textContent = user.name;
      document.getElementById('header-user-role').textContent = `${user.role} SAE`;
      const initials = user.name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase();
      document.getElementById('user-avatar-initials').textContent = initials || 'US';
      document.getElementById('sidebar-user-name').textContent = user.name;
      document.getElementById('sidebar-user-role').textContent = `${user.role} SAE`;
      document.getElementById('sidebar-user-initials').textContent = initials || 'US';

      const entryDateInput = document.getElementById('entry-fecha');
      if (entryDateInput) {
        const today = getTodayISO();
        entryDateInput.value = today;
        const canEditAttendanceDate = user.role === 'Administrador';
        setDateFieldEditable(entryDateInput, canEditAttendanceDate);
        const dateHelp = document.getElementById('entry-fecha-help');
        if (dateHelp) {
          dateHelp.textContent = canEditAttendanceDate
            ? 'El administrador puede ajustar la fecha de atención'
            : 'Fecha automática; los asesores no pueden modificarla';
        }
        const todayDate = document.getElementById('quick-stat-today-date');
        if (todayDate) todayDate.textContent = formatDateDisplay(today);
        startDateRolloverWatcher();
      }

      const isAdminUser = user.role === 'Administrador';
      document.getElementById('nav-tab-asesores')?.classList.toggle('hidden', !isAdminUser);
      document.getElementById('sidebar-tab-asesores')?.classList.toggle('hidden', !isAdminUser);
      const mobAsesoresBtn = document.getElementById('mob-tab-asesores');
      const mobNavGrid = document.getElementById('mob-nav-grid');
      if (mobAsesoresBtn) mobAsesoresBtn.classList.toggle('hidden', !isAdminUser);
      if (mobNavGrid) {
        mobNavGrid.classList.toggle('grid-cols-4', isAdminUser);
        mobNavGrid.classList.toggle('grid-cols-3', !isAdminUser);
      }

      startAcademicNoticesRealtimeSync();

      if (document.getElementById('view-registro')) {
        window.SAERegistro?.renderProcedureButtons();
        window.SAERegistro?.renderQuickObsTags();
        window.SAERegistro?.initializeAdvisorNotes();
      }

      updateMonthLoadBanners();
      refreshAllViews();
      const requestedTab = new URLSearchParams(window.location.search).get('tab') || document.body.dataset.page || 'registro';
      const initialTab = user.role === 'Supervisor'
        ? 'reportes'
        : requestedTab === 'asesores' && !isAdminUser
          ? 'registro'
          : requestedTab;
      switchTab(initialTab);
      if (initialTab === 'carnet') window.SAECarnet?.initialize();
    }

    window.confirmLogout = function () {
      openConfirmModal(
        'Cerrar Sesión',
        '¿Desea salir del sistema de atención estudiantil UTEPSA SAE?',
        async () => {
          if (state.firebase.auth) {
            try { await signOut(state.firebase.auth); } catch (err) {
              console.error('Error al cerrar sesión de Firebase:', err);
              showToast('No se pudo cerrar la sesión de Firebase.', 'error');
            }
          }
          if (state.firebase.unsubscribeSnapshot) {
            state.firebase.unsubscribeSnapshot();
            state.firebase.unsubscribeSnapshot = null;
          }
          if (state.firebase.unsubscribeAcademicNotices) {
            state.firebase.unsubscribeAcademicNotices();
            state.firebase.unsubscribeAcademicNotices = null;
          }
          window.SAERegistro?.destroyAdvisorNotes();
          window.SAECarnet?.destroy();
          document.getElementById('academic-notification-container')?.replaceChildren();
          state.academicNotices = [];
          state.academicNoticesReady = false;
          state.firebase.connected = false;
          if (state.firebase.initialized) updateFirebaseStatusUI(false, state.firebase.app?.options.projectId, true);
          state.currentUser = null;
          state.channelAtencion = 'plataforma';
          state.reportChannelFilter = 'ALL';
          updateChannelModeUI();
          state.records = [];
          state.loadedMonths.clear();
          state.loadingMonths.clear();
          state.dismissedMonthPrompts.clear();
          state.studentSummaryCache.clear();
          clearTimeout(state.studentLookupTimer);
          if (state.dateWatcherInterval) { clearInterval(state.dateWatcherInterval); state.dateWatcherInterval = null; }
          state.latestAttendanceLookup = { key: '', promise: null };
          state.latestAttendanceRequestId += 1;
          if (document.body.dataset.page !== 'login') {
            window.location.replace('../index.html');
            return;
          }
          document.getElementById('app-shell')?.classList.add('hidden');
          document.getElementById('app-shell')?.classList.remove('flex');
          document.getElementById('login-screen')?.classList.remove('hidden');
          showToast('Sesión cerrada correctamente.', 'info');
        }
      );
    };

    window.switchTab = function (tabName) {
      if (tabName === 'asesores' && state.currentUser?.role !== 'Administrador') return;
      const selectedView = document.getElementById(`view-${tabName}`);
      if (!selectedView) {
        const pageByTab = {
          registro: 'registro.html',
          historial: 'historial.html',
          reportes: 'reportes.html',
          carnet: 'carnet.html',
          asesores: 'asesores.html'
        };
        if (pageByTab[tabName] && document.body.dataset.page !== tabName) {
          window.location.assign(`../pages/${pageByTab[tabName]}`);
        }
        return;
      }
      state.activeTab = tabName;
      const tabs = ['registro', 'historial', 'reportes', 'asesores'];
      tabs.forEach((tab) => {
        const pageView = document.getElementById(`view-${tab}`);
        const navBtn = document.getElementById(`nav-tab-${tab}`);
        const mobBtn = document.getElementById(`mob-tab-${tab}`);
        if (pageView) {
          if (tab === tabName) {
            pageView.classList.remove('hidden', 'animate-fade-in');
            void pageView.offsetWidth;
            pageView.classList.add('animate-fade-in');
          } else {
            pageView.classList.add('hidden');
          }
        }
        if (navBtn) {
          navBtn.classList.toggle('bg-[#C8102E]', tab === tabName);
          navBtn.classList.toggle('text-white', tab === tabName);
          navBtn.classList.toggle('shadow-sm', tab === tabName);
          navBtn.classList.toggle('text-slate-600', tab !== tabName);
          navBtn.classList.toggle('hover:text-slate-900', tab !== tabName);
        }
        if (mobBtn) {
          mobBtn.classList.toggle('text-[#C8102E]', tab === tabName);
          mobBtn.classList.toggle('border-b-2', tab === tabName);
          mobBtn.classList.toggle('border-[#C8102E]', tab === tabName);
          mobBtn.classList.toggle('bg-white', tab === tabName);
          mobBtn.classList.toggle('text-slate-600', tab !== tabName);
        }
      });
      if (tabName === 'historial') {
        const paginationSelect = document.getElementById('pagination-size');
        if (paginationSelect) paginationSelect.value = '10';
        state.historyPage = 1;
        window.SAEHistory?.renderHistoryTable();
        promptLoadFullMonth(getTodayISO().slice(0, 7));
      } else if (tabName === 'reportes') {
        window.SAEReports?.renderMonthlyReport();
        promptLoadFullMonth(getTodayISO().slice(0, 7));
      } else if (tabName === 'asesores') {
        window.loadAdvisorsList?.();
      } else if (tabName === 'registro') {
        window.SAERegistro?.renderTodayFeed();
        document.getElementById('entry-registro')?.focus();
      }
      document.querySelectorAll('[data-sidebar-tab]').forEach((button) => {
        const isActive = button.dataset.sidebarTab === tabName;
        button.classList.toggle('is-active', isActive);
        if (isActive) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });
      window.closeSidebarMenu();
    };

    function setSidebarMenuOpen(isOpen) {
      const menu = document.getElementById('sae-side-menu');
      const backdrop = document.getElementById('sae-sidebar-backdrop');
      const trigger = document.getElementById('sidebar-menu-trigger');
      const closeButton = document.getElementById('sidebar-menu-close');
      if (!menu || !backdrop || !trigger) return;

      menu.classList.toggle('is-open', isOpen);
      backdrop.classList.toggle('is-visible', isOpen);
      menu.setAttribute('aria-hidden', String(!isOpen));
      backdrop.setAttribute('aria-hidden', String(!isOpen));
      trigger.setAttribute('aria-expanded', String(isOpen));
      trigger.setAttribute('aria-label', isOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación');
      document.body.classList.toggle('sae-sidebar-open', isOpen);

      if (isOpen) closeButton?.focus();
      else trigger.focus();
    }

    window.toggleSidebarMenu = function () {
      const menu = document.getElementById('sae-side-menu');
      setSidebarMenuOpen(!menu?.classList.contains('is-open'));
    };

    window.closeSidebarMenu = function () {
      const menu = document.getElementById('sae-side-menu');
      if (menu?.classList.contains('is-open')) setSidebarMenuOpen(false);
    };

    document.addEventListener('keydown', (event) => {
      const menu = document.getElementById('sae-side-menu');
      if (!menu?.classList.contains('is-open')) return;
      if (event.key === 'Escape') {
        window.closeSidebarMenu();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = Array.from(menu.querySelectorAll('a[href], button:not([disabled])'))
        .filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    function updateChannelModeUI() {
      const control = document.getElementById('channel-mode-control');
      const button = document.getElementById('channel-mode-toggle');
      const indicator = document.getElementById('channel-mode-indicator');
      const label = document.getElementById('channel-mode-label');
      if (!control || !button || !indicator || !label) return;

      const canChooseChannel = ['Asesor', 'Administrador'].includes(state.currentUser?.role);
      const isWati = state.channelAtencion === 'wati';
      control.classList.toggle('hidden', !canChooseChannel);
      label.textContent = isWati ? 'WATI' : 'Plataforma';
      button.setAttribute('aria-checked', String(isWati));
      button.setAttribute(
        'aria-label',
        `Canal de atención: ${isWati ? 'WATI' : 'Plataforma'}`
      );
     button.className = isWati
        ? 'inline-flex items-center gap-2 px-2.5 py-2 rounded-xl text-[10px] sm:text-xs font-bold border bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 transition'
        : 'inline-flex items-center gap-2 px-2.5 py-2 rounded-xl text-[10px] sm:text-xs font-bold border bg-slate-50 text-[#C8102E] border-slate-200 hover:bg-slate-100 transition';
      indicator.className = isWati
        ? 'w-2.5 h-2.5 rounded-full bg-emerald-500'
        : 'w-2.5 h-2.5 rounded-full bg-[#C8102E]';
    }

    window.toggleChannelMode = function () {
      if (!['Asesor', 'Administrador'].includes(state.currentUser?.role)) return;
      state.channelAtencion = state.channelAtencion === 'wati' ? 'plataforma' : 'wati';
      saveChannelMode(state.currentUser.uid, state.channelAtencion);
      updateChannelModeUI();
    };

    // =========================================================================
    // 6. REGISTRO RÁPIDO Y DETECCIÓN AUTOMÁTICA DE RE-CONSULTAS (NARANJA)
    // =========================================================================
    function getStudentMonthCounts(recordsList) {
      // Mapa: "YYYY-MM|REGISTRO" -> conteo
      const counts = new Map();
      recordsList.forEach((r) => {
        const key = `${r.mesAnio}|${r.registro}`;
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      return counts;
    }

    function escapeHtml(value) {
      return String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character]);
    }

    function bindRecordActionHandlers(container) {
      container.onclick = (event) => {
        const button = event.target?.closest?.('button[data-record-action]');
        if (!button) return;

        if (button.dataset.recordAction === 'edit') {
          window.openEditModal(button.dataset.recordId);
        } else if (button.dataset.recordAction === 'delete') {
          window.requestDeleteRecord(button.dataset.recordId, button.dataset.recordCode);
        }
      };
    }

// 8. HISTORIAL PAGINADO (SOPORTE PARA 1,500+ REGISTROS)
    function getDateRangeFilter(prefix) {
      const from = document.getElementById(`${prefix}-date-from`)?.value || '';
      const to = document.getElementById(`${prefix}-date-to`)?.value || '';
      const valid = !from || !to || from <= to;
      const error = document.getElementById(`${prefix}-range-error`);
      if (error) error.classList.toggle('hidden', valid);
      return { from, to, hasRange: Boolean(from || to), valid };
    }

    function isDateInRange(date, range) {
      if (!range.valid) return false;
      if (range.from && date < range.from) return false;
      if (range.to && date > range.to) return false;
      return true;
    }

    window.promptLoadFullMonth = function (monthStr, isManual = false) {
      const targetMonth = monthStr || getTodayISO().slice(0, 7);
      if (state.loadedMonths.has(targetMonth)) return;
      if (!isManual && state.dismissedMonthPrompts.has(targetMonth)) return;

      // Marcar como recordado para que si pulsa Cancelar o X no vuelva a molestar al cambiar de pestaña
      state.dismissedMonthPrompts.add(targetMonth);

      openConfirmModal(
        'Cargar Historial y Reporte del Mes',
        'Por ahorro de lecturas, actualmente solo están cargadas las atenciones de hoy. ¿Desea descargar todo el acumulado del mes para visualizar el historial completo y generar los gráficos KPI?',
        async () => {
          const loaded = await ensureMonthsLoaded([targetMonth]);
          if (loaded) {
            updateMonthLoadBanners();
            refreshAllViews();
            showToast('Historial y reporte mensual cargados correctamente.', 'success');
          }
        }
      );
    };

   function updateMonthLoadBanners() {
      const currentMonth = getTodayISO().slice(0, 7);
      const isLoaded = state.loadedMonths.has(currentMonth);

      document.querySelectorAll('.month-demand-banner').forEach((el) => {
        el.classList.toggle('hidden', isLoaded);
      });

      // Bloquear selectores de rango de fechas y mes mientras esté en Modo Ahorro (solo hoy)
      const periodControls = [
        'hist-date-from',
        'hist-date-to',
        'hist-filter-month',
        'report-date-from',
        'report-date-to',
        'report-month-select'
      ];

      periodControls.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.disabled = !isLoaded;
        el.classList.toggle('opacity-50', !isLoaded);
        el.classList.toggle('cursor-not-allowed', !isLoaded);
        el.classList.toggle('bg-slate-100', !isLoaded);
        el.classList.toggle('bg-white', isLoaded && id.startsWith('hist-'));
        el.classList.toggle('bg-slate-50', isLoaded && id.startsWith('report-'));
        el.title = isLoaded
          ? ''
          : 'Modo Ahorro activo: pulse "Cargar Mes Completo" para habilitar consultas por fechas o meses.';
      });
    }

    // =========================================================================
    // 11. EXPORTACIÓN EXCEL UTEPSA (.XLS Y .CSV) E IMPRESIÓN EJECUTIVA
    function getRecordsForExport(source) {
      if (source === 'historial') {
        return window.SAEHistory?.getFilteredHistoryRecords() || [];
      }
      return window.SAEReports?.getFilteredReportRecords() || [];
    }

    window.exportToExcelXLS = function (source) {
      const rows = getRecordsForExport(source);
      if (rows.length === 0) {
        showToast('No hay registros para exportar en el filtro actual.', 'error');
        return;
      }

      const monthCounts = getStudentMonthCounts(state.records);
      const selectedFilterAdvisor = source === 'reporte'
        ? document.getElementById('report-advisor-select')?.value
        : document.getElementById('hist-filter-advisor')?.value;
      const advisorTitle = (selectedFilterAdvisor && selectedFilterAdvisor !== 'ALL')
        ? selectedFilterAdvisor
        : (state.currentUser?.name || 'SAE UTEPSA');

      const colWidthsPx = [102, 86, 114, 76, 106, 101, 92, 63, 109, 80, 58, 94, 94, 94, 132, 333, 81];
      const totalTableWidth = colWidthsPx.reduce((acc, w) => acc + w, 0);
      const colGroupHtml = `<colgroup>${colWidthsPx.map((w) => `<col width="${w}" style="width:${w}px;mso-width-source:userset;">`).join('')}</colgroup>`;

      const thBaseStyle = 'background-color:#C8102E;color:#FFFFFF;font-family:Calibri,sans-serif;font-size:11pt;font-weight:bold;text-align:center;vertical-align:middle;white-space:normal;border:none;padding:4px;';

      const tableRowsHtml = rows.map((r) => {
        const isRepeat = (monthCounts.get(`${r.mesAnio}|${r.registro}`) || 0) > 1;
        const regBg = isRepeat ? 'background-color:#F8CBAD;font-weight:bold;' : '';
        const procCols = PROCEDURES.map((p) =>
          `<td style="text-align:center;vertical-align:middle;border:1px solid #D9D9D9;font-family:Calibri,sans-serif;font-size:11pt;">${r.tramites?.[p.key] ? 'X' : ''}</td>`
        ).join('');

        return `
          <tr>
            <td style="text-align:center;vertical-align:middle;border:1px solid #D9D9D9;font-family:Calibri,sans-serif;font-size:11pt;">${escapeHtml(formatDateDisplay(r.fecha))}</td>
            <td style="text-align:center;vertical-align:middle;border:1px solid #D9D9D9;font-family:Calibri,sans-serif;font-size:11pt;${regBg}">${escapeHtml(r.registro)}</td>
            <td style="text-align:center;vertical-align:middle;border:1px solid #D9D9D9;font-family:Calibri,sans-serif;font-size:11pt;">${r.canalAtencion === 'wati' ? 'WATI' : 'PLATAFORMA'}</td>
            ${procCols}
            <td style="vertical-align:middle;white-space:normal;border:1px solid #D9D9D9;font-family:Calibri,sans-serif;font-size:11pt;padding:4px 6px;">${escapeHtml(r.observaciones || '')}</td>
            <td style="text-align:center;vertical-align:middle;border:1px solid #D9D9D9;font-family:Calibri,sans-serif;font-size:11pt;">${escapeHtml(r.asesor || '')}</td>
          </tr>
        `;
      }).join('');

     let executiveSummaryHtml = '';
      if (source === 'reporte') {
        const advisorSummaryMap = new Map();
        rows.forEach((r) => {
          const adv = r.asesor || 'Sin asignar';
          const curr = advisorSummaryMap.get(adv) || { asesor: adv, plataforma: 0, wati: 0, total: 0 };
          if (r.canalAtencion === 'wati') curr.wati += 1;
          else curr.plataforma += 1;
          curr.total += 1;
          advisorSummaryMap.set(adv, curr);
        });

        const summaryList = Array.from(advisorSummaryMap.values()).sort((a, b) => b.total - a.total);
        const totalPlat = summaryList.reduce((acc, s) => acc + s.plataforma, 0);
        const totalWati = summaryList.reduce((acc, s) => acc + s.wati, 0);
        const grandTotal = rows.length;

        const sumThStyle = 'background-color:#1E293B;color:#FFFFFF;font-family:Calibri,sans-serif;font-size:10pt;font-weight:bold;text-align:center;border:1px solid #1E293B;padding:4px 8px;';
        const sumTdStyle = 'font-family:Calibri,sans-serif;font-size:10pt;border:1px solid #D9D9D9;padding:4px 8px;';

        executiveSummaryHtml = `
          <table style="border-collapse:collapse;margin-bottom:14px;">
            <tr>
              <td colspan="5" style="font-family:Calibri,sans-serif;font-size:11pt;font-weight:bold;color:#C8102E;padding:4px 2px;">RESUMEN EJECUTIVO POR ASESOR Y CANAL</td>
            </tr>
            <tr>
              <th style="${sumThStyle}text-align:left;width:240px;">ASESOR SAE</th>
              <th style="${sumThStyle}width:110px;">PLATAFORMA</th>
              <th style="${sumThStyle}width:110px;">WATI</th>
              <th style="${sumThStyle}width:110px;">TOTAL</th>
              <th style="${sumThStyle}width:110px;">% PARTICIPACIÓN</th>
            </tr>
            ${summaryList.map((s) => {
              const pct = grandTotal > 0 ? ((s.total / grandTotal) * 100).toFixed(1) : '0.0';
              return `
                <tr>
                  <td style="${sumTdStyle}font-weight:bold;">${escapeHtml(s.asesor)}</td>
                  <td style="${sumTdStyle}text-align:center;">${s.plataforma}</td>
                  <td style="${sumTdStyle}text-align:center;">${s.wati}</td>
                  <td style="${sumTdStyle}text-align:center;font-weight:bold;">${s.total}</td>
                  <td style="${sumTdStyle}text-align:center;">${pct}%</td>
                </tr>
              `;
            }).join('')}
            <tr style="background-color:#F1F5F9;font-weight:bold;">
              <td style="${sumTdStyle}font-weight:bold;">TOTAL CONSOLIDADO</td>
              <td style="${sumTdStyle}text-align:center;font-weight:bold;">${totalPlat}</td>
              <td style="${sumTdStyle}text-align:center;font-weight:bold;">${totalWati}</td>
              <td style="${sumTdStyle}text-align:center;font-weight:bold;color:#C8102E;">${grandTotal}</td>
              <td style="${sumTdStyle}text-align:center;font-weight:bold;">100.0%</td>
            </tr>
          </table>
          <br/>
        `;
      }

      const htmlExcel = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="UTF-8">
          <!--[if gte mso 9]>
          <xml>
            <x:ExcelWorkbook>
              <x:ExcelWorksheets>
                <x:ExcelWorksheet>
                  <x:Name>Planilla_Atencion_UTEPSA_SAE</x:Name>
                  <x:WorksheetOptions>
                    <x:PageSetup>
                      <x:Layout x:Orientation="Landscape"/>
                      <x:PageMargins x:Bottom="0.5" x:Left="0.4" x:Right="0.4" x:Top="0.5"/>
                    </x:PageSetup>
                    <x:FitToPage/>
                    <x:Print>
                      <x:ValidPrinterInfo/>
                      <x:FitWidth>1</x:FitWidth>
                      <x:FitHeight>0</x:FitHeight>
                    </x:Print>
                    <x:DoNotDisplayGridlines/>
                  </x:WorksheetOptions>
                </x:ExcelWorksheet>
              </x:ExcelWorksheets>
            </x:ExcelWorkbook>
          </xml>
          <![endif]-->
          <style>
            table { border-collapse: collapse; }
            @page { size: landscape; margin: 0.4in; }
          </style>
        </head>
       <body>
          ${executiveSummaryHtml}
          <table width="${totalTableWidth}" style="width:${totalTableWidth}px;border-collapse:collapse;">
            ${colGroupHtml}
          <tr style="height:34px;">
            <td colspan="4" style="font-family:Calibri,sans-serif;font-size:10pt;font-weight:bold;color:#C8102E;text-align:left;vertical-align:middle;white-space:normal;border:none;border-bottom:2px solid #9E0B22;padding:4px 2px;">UTEPSA - UNIVERSIDAD TECNOLÓGICA PRIVADA DE SANTA CRUZ</td>
            <td colspan="7" style="font-family:Calibri,sans-serif;font-size:10pt;font-weight:bold;color:#C8102E;text-align:center;vertical-align:middle;white-space:normal;border:none;border-bottom:2px solid #9E0B22;padding:4px 2px;">"Educar para emprender y servir"</td>
            <td colspan="6" style="font-family:Calibri,sans-serif;font-size:10pt;font-weight:bold;color:#C8102E;text-align:right;vertical-align:middle;white-space:normal;border:none;border-bottom:2px solid #9E0B22;padding:4px 2px;">${escapeHtml(advisorTitle.toUpperCase())}</td>
          </tr>
          <tr style="height:30px;">
            <th style="${thBaseStyle}width:${colWidthsPx[0]}px;">FECHA</th>
            <th style="${thBaseStyle}width:${colWidthsPx[1]}px;">REGISTRO</th>
            <th style="${thBaseStyle}width:${colWidthsPx[2]}px;">CANAL</th>
            ${PROCEDURES.map((p, idx) => `<th style="${thBaseStyle}width:${colWidthsPx[idx + 3]}px;">${p.label}</th>`).join('')}
            <th style="${thBaseStyle}width:${colWidthsPx[15]}px;">OBSERVACIONES</th>
            <th style="${thBaseStyle}width:${colWidthsPx[16]}px;">ASESOR</th>
          </tr>
            ${tableRowsHtml}
          </table>
        <\/body>
        <\/html>
      `;

      const channelTag = source === 'reporte' && state.reportChannelFilter && state.reportChannelFilter !== 'ALL'
        ? `_${state.reportChannelFilter.toUpperCase()}`
        : '';
      const blob = new Blob(['\uFEFF' + htmlExcel], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      triggerDownload(blob, `Planilla_Atencion_UTEPSA_SAE${channelTag}_${getTodayISO()}.xls`);
      showToast(`Planilla Excel UTEPSA exportada (${rows.length} registros).`, 'success');
    };

    window.exportToCSV = function (source) {
      const rows = getRecordsForExport(source);
      if (rows.length === 0) {
        showToast('No hay registros para exportar en el filtro actual.', 'error');
        return;
      }

      const headers = [
        'FECHA',
        'REGISTRO',
        'CANAL',
        ...PROCEDURES.map((p) => p.label),
        'OBSERVACIONES',
        'ASESOR'
      ];

      const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

      const csvLines = [
        headers.map(escapeCsv).join(','),
        ...rows.map((r) => [
          formatDateDisplay(r.fecha),
          r.registro,
          r.canalAtencion === 'wati' ? 'WATI' : 'PLATAFORMA',
          ...PROCEDURES.map((p) => (r.tramites?.[p.key] ? 'X' : '')),
          r.observaciones || '',
          r.asesor || ''
        ].map(escapeCsv).join(','))
      ];

      const channelTag = source === 'reporte' && state.reportChannelFilter && state.reportChannelFilter !== 'ALL'
        ? `_${state.reportChannelFilter.toUpperCase()}`
        : '';
      const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      triggerDownload(blob, `Planilla_Atencion_UTEPSA_SAE${channelTag}_${getTodayISO()}.csv`);
      showToast(`Archivo CSV exportado (${rows.length} registros).`, 'success');
    };

  window.printExecutiveReport = async function () {
  try {
    if (!window.SAEReports) throw new Error('El módulo de Reportes no está cargado.');
    window.SAEReports.setPrintingMode?.(true);
    window.SAEReports.renderMonthlyReport();

    Object.values(state.charts || {}).forEach((chart) => {
      if (chart) {
        chart.options.animation = false;
        chart.resize();
        chart.update('none');
      }
    });

    // Espera a que el navegador termine de actualizar el reporte y sus gráficos.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 180)))
    );

    window.print();
  } catch (err) {
    console.error('Error generando el reporte mensual:', err);
    showToast(
      `No se pudo generar el reporte: ${err?.message || 'error desconocido'}`,
      'error'
    );
  } finally {
    window.SAEReports?.setPrintingMode?.(false);
  }
};

    function triggerDownload(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    // =========================================================================
    // 12. SINCRONIZACIÓN DE SELECTORES Y PRECARGA DE MUESTRA
    // =========================================================================
    function refreshAllViews() {
      const historyCount = state.records.length.toLocaleString('es-BO');
      const navCount = document.getElementById('nav-count-badge');
      const sidebarCount = document.getElementById('sidebar-history-count');
      if (navCount) navCount.textContent = historyCount;
      if (sidebarCount) sidebarCount.textContent = historyCount;
      populateDynamicFilters();
      if (document.getElementById('view-registro')) window.SAERegistro?.renderTodayFeed();
      if (state.activeTab === 'historial' && document.getElementById('view-historial')) {
        window.SAEHistory?.renderHistoryTable();
      }
      if (state.activeTab === 'reportes' && document.getElementById('view-reportes')) {
        window.SAEReports?.renderMonthlyReport();
      }
    }

    function populateDynamicFilters() {
      const monthLabel = (ym) => {
        const [year, month] = String(ym || '').split('-');
        const monthIndex = Number.parseInt(month, 10) - 1;
        return `${MONTH_NAMES_ES[monthIndex] || month || ym} ${year || ''}`.trim();
      };
      const currentMonth = getTodayISO().slice(0, 7);
      const monthsSet = new Set([currentMonth, ...getRecentMonthsList(12)]);
      const advisorsSet = new Set();
      if (state.currentUser?.name) advisorsSet.add(state.currentUser.name);
      state.records.forEach((record) => {
        if (record.mesAnio) monthsSet.add(record.mesAnio);
        if (record.asesor) advisorsSet.add(record.asesor);
      });
      const sortedMonths = Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
      const sortedAdvisors = Array.from(advisorsSet).sort();
      const currentAdvisor = isAdvisorRole() ? state.currentUser.name : '';

      const histMonth = document.getElementById('hist-filter-month');
      if (histMonth) {
        const previousMonth = histMonth.value;
        const hadPreviousSelection = histMonth.options.length > 1;
        histMonth.innerHTML = '<option value="ALL">Todos los meses</option>' +
          sortedMonths.map((month) => `<option value="${escapeHtml(month)}">${escapeHtml(monthLabel(month))}</option>`).join('');
        histMonth.value = hadPreviousSelection && (previousMonth === 'ALL' || sortedMonths.includes(previousMonth))
          ? previousMonth
          : currentMonth;
      }
      const histProc = document.getElementById('hist-filter-proc');
      if (histProc && histProc.options.length <= 1) {
        PROCEDURES.forEach((procedure) => {
          const option = document.createElement('option');
          option.value = procedure.key;
          option.textContent = procedure.label;
          histProc.appendChild(option);
        });
      }
      const histAdv = document.getElementById('hist-filter-advisor');
      if (histAdv) {
        const previousAdvisor = histAdv.value;
        histAdv.disabled = Boolean(currentAdvisor);
        histAdv.replaceChildren();
        if (currentAdvisor) {
          const option = document.createElement('option');
          option.value = currentAdvisor;
          option.textContent = currentAdvisor;
          histAdv.appendChild(option);
        } else {
          const allOption = document.createElement('option');
          allOption.value = 'ALL';
          allOption.textContent = 'Todos los asesores';
          histAdv.appendChild(allOption);
          sortedAdvisors.forEach((advisor) => {
            const option = document.createElement('option');
            option.value = advisor;
            option.textContent = advisor;
            histAdv.appendChild(option);
          });
          histAdv.value = sortedAdvisors.includes(previousAdvisor) ? previousAdvisor : 'ALL';
        }
      }
      const repMonth = document.getElementById('report-month-select');
      if (repMonth) {
        const previousMonth = repMonth.value;
        repMonth.innerHTML = sortedMonths.map((month) => `<option value="${escapeHtml(month)}">${escapeHtml(monthLabel(month))}</option>`).join('');
        repMonth.value = sortedMonths.includes(previousMonth) ? previousMonth : currentMonth;
      }
      const repAdv = document.getElementById('report-advisor-select');
      if (repAdv) {
        const previousAdvisor = repAdv.value;
        repAdv.disabled = Boolean(currentAdvisor);
        repAdv.replaceChildren();
        if (currentAdvisor) {
          const option = document.createElement('option');
          option.value = currentAdvisor;
          option.textContent = currentAdvisor;
          repAdv.appendChild(option);
        } else {
          const allOption = document.createElement('option');
          allOption.value = 'ALL';
          allOption.textContent = 'Todos los Asesores (Global)';
          repAdv.appendChild(allOption);
          sortedAdvisors.forEach((advisor) => {
            const option = document.createElement('option');
            option.value = advisor;
            option.textContent = advisor;
            repAdv.appendChild(option);
          });
          repAdv.value = sortedAdvisors.includes(previousAdvisor) ? previousAdvisor : 'ALL';
        }
      }
    }

    // =========================================================================
    // 12B. GESTION DE ASESORES Y ROLES
    // =========================================================================
    // =========================================================================
    // 13. MODALES, UTILIDADES DE FECHA Y NOTIFICACIONES TOAST
    // =========================================================================
    window.closeModal = function (id) {
      document.getElementById(id).classList.add('hidden');
    };

    function openConfirmModal(title, message, onAccept) {
      document.getElementById('confirm-title').textContent = title;
      document.getElementById('confirm-message').textContent = message;
      const btn = document.getElementById('confirm-accept-btn');
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);
      newBtn.addEventListener('click', () => {
        closeModal('modal-confirm');
        onAccept();
      });
      document.getElementById('modal-confirm').classList.remove('hidden');
    }

    function showToast(message, type = 'info') {
      const container = document.getElementById('toast-container');
      const colors = {
        success: 'bg-emerald-600 text-white',
        error: 'bg-[#C8102E] text-white',
        info: 'bg-slate-800 text-white'
      };
      const el = document.createElement('div');
      el.className = `pointer-events-auto px-4 py-3.5 rounded-2xl shadow-xl backdrop-blur-md text-xs font-bold flex items-center justify-between gap-3 animate-toast-in ${colors[type] || colors.info}`;
      const messageEl = document.createElement('span');
      messageEl.textContent = message;
      const dismissButton = document.createElement('button');
      dismissButton.type = 'button';
      dismissButton.className = 'opacity-80 hover:opacity-100';
      dismissButton.textContent = 'X';
      dismissButton.addEventListener('click', () => el.remove());
      el.append(messageEl, dismissButton);
      container.appendChild(el);
      setTimeout(() => {
        if (el.parentNode) el.remove();
      }, 3800);
    }

    function getTodayISO() {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function formatDateDisplay(isoDate) {
      if (!isoDate || !isoDate.includes('-')) return isoDate || '-';
      const [y, m, d] = isoDate.split('-');
      return `${d}/${m}/${y}`;
    }

    function setDateFieldEditable(input, editable) {
      input.disabled = !editable;
      input.setAttribute('aria-disabled', String(!editable));
      input.classList.toggle('bg-slate-100', !editable);
      input.classList.toggle('border-slate-200', !editable);
      input.classList.toggle('text-slate-500', !editable);
      input.classList.toggle('cursor-not-allowed', !editable);
      input.classList.toggle('bg-slate-50', editable);
      input.classList.toggle('border-slate-300', editable);
      input.classList.toggle('text-slate-800', editable);
      input.classList.toggle('cursor-pointer', editable);
    }

    function setRecordCodeEditable(input, editable) {
      input.readOnly = !editable;
      input.setAttribute('aria-readonly', String(!editable));
      input.classList.toggle('bg-slate-100', !editable);
      input.classList.toggle('border-slate-200', !editable);
      input.classList.toggle('text-slate-500', !editable);
      input.classList.toggle('cursor-not-allowed', !editable);
      input.classList.toggle('bg-white', editable);
      input.classList.toggle('border-slate-300', editable);
      input.classList.toggle('text-slate-900', editable);
      input.classList.toggle('cursor-text', editable);
    }

    function formatTimeDisplay(timestamp) {
      if (!Number.isFinite(timestamp) || timestamp <= 0) return '--:--:--';
      return new Intl.DateTimeFormat('es-BO', {
        timeZone: 'America/La_Paz',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      }).format(new Date(timestamp));
    }

   function formatMonthName(ym) {
      if (!ym || !ym.includes('-')) return ym;
      const [y, m] = ym.split('-');
      const idx = parseInt(m, 10) - 1;
      return `${MONTH_NAMES_ES[idx] || m} ${y}`;
    }

    function syncActiveCalendarPeriod() {
      if (!state.currentUser) return;
      const todayISO = getTodayISO();
      const previousDateISO = state.activeDateISO;
      if (!previousDateISO || todayISO === previousDateISO) return;

      const previousMonth = previousDateISO.slice(0, 7);
      const currentMonth = todayISO.slice(0, 7);
      state.activeDateISO = todayISO;

      const entryDateInput = document.getElementById('entry-fecha');
      if (entryDateInput && (state.currentUser.role !== 'Administrador' || entryDateInput.value === previousDateISO)) {
        entryDateInput.value = todayISO;
      }
      document.getElementById('quick-stat-today-date').textContent = formatDateDisplay(todayISO);

     if (currentMonth !== previousMonth) {
        const histMonth = document.getElementById('hist-filter-month');
        const repMonth = document.getElementById('report-month-select');
        const wasHistOnPrevMonth = histMonth?.value === previousMonth;
        const wasRepOnPrevMonth = repMonth?.value === previousMonth;

       state.loadedMonths.clear();
        state.dismissedMonthPrompts.clear();
        state.records = state.records.filter((r) => r.mesAnio === currentMonth);

        populateDynamicFilters();
        if (wasHistOnPrevMonth && histMonth) histMonth.value = currentMonth;
        if (wasRepOnPrevMonth && repMonth) repMonth.value = currentMonth;
      }

      if (state.firebase.db && state.firebase.auth?.currentUser) {
        startFirestoreRealtimeSync();
      }

      updateMonthLoadBanners();
      refreshAllViews();
      const currentCode = document.getElementById('entry-registro')?.value.trim();
      if (currentCode) window.handleStudentCodeInput?.(currentCode);
    }

    function startDateRolloverWatcher() {
      if (state.dateWatcherInterval) clearInterval(state.dateWatcherInterval);
      state.activeDateISO = getTodayISO();

      state.dateWatcherInterval = setInterval(syncActiveCalendarPeriod, 30000);

      if (!window.__saeDateWatcherBound) {
        window.__saeDateWatcherBound = true;
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') syncActiveCalendarPeriod();
        });
        window.addEventListener('focus', syncActiveCalendarPeriod);
      }
    }

    function updateNetworkBannerUI() {
      const banner = document.getElementById('offline-warning-banner');
      if (!banner) return;
      banner.classList.toggle('hidden', navigator.onLine !== false);
    }

    function setupNetworkStatusWatcher() {
      updateNetworkBannerUI();
      if (window.__saeNetworkWatcherBound) return;
      window.__saeNetworkWatcherBound = true;

      window.addEventListener('offline', () => {
        updateNetworkBannerUI();
        showToast('Se perdió la conexión a internet. Modo respaldo local activo.', 'error');
      });

      window.addEventListener('online', () => {
        updateNetworkBannerUI();
        showToast('Conexión restablecida. Sincronizando registros pendientes...', 'success');
      });
    }

// =========================================================================
// 14. ARRANQUE INICIAL DE LA APLICACIÓN
// =========================================================================
window.SAECore = Object.freeze({
  state,
  appId,
  FIREBASE_CONFIG,
  INITIAL_ADMIN_EMAIL,
  PROCEDURES,
  QUICK_MODULE_TAGS,
  QUICK_OBS_TAGS,
  getStudentTimelineRecordRef,
  getStudentTimelineCollectionRef,
  createStudentTimelineRecordData,
  mapFirestoreRecord,
  getStudentMonthCounts,
  bindRecordActionHandlers,
  getDateRangeFilter,
  isDateInRange,
  getTodayISO,
  getMonthsBetweenDates,
  getRecentMonthsList,
  ensureMonthsLoaded,
  updateMonthLoadBanners,
  getAttendanceTimestampMillis,
  toAttendanceTimestamp,
  getAdvisorLatestAttendanceSummaryRef,
  createAdvisorAttendanceSummaryData,
  updateFirebaseStatusUI,
  formatDateDisplay,
  formatTimeDisplay,
  formatMonthName,
  normalizeStudentCodeInput,
  isValidStudentCode,
  getAllowedProceduresForCurrentUser,
  canUserAccessProcedure,
  isAdvisorRole,
  completeAuthentication,
  setDateFieldEditable,
  setRecordCodeEditable,
  escapeHtml,
  openConfirmModal,
  showToast,
  closeModal: window.closeModal,
  refreshAllViews,
  triggerDownload,
  getDocs,
  doc,
  writeBatch,
  firebaseSdk: Object.freeze({
    collection,
    createUserWithEmailAndPassword,
    deleteApp,
    deleteDoc,
    doc,
    documentId,
    getAuth,
    getDoc,
    getDocs,
    getDocsFromCache,
    initializeApp,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    signInWithEmailAndPassword,
    setDoc,
    signOut,
    startAfter,
    Timestamp,
    updateDoc,
    where,
    writeBatch
  })
});

window.addEventListener('DOMContentLoaded', async () => {
  if (document.getElementById('view-registro')) {
    window.SAERegistro?.renderProcedureButtons();
    window.SAERegistro?.renderQuickObsTags();
  }
  setupNetworkStatusWatcher();

      try {
        await initFirebaseFromConfig(FIREBASE_CONFIG);
      } catch (err) {
        console.error('No se pudo cargar la configuración de Firebase:', err);
        showToast('No se pudo cargar la configuración de Firebase.', 'error');
      }
    });

    function getSeenAcademicNoticesKey() {
      return `utepsa-sae-seen-academic-notices:${state.currentUser?.uid || 'anon'}`;
    }

    function getSeenAcademicNoticesSet() {
      try {
        const raw = window.localStorage.getItem(getSeenAcademicNoticesKey());
        return new Set(raw ? JSON.parse(raw) : []);
      } catch (error) {
        console.error('No se pudo recuperar el estado de lectura de avisos:', error);
        showToast('No se pudo recuperar el estado de lectura de avisos.', 'error');
        return new Set();
      }
    }

    function saveSeenAcademicNoticesSet(seenSet) {
      try {
        window.localStorage.setItem(getSeenAcademicNoticesKey(), JSON.stringify(Array.from(seenSet)));
      } catch (error) {
        console.error('No se pudo guardar el estado de lectura de avisos:', error);
        showToast('No se pudo guardar que el aviso fue cerrado.', 'error');
      }
    }

    function getAcademicNoticeVersion(notice) {
      return Math.max(Number(notice.updatedAtMillis) || 0, Number(notice.createdAtMillis) || 0);
    }

    function showAcademicNoticePopup(notice, label) {
      const container = document.getElementById('academic-notification-container');
      Array.from(container.children)
        .filter((popup) => popup.dataset.academicNoticeId === notice.id)
        .forEach((popup) => popup.remove());

      const popup = document.createElement('section');
      popup.dataset.academicNoticeId = notice.id;
      popup.className = 'pointer-events-auto w-full max-w-lg max-h-[60vh] overflow-y-auto rounded-2xl border border-red-200 bg-white text-slate-800 shadow-2xl ring-1 ring-red-100 academic-notice-pulse';
      popup.setAttribute('role', 'status');
      popup.setAttribute('aria-label', `${label}: ${notice.title}`);

      const header = document.createElement('div');
      header.className = 'sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-2xl bg-[#C8102E] px-3 py-2.5 text-white';
      const heading = document.createElement('strong');
      heading.className = 'text-xs font-black';
      heading.textContent = `${label} - ${notice.action}`;
      const closeButton = document.createElement('button');
      closeButton.type = 'button';
      closeButton.className = 'grid h-7 w-7 place-items-center rounded-lg border border-white/50 text-lg font-bold text-white hover:bg-white/15';
      closeButton.setAttribute('aria-label', 'Cerrar notificacion academica');
      closeButton.textContent = '\u00d7';
      header.append(heading, closeButton);

      const body = document.createElement('div');
      body.className = 'space-y-2.5 p-3';
      const title = document.createElement('h2');
      title.className = 'm-0 text-base font-black leading-snug text-[#8F0B22]';
      title.textContent = notice.title || 'Aviso academico';
      const summary = document.createElement('p');
      summary.className = 'm-0 text-xs leading-relaxed text-slate-600';
      summary.textContent = [
        notice.area,
        notice.owner ? `Responsable: ${notice.owner}` : '',
        notice.period ? `Periodo: ${notice.period}` : '',
        notice.module ? `Módulo: ${notice.module}` : '',
        `Vigencia: ${formatDateDisplay(notice.effective || notice.date)}`
      ].filter(Boolean).join(' | ');

      const coursesHeading = document.createElement('h3');
      coursesHeading.className = 'm-0 text-[11px] font-black uppercase tracking-wide text-[#9F1239]';
      const courses = notice.courses || [];
      coursesHeading.textContent = `Materias y grupos incluidos (${courses.length})`;
      const coursesList = document.createElement('div');
      coursesList.className = 'grid gap-2';
      const appendFact = (target, labelText, value) => {
        if (value === undefined || value === null || String(value).trim() === '') return;
        const fact = document.createElement('span');
        fact.className = 'inline-flex flex-wrap gap-1 text-xs leading-relaxed text-slate-600';
        const labelEl = document.createElement('strong');
        labelEl.className = 'font-extrabold text-[#8F0B22]';
        labelEl.textContent = `${labelText}:`;
        fact.append(labelEl, document.createTextNode(` ${value}`));
        target.appendChild(fact);
      };

      if (!courses.length) {
        const emptyCourses = document.createElement('p');
        emptyCourses.className = 'm-0 text-xs text-slate-500';
        emptyCourses.textContent = 'No se detallaron materias o grupos.';
        coursesList.appendChild(emptyCourses);
      }

      courses.forEach((course) => {
        const courseCard = document.createElement('article');
        courseCard.className = 'rounded-xl border border-red-100 bg-red-50/40 p-3';
        const courseTitle = document.createElement('strong');
        courseTitle.className = 'mb-1.5 block text-xs font-black text-[#9F1239]';
        courseTitle.textContent = course.subject || course.sigla || 'Grupo academico';
        const facts = document.createElement('div');
        facts.className = 'flex flex-wrap gap-x-3 gap-y-1';
        appendFact(facts, 'Código', course.code);
        appendFact(facts, 'Sigla', course.sigla);
        appendFact(facts, 'Grupo', course.group);
        appendFact(facts, 'Turno', course.turn);
        appendFact(facts, 'Materia', course.subject);
        appendFact(facts, 'Horario', course.schedule);
        appendFact(facts, 'Aula', course.room);
        appendFact(facts, 'Inscritos', course.enrolled);
        appendFact(facts, 'Accion', course.action || notice.action);
        courseCard.append(courseTitle, facts);
        if (course.observations) {
          const observations = document.createElement('p');
          observations.className = 'mb-0 mt-2 border-t border-red-100 pt-2 text-[11px] leading-relaxed text-slate-600';
          observations.textContent = `Observacion: ${course.observations}`;
          courseCard.appendChild(observations);
        }
        coursesList.appendChild(courseCard);
      });

      const affectedStudentCount = (notice.affectedStudents || []).length;
      const footer = document.createElement('p');
      footer.className = 'm-0 border-t border-red-100 pt-3 text-[10px] font-bold text-slate-500';
      footer.textContent = `${notice.audience || 'Asesores y Asesores Especiales'}${affectedStudentCount ? ` | ${affectedStudentCount} estudiante(s) con seguimiento` : ''}`;
      body.append(title, summary, coursesHeading, coursesList, footer);
      popup.append(header, body);
      container.appendChild(popup);

      closeButton.addEventListener('click', () => {
        const seen = getSeenAcademicNoticesSet();
        seen.add(notice.id);
        saveSeenAcademicNoticesSet(seen);
        popup.remove();
        updateAcademicNoticesIndicator();
      });
    }

    function updateAcademicNoticesIndicator() {
      const seen = getSeenAcademicNoticesSet();
      const unread = state.academicNotices.filter((n) => !seen.has(n.id)).length;
      const sidebarLink = document.querySelector('#sae-side-menu a[href="../pages/avisos-academicos.html"]');
      if (!sidebarLink) return;

      let badge = document.getElementById('sidebar-avisos-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.id = 'sidebar-avisos-badge';
        badge.className = 'px-2 py-0.5 text-[10px] rounded-full bg-[#C8102E] text-white font-extrabold';
        sidebarLink.insertBefore(badge, sidebarLink.lastElementChild);
      }
      badge.textContent = unread > 0 ? String(unread) : String(state.academicNotices.length);
      badge.classList.toggle('hidden', state.academicNotices.length === 0);
    }

    function startAcademicNoticesRealtimeSync() {
      if (!state.firebase.db || !state.firebase.auth?.currentUser) return;
      if (state.firebase.unsubscribeAcademicNotices) {
        state.firebase.unsubscribeAcademicNotices();
      }

      const noticesRef = collection(
        state.firebase.db,
        'artifacts',
        appId,
        'public',
        'data',
        'avisos_academicos'
      );

      state.firebase.unsubscribeAcademicNotices = onSnapshot(
        query(noticesRef, limit(100)),
        (snapshot) => {
          const previousMap = new Map(state.academicNotices.map((n) => [n.id, n]));
          const loaded = [];

          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            loaded.push({
              id: docSnap.id,
              action: d.action || 'Apertura',
              title: String(d.title || '').trim(),
              date: d.date || getTodayISO(),
              effective: d.effective || d.date || getTodayISO(),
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

          loaded.sort((a, b) => (b.updatedAtMillis || b.createdAtMillis) - (a.updatedAtMillis || a.createdAtMillis));

          if (state.currentUser) {
            if (!state.academicNoticesReady) {
              const seen = getSeenAcademicNoticesSet();
              const latestNotice = loaded[0];
              if (latestNotice && !seen.has(latestNotice.id)) {
                showAcademicNoticePopup(latestNotice, 'Aviso academico pendiente');
              }
            } else {
              snapshot.docChanges().forEach((change) => {
                if (change.type !== 'added' && change.type !== 'modified') return;
                const item = loaded.find((notice) => notice.id === change.doc.id);
                if (!item) return;

                const seen = getSeenAcademicNoticesSet();
                if (change.type === 'added') {
                  if (seen.has(item.id)) return;
                  showAcademicNoticePopup(item, 'Nuevo aviso academico');
                  return;
                }

                const previous = previousMap.get(item.id);
                if (previous && getAcademicNoticeVersion(item) <= getAcademicNoticeVersion(previous)) return;
                if (!previous && seen.has(item.id)) return;
                seen.delete(item.id);
                saveSeenAcademicNoticesSet(seen);
                showAcademicNoticePopup(item, 'Aviso academico actualizado');
              });
            }
          }

          state.academicNotices = loaded;
          state.academicNoticesReady = true;
          updateAcademicNoticesIndicator();
        },
        (error) => {
          console.error('Error escuchando avisos academicos en tiempo real:', error);
          showToast(`No se pudieron cargar avisos academicos (${error?.code || 'error'}).`, 'error');
        }
      );
    }
