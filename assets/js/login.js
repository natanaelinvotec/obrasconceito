// Login do site: entra com e-mail e senha no Firebase e abre o painel (/admin/), que já reconhece a sessão.
import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js';

const auth = getAuth(initializeApp(firebaseConfig));
const msg = document.getElementById('entrarMsg'), btn = document.getElementById('entrarBtn');
const avisar = (t, ok) => { msg.className = 'login-msg' + (ok ? ' ok' : ''); msg.textContent = t; };
const ERROS = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.', 'auth/invalid-email': 'E-mail inválido.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet.', 'auth/user-disabled': 'Este acesso foi desativado.'
};

// Já está conectado: o botão vira "Abrir o painel".
onAuthStateChanged(auth, (u) => {
  if (u) { btn.textContent = 'Abrir o painel'; avisar(`Conectado como ${u.email}.`, true); }
});

window.obrasEntrar = async (email, senha) => {
  if (auth.currentUser) { location.href = 'admin/'; return; }
  btn.disabled = true; avisar('Entrando…', true);
  try { await signInWithEmailAndPassword(auth, email, senha); location.href = 'admin/'; }
  catch (e) { avisar(ERROS[e.code] || 'Não foi possível entrar. Tente de novo.'); }
  finally { btn.disabled = false; }
};
window.obrasEsqueci = async (email) => {
  if (!email) { avisar('Digite seu e-mail acima e toque de novo em "Esqueci a senha".'); return; }
  try { await sendPasswordResetEmail(auth, email); avisar('Se o e-mail tiver acesso, o link para criar uma nova senha foi enviado.', true); }
  catch (e) { avisar(ERROS[e.code] || 'Não foi possível enviar agora.'); }
};
