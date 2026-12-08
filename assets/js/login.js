// Login do site: entra com e-mail e senha no Firebase e abre o painel (/admin/), que já reconhece a sessão.
// O Firebase só é baixado quando o navegador está livre ou quando a pessoa toca no formulário: não atrasa a abertura do site.
import { firebaseConfig } from './firebase-config.js';

const msg = document.getElementById('entrarMsg'), btn = document.getElementById('entrarBtn'), form = document.getElementById('formEntrar');
const avisar = (t, ok) => { msg.className = 'login-msg' + (ok ? ' ok' : ''); msg.textContent = t; };
const ERROS = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.', 'auth/invalid-email': 'E-mail inválido.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet.', 'auth/user-disabled': 'Este acesso foi desativado.'
};

let pronto;   // promessa única: o Firebase Auth é carregado uma vez só
function carregar() {
  return pronto ||= (async () => {
    const { initializeApp, getApps } = await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js');
    const A = await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js');
    const auth = A.getAuth(getApps()[0] || initializeApp(firebaseConfig));
    // Já está conectado: o botão vira "Abrir o painel".
    A.onAuthStateChanged(auth, (u) => { if (u) { btn.textContent = 'Abrir o painel'; avisar(`Conectado como ${u.email}.`, true); } });
    return { auth, A };
  })();
}
// Aquecer é opcional: se falhar (sem internet), tenta de novo quando a pessoa clicar em Entrar
const aquecer = () => carregar().catch(() => { pronto = undefined; });
['focusin', 'pointerenter', 'touchstart'].forEach(ev => form.addEventListener(ev, aquecer, { once: true, passive: true }));
const quandoLivre = (f) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 5000 }) : setTimeout(f, 2500));
addEventListener('load', () => quandoLivre(aquecer));

window.obrasEntrar = async (email, senha) => {
  btn.disabled = true; avisar('Entrando…', true);
  try {
    const { auth, A } = await carregar();
    if (!auth.currentUser) await A.signInWithEmailAndPassword(auth, email, senha);
    location.href = 'admin/';
  } catch (e) { avisar(ERROS[e.code] || 'Não foi possível entrar. Tente de novo.'); }
  finally { btn.disabled = false; }
};
window.obrasEsqueci = async (email) => {
  if (!email) { avisar('Digite seu e-mail acima e toque de novo em "Esqueci a senha".'); return; }
  try { const { auth, A } = await carregar(); await A.sendPasswordResetEmail(auth, email); avisar('Se o e-mail tiver acesso, o link para criar uma nova senha foi enviado.', true); }
  catch (e) { avisar(ERROS[e.code] || 'Não foi possível enviar agora.'); }
};
