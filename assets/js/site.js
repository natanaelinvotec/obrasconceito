// Site público Obras Conceito: aplica os textos e o contato publicados no painel (Firestore → site/conteudo).
// Se o Firebase ainda não estiver configurado ou não houver conteúdo publicado, o site fica com os textos padrão do HTML.
import { firebaseConfig } from './firebase-config.js';

const soNumeros = (v) => String(v || '').replace(/\D/g, '');

function aplicar(c) {
  // Textos: todo elemento com data-c="chave" recebe o texto publicado (vazio = mantém o padrão)
  document.querySelectorAll('[data-c]').forEach((el) => {
    const v = c[el.dataset.c];
    if (typeof v === 'string' && v.trim()) el.textContent = v.trim();
  });
  if (c.seoTitulo) document.title = c.seoTitulo;
  if (c.seoDescricao) document.querySelector('meta[name=description]')?.setAttribute('content', c.seoDescricao);

  // Contato: só aparece quando foi preenchido no painel
  const whats = soNumeros(c.whatsapp), email = String(c.email || '').trim();
  const partes = [];
  if (whats.length >= 10) partes.push(`(${whats.slice(0, 2)}) ${whats.slice(2, whats.length - 4)}-${whats.slice(-4)}`);
  if (email) partes.push(email);
  const linha = document.getElementById('contato-linha');
  if (partes.length) { linha.textContent = partes.join(' · '); linha.hidden = false; }
  const btn = document.getElementById('btn-whats');
  if (whats.length >= 10) {
    btn.href = `https://wa.me/55${whats}?text=${encodeURIComponent(c.whatsappMsg || 'Olá! Vim pelo site da Obras Conceito e quero uma demonstração.')}`;
    btn.target = '_blank'; btn.rel = 'noopener'; btn.hidden = false;
  }
}

(async () => {
  if (!firebaseConfig.apiKey || firebaseConfig.apiKey === 'PREENCHER') return;
  try {
    const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js');
    const { getFirestore, doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js');
    const db = getFirestore(initializeApp(firebaseConfig));
    const s = await getDoc(doc(db, 'site', 'conteudo'));
    if (s.exists()) aplicar(s.data());
  } catch (e) {
    console.warn('Conteúdo do painel não carregado; usando textos padrão.', e);
  }
})();
