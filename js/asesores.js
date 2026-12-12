import './app.js?v=80';

const core = window.SAECore;
if (!core) {
  throw new Error('No se pudo inicializar el contexto compartido de Asesores.');
}

const {
  state,
  appId,
  FIREBASE_CONFIG,
  INITIAL_ADMIN_EMAIL,
  getStudentTimelineRecordRef,
  createStudentTimelineRecordData,
  isValidStudentCode,
  escapeHtml,
  openConfirmModal,
  showToast,
  closeModal,
  refreshAllViews,
  firebaseSdk
} = core;
const {
  collection,
  createUserWithEmailAndPassword,
  deleteApp,
  doc,
  getAuth,
  getDocs,
  initializeApp,
  query,
  serverTimestamp,
  setDoc,
  signOut,
  updateDoc,
  where,
  writeBatch
} = firebaseSdk;
const loadAdvisorsList = (...args) => window.loadAdvisorsList(...args);
const renderAdvisorsTable = (...args) => window.renderAdvisorsTable(...args);

    window.loadAdvisorsList = async function () {
      if (state.currentUser?.role !== 'Administrador' || !state.firebase.db) return;
      try {
        const snap = await getDocs(collection(state.firebase.db, 'usuarios'));
        const list = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            uid: docSnap.id,
            nombre: String(d.nombre || '').trim(),
            email: String(d.email || '').trim().toLowerCase(),
            telefono: String(d.telefono || '').trim(),
            rol: String(d.rol || 'Asesor').trim(),
            activo: d.activo !== false
          });
        });
        list.sort((a, b) => a.nombre.localeCompare(b.nombre));
        state.advisors = list;
        renderAdvisorsTable();
      } catch (err) {
        console.error('Error cargando lista de asesores:', err);
        showToast(`No se pudo cargar la lista de asesores (${err?.code || 'error'}).`, 'error');
      }
    };

    window.renderAdvisorsTable = function () {
      const tbody = document.getElementById('advisors-table-body');
      const badge = document.getElementById('advisors-total-badge');
      if (!tbody) return;

      const term = (document.getElementById('advisors-search-input')?.value || '').trim().toLowerCase();
      const filtered = state.advisors.filter((u) =>
        !term
        || u.nombre.toLowerCase().includes(term)
        || u.email.toLowerCase().includes(term)
        || u.rol.toLowerCase().includes(term)
      );

      if (badge) badge.textContent = `${filtered.length} usuario${filtered.length === 1 ? '' : 's'}`;

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="py-10 text-center text-slate-400">No se encontraron asesores con ese filtro.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered.map((u) => {
        const isRootAdmin = u.email === INITIAL_ADMIN_EMAIL;
        return `
          <tr class="hover:bg-slate-50/90 transition ${u.activo ? '' : 'opacity-60 bg-slate-50'}">
            <td class="py-3 px-4">
              <p class="font-extrabold text-slate-800">${escapeHtml(u.nombre || 'Sin nombre')}</p>
              <p class="text-[11px] text-slate-500">${escapeHtml(u.email)}</p>
            </td>
            <td class="py-3 px-3 font-semibold text-slate-700">${escapeHtml(u.telefono || '-')}</td>
            <td class="py-3 px-3">
              <select
                ${isRootAdmin ? 'disabled' : ''}
                onchange="changeAdvisorRole('${escapeHtml(u.uid)}', this.value)"
                class="px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                  u.rol === 'Administrador'
                    ? 'bg-slate-800 text-white border-slate-800'
                    : u.rol === 'Asesor Especial'
                      ? 'bg-[#FDF2F4] text-[#C8102E] border-red-200'
                      : 'bg-white text-slate-700 border-slate-300'
                }"
              >
                <option value="Asesor" ${u.rol === 'Asesor' ? 'selected' : ''}>Asesor (9 trámites)</option>
                <option value="Asesor Especial" ${u.rol === 'Asesor Especial' ? 'selected' : ''}>Asesor Especial (12 trámites)</option>
                <option value="Administrador" ${u.rol === 'Administrador' ? 'selected' : ''}>Administrador</option>
              </select>
            </td>
            <td class="py-3 px-3 text-center">
              <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                u.activo ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-[#C8102E]'
              }">
                ${u.activo ? 'ACTIVO' : 'INACTIVO'}
              </span>
            </td>
           <td class="py-3 px-4 text-right whitespace-nowrap">
              <div class="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onclick="openEditAdvisorModal('${escapeHtml(u.uid)}')"
                  title="Editar datos o rol"
                  class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] transition"
                >
                  Editar
                </button>
                ${isRootAdmin
                  ? '<span class="px-2 py-1 text-[10px] font-bold text-slate-400">Principal</span>'
                  : `<button
                      type="button"
                      onclick="toggleAdvisorActiveStatus('${escapeHtml(u.uid)}', ${!u.activo})"
                      class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                        u.activo
                          ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                      }"
                    >
                      ${u.activo ? 'Suspender' : 'Activar'}
                    </button>
                    <button
                      type="button"
                      onclick="requestDeleteAdvisor('${escapeHtml(u.uid)}', '${escapeHtml(u.nombre)}')"
                      title="Eliminar perfil de asesor"
                      class="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-[#C8102E] border border-red-200 font-bold text-[11px] transition"
                    >
                      Eliminar
                    </button>`}
              </div>
            </td>
          </tr>
        `;
      }).join('');
    };

    window.openEditAdvisorModal = function (uid) {
      if (state.currentUser?.role !== 'Administrador') return;
      const adv = state.advisors.find((a) => a.uid === uid);
      if (!adv) return;

      const isRootAdmin = adv.email === INITIAL_ADMIN_EMAIL;
      document.getElementById('edit-adv-uid').value = adv.uid;
      document.getElementById('edit-adv-email').value = adv.email;
      document.getElementById('edit-adv-nombre').value = adv.nombre;
      document.getElementById('edit-adv-telefono').value = adv.telefono;

      const roleSelect = document.getElementById('edit-adv-rol');
      roleSelect.value = adv.rol;
      roleSelect.disabled = isRootAdmin;

      document.getElementById('modal-edit-advisor').classList.remove('hidden');
    };

    window.handleUpdateAdvisor = async function (e) {
      e.preventDefault();
      if (state.currentUser?.role !== 'Administrador') return;

      const uid = document.getElementById('edit-adv-uid').value;
      const nombre = document.getElementById('edit-adv-nombre').value.trim();
      const telefono = document.getElementById('edit-adv-telefono').value.trim();
      const rol = document.getElementById('edit-adv-rol').value;

      if (!nombre || !telefono) {
        showToast('El nombre y el teléfono son obligatorios.', 'error');
        return;
      }

      const target = state.advisors.find((a) => a.uid === uid);
      const isRootAdmin = target?.email === INITIAL_ADMIN_EMAIL;
      const finalRole = isRootAdmin ? 'Administrador' : rol;

      try {
        await updateDoc(doc(state.firebase.db, 'usuarios', uid), {
          nombre,
          telefono,
          rol: finalRole
        });

        // Actualizar también el nombre en sus atenciones históricas en Firestore
        const recordsRef = collection(state.firebase.db, 'artifacts', appId, 'public', 'data', 'atenciones');
        const userRecsSnap = await getDocs(query(recordsRef, where('asesorUid', '==', uid)));
        const docsToUpdate = userRecsSnap.docs.filter((d) => (d.data().asesor || '').trim() !== nombre);

        for (let i = 0; i < docsToUpdate.length; i += 200) {
          const batch = writeBatch(state.firebase.db);
          docsToUpdate.slice(i, i + 200).forEach((d) => {
            const record = d.data();
            batch.update(d.ref, { asesor: nombre });
            const studentCode = String(record.registro || '').trim();
            if (isValidStudentCode(studentCode)) {
              batch.set(
                getStudentTimelineRecordRef(studentCode, d.id),
                createStudentTimelineRecordData({ ...record, asesor: nombre, id: d.id })
              );
            }
          });
          await batch.commit();
        }

        state.records = state.records.map((r) =>
          r.asesorUid === uid ? { ...r, asesor: nombre } : r
        );

        if (target) {
          target.nombre = nombre;
          target.telefono = telefono;
          target.rol = finalRole;
        }
        renderAdvisorsTable();
        refreshAllViews();
        closeModal('modal-edit-advisor');
        showToast(
          docsToUpdate.length > 0
            ? `Datos de ${nombre} y ${docsToUpdate.length} registro(s) históricos actualizados.`
            : `Datos de ${nombre} actualizados.`,
          'success'
        );
      } catch (err) {
        console.error('Error actualizando asesor:', err);
        showToast('No se pudieron guardar los cambios del asesor.', 'error');
      }
    };

 

    window.requestDeleteAdvisor = function (uid, nombre) {
      if (state.currentUser?.role !== 'Administrador') return;
      const target = state.advisors.find((a) => a.uid === uid);
      if (!target || target.email === INITIAL_ADMIN_EMAIL) return;

      openConfirmModal(
        'Eliminar Cuenta de Asesor',
        `¿Está seguro de eliminar el perfil de ${nombre} (${target.email})? El usuario perderá el acceso al sistema inmediatamente, pero se conservarán sus atenciones históricas en reportes.`,
        async () => {
          try {
            await deleteDoc(doc(state.firebase.db, 'usuarios', uid));
            state.advisors = state.advisors.filter((a) => a.uid !== uid);
            renderAdvisorsTable();
            showToast(`Cuenta de ${nombre} eliminada del sistema.`, 'info');
          } catch (err) {
            console.error('Error eliminando asesor:', err);
            showToast('No se pudo eliminar la cuenta en Firestore.', 'error');
          }
        }
      );
    };

    window.changeAdvisorRole = async function (uid, newRole) {
      if (state.currentUser?.role !== 'Administrador') return;
      if (!['Asesor', 'Asesor Especial', 'Administrador'].includes(newRole)) return;
      try {
        await updateDoc(doc(state.firebase.db, 'usuarios', uid), { rol: newRole });
        const target = state.advisors.find((a) => a.uid === uid);
        if (target) target.rol = newRole;
        renderAdvisorsTable();
        showToast(`Rol actualizado a "${newRole}".`, 'success');
      } catch (err) {
        console.error('Error cambiando rol:', err);
        showToast('No se pudo actualizar el rol en Firestore.', 'error');
        loadAdvisorsList();
      }
    };

    window.toggleAdvisorActiveStatus = async function (uid, nextActive) {
      if (state.currentUser?.role !== 'Administrador') return;
      try {
        await updateDoc(doc(state.firebase.db, 'usuarios', uid), { activo: nextActive });
        const target = state.advisors.find((a) => a.uid === uid);
        if (target) target.activo = nextActive;
        renderAdvisorsTable();
        showToast(nextActive ? 'Cuenta de asesor reactivada.' : 'Cuenta de asesor desactivada.', 'info');
      } catch (err) {
        console.error('Error cambiando estado del asesor:', err);
        showToast('No se pudo cambiar el estado del asesor.', 'error');
      }
    };

    window.handleCreateAdvisor = async function (e) {
      e.preventDefault();
      if (state.currentUser?.role !== 'Administrador') return;

      const nombre = document.getElementById('new-adv-nombre').value.trim();
      const telefono = document.getElementById('new-adv-telefono').value.trim();
      const email = document.getElementById('new-adv-email').value.trim().toLowerCase();
      const password = document.getElementById('new-adv-password').value;
      const rol = document.getElementById('new-adv-rol').value;

      if (!nombre || !telefono || !email || password.length < 6) {
        showToast('Complete todos los campos (contraseña mínimo 6 caracteres).', 'error');
        return;
      }

      const btn = document.getElementById('btn-create-advisor');
      btn.disabled = true;
      btn.textContent = 'Creando cuenta...';

      // Usamos una instancia secundaria de Firebase App para crear el usuario sin cerrar la sesión del Admin
      const secondaryAppName = `sae-create-user-${Date.now()}`;
      let secondaryApp = null;
      try {
        secondaryApp = initializeApp(FIREBASE_CONFIG, secondaryAppName);
        const secondaryAuth = getAuth(secondaryApp);
        const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
        const newUid = cred.user.uid;
        await signOut(secondaryAuth);

        await setDoc(doc(state.firebase.db, 'usuarios', newUid), {
          nombre,
          telefono,
          email,
          rol,
          activo: true,
          creadoEn: serverTimestamp()
        });

        document.getElementById('create-advisor-form').reset();
        await loadAdvisorsList();
        showToast(`Asesor ${nombre} (${rol}) creado correctamente.`, 'success');
      } catch (err) {
        console.error('Error creando asesor:', err);
        const msg = err?.code === 'auth/email-already-in-use'
          ? 'Ese correo ya está registrado en Firebase Authentication.'
          : `No se pudo crear el asesor (${err?.code || 'error-desconocido'}).`;
        showToast(msg, 'error');
      } finally {
        if (secondaryApp) {
          try {
            await deleteApp(secondaryApp);
          } catch (cleanupError) {
            console.error('No se pudo cerrar la instancia temporal de Firebase:', cleanupError);
          }
        }
        btn.disabled = false;
        btn.textContent = '+ Crear Cuenta y Perfil SAE';
      }
    };

