import './app.js?v=77';

const core = window.SAECore;
if (!core) throw new Error('No se pudo inicializar el contexto compartido del SAE.');
if (!document.getElementById('login-screen')) {
  throw new Error('La p?gina de inicio de sesi?n no contiene el formulario de acceso esperado.');
}

const { state, completeAuthentication, showToast, updateFirebaseStatusUI, firebaseSdk } = core;
const { signInWithEmailAndPassword } = firebaseSdk;

window.handleAuthSubmit = async function (event) {
  event.preventDefault();
  const email = document.getElementById('auth-email').value.trim().toLowerCase();
  const passwordInput = document.getElementById('auth-password');
  passwordInput.type = 'password';

  if (!state.firebase.initialized || !state.firebase.auth) {
    showToast('Firebase no est? disponible. Verifique la conexi?n e int?ntelo de nuevo.', 'error');
    return;
  }

  let credential;
  try {
    credential = await signInWithEmailAndPassword(state.firebase.auth, email, passwordInput.value);
  } catch (error) {
    console.error('Error al autenticar con Firebase:', error);
    state.firebase.connected = false;
    updateFirebaseStatusUI(false, state.firebase.app?.options.projectId, true);
    const message = error?.code === 'auth/invalid-credential' || error?.code === 'auth/wrong-password' || error?.code === 'auth/user-not-found'
      ? 'Correo o contrase?a incorrectos.'
      : error?.code === 'auth/operation-not-allowed'
        ? 'El proveedor Correo/Contrase?a no est? habilitado en Firebase Authentication.'
        : 'Firebase rechaz? el inicio de sesi?n. Verifique la cuenta y la configuraci?n de Authentication.';
    showToast(message, 'error');
    return;
  }

  await completeAuthentication(credential.user, email);
};

function setupPasswordHoldReveal() {
  const passwordInput = document.getElementById('auth-password');
  const toggleButton = document.getElementById('toggle-password-btn');
  const eyeShow = document.getElementById('eye-icon-show');
  const eyeHide = document.getElementById('eye-icon-hide');
  if (!passwordInput || !toggleButton || !eyeShow || !eyeHide) return;

  const revealPassword = () => {
    passwordInput.type = 'text';
    toggleButton.setAttribute('aria-pressed', 'true');
    eyeShow.classList.add('hidden');
    eyeHide.classList.remove('hidden');
  };

  const hidePassword = () => {
    passwordInput.type = 'password';
    toggleButton.setAttribute('aria-pressed', 'false');
    eyeShow.classList.remove('hidden');
    eyeHide.classList.add('hidden');
  };

  toggleButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    revealPassword();
  });

  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((eventName) => {
    toggleButton.addEventListener(eventName, hidePassword);
  });

  toggleButton.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      revealPassword();
    }
  });

  toggleButton.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter') hidePassword();
  });

  window.addEventListener('pointerup', hidePassword);
}

setupPasswordHoldReveal();
