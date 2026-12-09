// Painel Obras Conceito — Firebase Auth + Firestore, sem etapa de build (modelo Beli Art).
import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, sendPasswordResetEmail, updateProfile
} from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc, collection, getDocs,
  writeBatch, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js';
import { firebaseConfig } from '../assets/js/firebase-config.js';
import { MODS, PERMISSOES_EXTRAS, instalar } from './ferramentas.js?v=3';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ───────────────────────── utilidades ─────────────────────────
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (n) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (s) => (s ? new Date(s + 'T12:00:00').toLocaleDateString('pt-BR') : '—');
const hoje = () => new Date().toISOString().slice(0, 10);
function aviso(msg) { const a = $('#aviso'); a.textContent = msg; a.classList.add('mostra'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('mostra'), 3200); }
function mostrar(id) { ['tela-carregando', 'tela-setup', 'tela-login', 'tela-sem-acesso', 'app'].forEach((t) => { $('#' + t).hidden = t !== id; }); }
const ERROS = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.', 'auth/email-already-in-use': 'Este e-mail já tem conta.',
  'auth/weak-password': 'A senha precisa ter pelo menos 8 caracteres.', 'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos.',
  'auth/invalid-email': 'E-mail inválido.', 'permission-denied': 'Sem permissão para esta ação.',
  'auth/network-request-failed': 'Sem conexão com a internet.'
};
const msgErro = (e) => ERROS[e?.code] || 'Não deu certo: ' + (e?.message || e);
const icone = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const COR = { ouro: '#94660A', turq: '#0B7F7C', azul: '#2F6FDB', violeta: '#7C3AED', rosa: '#C2338A', verde: '#15803D' };
const chip = (t, c = COR.violeta) => `<span class="chip" style="color:${c};background:${c}1A">${esc(t)}</span>`;


// ───────────────────────── módulos e perfis ─────────────────────────
const MODULOS = [
  { id: 'visao', nome: 'Visão geral', d: 'M3 12l9-8 9 8M5 10v10h14V10' },
  { id: 'obras', nome: 'Obras', d: 'M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6' },
  { id: 'etapas', nome: 'Cronograma', d: 'M4 6h10M4 12h16M4 18h7' },
  { id: 'diario', nome: 'Diário e fotos', d: 'M4 7h3l2-3h6l2 3h3v12H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8' },
  { id: 'materiais', nome: 'Materiais', d: 'M4 8l8-4 8 4-8 4zM4 8v8l8 4 8-4V8M12 12v8' },
  { id: 'notas', nome: 'Notas fiscais', d: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h6' },
  { id: 'seguranca', nome: 'Segurança', d: 'M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM8.5 12l2.5 2.5 4.5-5' },
  ...MODS.map(({ id, nome, d }) => ({ id, nome, d })),
  { id: 'editor', nome: 'Editor do site', d: 'M4 5h16v14H4zM4 9h16M9 9v10' },
  { id: 'usuarios', nome: 'Usuários', d: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-1a6 6 0 0 1 12 0v1M19 8v6M16 11h6' }
];
const SEM_USUARIOS = MODULOS.filter((m) => m.id !== 'usuarios');
const tudo = (nivel) => Object.fromEntries(SEM_USUARIOS.map((m) => [m.id, nivel]));

// Perfis prontos: preenchem a matriz de permissões, que pode ser ajustada à mão.
const PERFIS = {
  engenheiro: { nome: 'Engenheiro', permissoes: tudo('editar') },
  arquiteto: { nome: 'Arquiteto', permissoes: { visao: 'ver', obras: 'ver', etapas: 'ver', diario: 'editar', materiais: 'ver' } },
  mestre: { nome: 'Mestre de obras', permissoes: { visao: 'ver', obras: 'ver', etapas: 'editar', diario: 'editar', materiais: 'editar', notas: 'editar', seguranca: 'ver' } },
  tecnico: { nome: 'Técnico de segurança', permissoes: { visao: 'ver', obras: 'ver', diario: 'ver', seguranca: 'editar' } },
  cliente: { nome: 'Dono da obra', permissoes: { visao: 'ver', obras: 'ver', etapas: 'ver', diario: 'ver', materiais: 'ver', notas: 'ver', seguranca: 'ver' } },
  marketing: { nome: 'Marketing (site)', permissoes: { editor: 'editar' } },
  visualizador: { nome: 'Somente leitura', permissoes: tudo('ver') },
  personalizado: { nome: 'Personalizado', permissoes: {} }
};
for (const [p, extra] of Object.entries(PERMISSOES_EXTRAS)) Object.assign(PERFIS[p].permissoes, extra);
// "dono" é o papel interno de quem administra a plataforma (não confundir com o dono da obra).
const NOME_PAPEL = { dono: 'Administrador (acesso total)', ...Object.fromEntries(Object.entries(PERFIS).map(([k, v]) => [k, v.nome])) };


let eu = null; // perfil do usuário logado (doc usuarios/{uid})
const nivel = (mod) => (eu?.papel === 'dono' ? 'editar' : (mod === 'usuarios' ? '' : eu?.permissoes?.[mod] || ''));
const podeVer = (mod) => ['ver', 'editar'].includes(nivel(mod));
const podeEditar = (mod) => nivel(mod) === 'editar';

// ───────────────────────── inicialização e acesso ─────────────────────────
if (firebaseConfig.apiKey === 'PREENCHER') {
  document.body.innerHTML = '<p style="padding:40px;font-family:sans-serif">Configure <code>assets/js/firebase-config.js</code> com os dados do projeto Firebase.</p>';
  throw new Error('firebase-config não preenchido');
}

onAuthStateChanged(auth, async (user) => {
  mostrar('tela-carregando');
  try {
    if (!user) {
      const setup = await getDoc(doc(db, 'config', 'setup'));
      mostrar(setup.exists() ? 'tela-login' : 'tela-setup');
      return;
    }
    const snap = await getDoc(doc(db, 'usuarios', user.uid));
    if (!snap.exists() || snap.data().ativo !== true) { mostrar('tela-sem-acesso'); return; }
    eu = { uid: user.uid, ...snap.data() };
    updateDoc(doc(db, 'usuarios', user.uid), { ultimoAcesso: serverTimestamp() }).catch(() => {});
    montarPainel();
  } catch (e) {
    console.error(e);
    mostrar('tela-login');
    $('#form-login .erro').textContent = msgErro(e);
  }
});

// Primeiro acesso: cria a conta e, no mesmo lote, o perfil "dono" + config/setup.
$('#form-setup').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target, erro = $('.erro', f), btn = $('button[type=submit]', f);
  const { nome, email, senha, senha2 } = Object.fromEntries(new FormData(f));
  if (senha !== senha2) { erro.textContent = 'As senhas não são iguais.'; return; }
  btn.disabled = true; erro.textContent = '';
  try {
    const setup = await getDoc(doc(db, 'config', 'setup'));
    if (setup.exists()) { erro.textContent = 'O painel já foi configurado. Use a tela de entrada.'; mostrar('tela-login'); return; }
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), senha);
    await updateProfile(cred.user, { displayName: nome.trim() });
    const lote = writeBatch(db);
    lote.set(doc(db, 'usuarios', cred.user.uid), {
      nome: nome.trim(), email: email.trim().toLowerCase(), papel: 'dono', permissoes: {}, ativo: true,
      criadoEm: serverTimestamp()
    });
    lote.set(doc(db, 'config', 'setup'), { ownerUid: cred.user.uid, concluidoEm: serverTimestamp() });
    await lote.commit();
    location.reload();
  } catch (e) {
    erro.textContent = msgErro(e);
    if (auth.currentUser) await signOut(auth).catch(() => {});
  } finally { btn.disabled = false; }
});

$('#form-login').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target, erro = $('.erro', f), btn = $('button[type=submit]', f);
  const { email, senha } = Object.fromEntries(new FormData(f));
  btn.disabled = true; erro.textContent = '';
  try { await signInWithEmailAndPassword(auth, email.trim(), senha); }
  catch (e) { erro.textContent = msgErro(e); }
  finally { btn.disabled = false; }
});

$('#btn-esqueci').addEventListener('click', async () => {
  const email = $('#form-login [name=email]').value.trim();
  const erro = $('#form-login .erro');
  if (!email) { erro.textContent = 'Digite seu e-mail acima e toque de novo em "Esqueci a senha".'; return; }
  try { await sendPasswordResetEmail(auth, email); erro.textContent = ''; aviso('Se o e-mail tiver conta, o link para criar nova senha foi enviado.'); }
  catch (e) { erro.textContent = msgErro(e); }
});

document.addEventListener('click', (ev) => { if (ev.target.closest('[data-acao=sair]')) signOut(auth); });

// ───────────────────────── painel ─────────────────────────
function montarPainel() {
  const visiveis = MODULOS.filter((m) => podeVer(m.id) || (m.id === 'usuarios' && eu.papel === 'dono'));
  $('#menu').innerHTML = visiveis.map((m) => `<a href="#${m.id}" data-mod="${m.id}">${icone(m.d)}<span>${m.nome}</span></a>`).join('');
  $('#usuario-nome').textContent = eu.nome || eu.email;
  $('#usuario-papel').textContent = NOME_PAPEL[eu.papel] || eu.papel;
  $('#avatar').textContent = (eu.nome || eu.email || '?').trim()[0].toUpperCase();
  mostrar('app');
  window.onhashchange = () => abrir(location.hash.slice(1));
  abrir(location.hash.slice(1) || visiveis[0]?.id);
}

const RENDER = {};
async function abrir(caminho) {
  // o endereço pode ser "modulo" ou "modulo/ferramenta" (aba)
  const [id, sub] = String(caminho || '').split('/');
  const mod = MODULOS.find((m) => m.id === id);
  const permitido = mod && (id === 'usuarios' ? eu.papel === 'dono' : podeVer(id));
  if (!permitido) { const prim = $('#menu a'); if (prim && prim.dataset.mod !== id) location.hash = prim.dataset.mod; return; }
  document.querySelectorAll('#menu a').forEach((a) => a.classList.toggle('ativo', a.dataset.mod === id));
  $('#topo-titulo').textContent = mod.nome;
  $('#topo-sub').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#topo-acoes').innerHTML = '';
  $('#modulo').innerHTML = '<div class="card vazio">Carregando…</div>';
  $('#modulo').onclick = null;
  $('#abas-mod').innerHTML = '';
  try { await (RENDER[id] || crud(id))(sub); }
  catch (e) { console.error(e); $('#modulo').innerHTML = `<div class="card vazio">${esc(msgErro(e))}</div>`; }
}

// ───────────────────────── janela de formulário ─────────────────────────
// campos: [{k, rotulo, tipo: text|number|date|select|textarea|checkbox|imagem, opcoes, larga, obrig}]
function campoHTML(c, v) {
  const val = v ?? (c.tipo === 'date' && c.hoje ? hoje() : '');
  const req = c.obrig ? 'required' : '';
  const cls = c.larga || ['textarea', 'imagem'].includes(c.tipo) ? 'larga' : '';
  if (c.tipo === 'checkbox') return `<label class="check ${cls}"><input type="checkbox" name="${c.k}" ${v ? 'checked' : ''}>${esc(c.rotulo)}</label>`;
  if (c.tipo === 'select') return `<label class="${cls}">${esc(c.rotulo)}<select name="${c.k}" ${req}>${(typeof c.opcoes === 'function' ? c.opcoes() : c.opcoes).map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  if (c.tipo === 'textarea') return `<label class="${cls}">${esc(c.rotulo)}<textarea name="${c.k}" rows="3" ${req}>${esc(val)}</textarea></label>`;
  if (c.tipo === 'imagem') return `<label class="larga">${esc(c.rotulo)}<input type="file" accept="image/*" capture="environment" data-imagem="${c.k}" data-max="${c.max || 1200}"><input type="hidden" name="${c.k}" value="${esc(val)}"><img class="preview-img" alt="" ${val ? `src="${esc(urlImg(val))}"` : 'hidden'}></label>`;
  const step = c.tipo === 'number' ? 'step="0.01"' : '';
  return `<label class="${cls}">${esc(c.rotulo)}<input type="${c.tipo || 'text'}" name="${c.k}" value="${esc(val)}" ${step} ${req}></label>`;
}

// Reduz a foto para WebP de até 1200 px (~100–200 KB) e devolve data URL para salvar no Firestore.
function comprimir(file, max = 1200, q = 0.82) {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * r); cv.height = Math.round(img.height * r);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      ok(cv.toDataURL('image/webp', q));
    };
    img.onerror = falha;
    img.src = URL.createObjectURL(file);
  });
}

function janela(titulo, html, aoSalvar, { textoSalvar = 'Salvar' } = {}) {
  const dlg = $('#janela'), form = $('#janela-form');
  $('#janela-titulo').textContent = titulo;
  $('#janela-corpo').innerHTML = html;
  $('#janela-salvar').textContent = textoSalvar;
  $('.erro', form).textContent = '';
  form.querySelectorAll('[data-imagem]').forEach((inp) => inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    const url = await comprimir(f, Number(inp.dataset.max) || 1200);
    if (url.length > 900000) { $('.erro', form).textContent = 'Imagem grande demais mesmo comprimida. Tente outra.'; return; }
    inp.nextElementSibling.value = url;
    const prev = inp.nextElementSibling.nextElementSibling; prev.src = url; prev.hidden = false;
  }));
  form.onsubmit = async (ev) => {
    if (ev.submitter?.value !== 'salvar') return;
    ev.preventDefault();
    if (!form.reportValidity()) return;
    // O Firestore aceita até 1 MB por documento: fotos somadas precisam caber.
    const peso = [...form.querySelectorAll('input[type=hidden]')].reduce((s, i) => s + i.value.length, 0);
    if (peso > 950000) { $('.erro', form).textContent = 'As fotos juntas passaram de 1 MB. Tire uma foto ou envie fotos menores.'; return; }
    const btn = $('#janela-salvar'); btn.disabled = true;
    try { await aoSalvar(form); dlg.close(); }
    catch (e) { console.error(e); $('.erro', form).textContent = msgErro(e); }
    finally { btn.disabled = false; }
  };
  dlg.showModal();
}

function lerCampos(form, campos) {
  const d = {};
  for (const c of campos) {
    const el = form.elements[c.k];
    if (c.tipo === 'checkbox') d[c.k] = el.checked;
    else if (c.tipo === 'number') d[c.k] = el.value === '' ? null : Number(el.value);
    else d[c.k] = el.value.trim();
  }
  return d;
}


// ───────────────────────── cadastros (CRUD genérico) ─────────────────────────
// Etapas da obra com a cor de cada frente (identidade Obras Conceito). A cor identifica a frente; o estado usa outras cores.
const ETAPAS = ['Canteiro', 'Fundação', 'Estrutura', 'Alvenaria', 'Elétrica', 'Hidráulica', 'Cobertura', 'Acabamento'];
const COR_ETAPA = { Canteiro: '#8F6A00', Fundação: '#5B636D', Estrutura: '#2F5E99', Alvenaria: '#8A5A2B', Elétrica: '#6B45C9', Hidráulica: '#1F5FC2', Cobertura: '#0B7C8E', Acabamento: '#B0346A' };
const COR_ESTADO = { 'A iniciar': '#5A616B', 'Em andamento': '#0B7C8E', Atrasada: '#C9500A', Concluída: '#17864A', Planejamento: '#5A616B', Pausada: '#8F6A00', Concluída_: '#17864A' };
const chipEtapa = (e) => chip(e || '—', COR_ETAPA[e] || '#5A616B');
const barra = (p) => { const v = Math.max(0, Math.min(100, Number(p) || 0)); return `<span class="barra"><i style="width:${v}%"></i></span><small>${v}%</small>`; };
const nomesObras = () => (cache.obras || []).map((o) => o.nome).filter(Boolean);
const opObras = () => { const n = nomesObras(); return n.length ? n : ['(cadastre uma obra primeiro)']; };

// Dias de atraso de uma etapa: fim real (ou hoje, se não terminou) menos o fim previsto.
function diasAtraso(r) {
  if (!r.fimPrev) return 0;
  const fim = r.fimReal || (r.status === 'Concluída' ? r.fimPrev : hoje());
  return Math.round((new Date(fim + 'T12:00:00') - new Date(r.fimPrev + 'T12:00:00')) / 864e5);
}
const atrasada = (r) => r.status !== 'Concluída' && diasAtraso(r) > 0;
const estoqueDe = (m) => (Number(m.recebido) || 0) - (Number(m.usado) || 0);
// Alerta de compra: o que está em estoque cobre menos de 25% do que ainda falta usar.
const precisaComprar = (m) => { const falta = (Number(m.orcado) || 0) - (Number(m.usado) || 0); return falta > 0 && estoqueDe(m) < falta * 0.25; };
const ITENS_SEG = [['epi', 'Capacete, botina e luvas na equipe'], ['altura', 'Cinto de segurança em trabalho em altura'], ['andaime', 'Andaime montado e travado'],
  ['guardaCorpo', 'Guarda-corpo nas bordas da laje'], ['extintor', 'Extintor sinalizado e no prazo'], ['circulacao', 'Área de circulação desobstruída']];
const fotosDe = (r) => ['foto1', 'foto2', 'foto3', 'foto4', 'foto5'].map((k) => r[k]).filter(Boolean);

const CADASTROS = {
  obras: {
    colecao: 'obras', singular: 'obra', fem: true, ordem: 'nome',
    campos: [
      { k: 'nome', rotulo: 'Nome da obra', obrig: true }, { k: 'cliente', rotulo: 'Dono da obra' },
      { k: 'endereco', rotulo: 'Endereço', larga: true },
      { k: 'engenheiro', rotulo: 'Engenheiro responsável' }, { k: 'arquiteto', rotulo: 'Arquiteto' },
      { k: 'mestre', rotulo: 'Mestre de obras' }, { k: 'tecnico', rotulo: 'Técnico de segurança' },
      { k: 'inicio', rotulo: 'Início', tipo: 'date' }, { k: 'previsao', rotulo: 'Entrega prevista', tipo: 'date' },
      { k: 'status', rotulo: 'Situação', tipo: 'select', opcoes: ['Planejamento', 'Em andamento', 'Pausada', 'Concluída'] },
      { k: 'avanco', rotulo: 'Avanço geral (%)', tipo: 'number' },
      { k: 'foto', rotulo: 'Foto de capa', tipo: 'imagem' }, { k: 'obs', rotulo: 'Observações', tipo: 'textarea' }
    ],
    colunas: [
      ['', (r) => r.foto ? `<img class="mini" src="${esc(urlImg(r.foto))}" alt="">` : ''],
      ['Obra', (r) => `<b>${esc(r.nome)}</b><br><small>${esc(r.cliente || '')}${r.endereco ? ' · ' + esc(r.endereco) : ''}</small>`],
      ['Situação', (r) => chip(r.status || '—', COR_ESTADO[r.status] || '#5A616B')], ['Avanço', (r) => barra(r.avanco)],
      ['Entrega', (r) => dataBR(r.previsao)], ['Equipe', (r) => `<small>${[r.engenheiro && 'Eng. ' + esc(r.engenheiro), r.mestre && 'Mestre ' + esc(r.mestre)].filter(Boolean).join('<br>')}</small>`]
    ]
  },
  etapas: {
    colecao: 'etapas', singular: 'etapa', fem: true, ordem: 'inicioPrev', precisaObras: true,
    campos: [
      { k: 'obra', rotulo: 'Obra', tipo: 'select', opcoes: opObras }, { k: 'etapa', rotulo: 'Etapa', tipo: 'select', opcoes: ETAPAS },
      { k: 'descricao', rotulo: 'Descrição (ex.: alvenaria do 2º pavimento)', larga: true },
      { k: 'inicioPrev', rotulo: 'Início previsto', tipo: 'date' }, { k: 'fimPrev', rotulo: 'Fim previsto', tipo: 'date' },
      { k: 'inicioReal', rotulo: 'Início real', tipo: 'date' }, { k: 'fimReal', rotulo: 'Fim real', tipo: 'date' },
      { k: 'status', rotulo: 'Situação', tipo: 'select', opcoes: ['A iniciar', 'Em andamento', 'Concluída'] },
      { k: 'avanco', rotulo: 'Avanço da etapa (%)', tipo: 'number' },
      { k: 'motivo', rotulo: 'Motivo de atraso ou observação (chuva, falta de material, paralisação…)', tipo: 'textarea' },
      { k: 'sugestoes', rotulo: 'Sugestões de execução para os pedreiros (uma por linha)', tipo: 'textarea' }
    ],
    colunas: [
      ['Etapa', (r) => `${chipEtapa(r.etapa)}<br><small>${esc(r.obra)}${r.descricao ? ' · ' + esc(r.descricao) : ''}</small>`],
      ['Planejado', (r) => `<small>${dataBR(r.inicioPrev)} → ${dataBR(r.fimPrev)}</small>`],
      ['Real', (r) => `<small>${dataBR(r.inicioReal)} → ${dataBR(r.fimReal)}</small>`],
      ['Avanço', (r) => barra(r.status === 'Concluída' ? 100 : r.avanco)],
      ['Prazo', (r) => r.status === 'Concluída' ? chip('Concluída', '#17864A') : atrasada(r) ? chip(`+${diasAtraso(r)} dias`, '#C9500A') : chip(r.status || 'A iniciar', COR_ESTADO[r.status] || '#5A616B')]
    ]
  },
  diario: {
    colecao: 'diario', singular: 'registro', ordem: 'data', desc: true, precisaObras: true,
    campos: [
      { k: 'data', rotulo: 'Data', tipo: 'date', hoje: true }, { k: 'obra', rotulo: 'Obra', tipo: 'select', opcoes: opObras },
      { k: 'etapa', rotulo: 'Etapa', tipo: 'select', opcoes: ETAPAS },
      { k: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ['Fotos da etapa', 'Observação do dia', 'Visita', 'Entrega de material', 'Ocorrência'] },
      { k: 'clima', rotulo: 'Clima', tipo: 'select', opcoes: ['Sol', 'Nublado', 'Chuva', 'Chuva forte'] }, { k: 'equipe', rotulo: 'Pessoas na equipe', tipo: 'number' },
      { k: 'equipamentos', rotulo: 'Equipamentos no canteiro (betoneira, andaime…)', larga: true },
      { k: 'descricao', rotulo: 'O que foi feito hoje', tipo: 'textarea' },
      { k: 'ocorrencias', rotulo: 'Ocorrências e visitas do dia', tipo: 'textarea' },
      ...[1, 2, 3, 4, 5].map((n) => ({ k: 'foto' + n, rotulo: `Foto ${n} de 5`, tipo: 'imagem', max: 800 }))
    ],
    colunas: [
      ['Data', (r) => `<b>${dataBR(r.data)}</b><br><small>${esc(r.clima || '')}</small>`],
      ['Obra / etapa', (r) => `${chipEtapa(r.etapa)}<br><small>${esc(r.obra)}</small>`],
      ['Registro', (r) => `<b>${esc(r.tipo)}</b><br><small>${esc((r.descricao || '').slice(0, 120))}</small>`],
      ['Fotos', (r) => { const f = fotosDe(r); return f.length ? `<div class="fotos-mini">${f.map((u) => `<img src="${esc(urlImg(u))}" alt="">`).join('')}</div>` : '<small>—</small>'; }],
      ['', (r) => `<small>${esc(r.autor || '')}</small>`]
    ]
  },
  materiais: {
    colecao: 'materiais', singular: 'material', ordem: 'nome', precisaObras: true,
    campos: [
      { k: 'obra', rotulo: 'Obra', tipo: 'select', opcoes: opObras }, { k: 'etapa', rotulo: 'Parte da obra (etapa)', tipo: 'select', opcoes: ETAPAS },
      { k: 'nome', rotulo: 'Material', obrig: true, larga: true },
      { k: 'unidade', rotulo: 'Unidade', tipo: 'select', opcoes: ['un', 'saco', 'm³', 'm²', 'm', 'kg', 'barra', 'chapa', 'lata', 'litro', 'rolo', 'pct'] },
      { k: 'orcado', rotulo: 'Quantidade orçada', tipo: 'number' }, { k: 'recebido', rotulo: 'Recebido (entradas)', tipo: 'number' },
      { k: 'usado', rotulo: 'Já usado', tipo: 'number' }, { k: 'custoUnit', rotulo: 'Custo por unidade (R$)', tipo: 'number' },
      { k: 'fornecedor', rotulo: 'Fornecedor', larga: true }
    ],
    colunas: [
      ['Material', (r) => `<b>${esc(r.nome)}</b><br><small>${esc(r.obra)}</small>`], ['Parte', (r) => chipEtapa(r.etapa)],
      ['Orçado', (r) => `${esc(r.orcado ?? 0)} ${esc(r.unidade)}`], ['Usado', (r) => `${esc(r.usado ?? 0)} ${esc(r.unidade)}`],
      ['Em estoque', (r) => `<b>${estoqueDe(r)}</b> ${esc(r.unidade)}`],
      ['Situação', (r) => (Number(r.usado) >= Number(r.orcado) && Number(r.orcado) > 0) ? chip('Concluído', '#17864A') : precisaComprar(r) ? chip('Comprar', '#C9500A') : chip('OK', '#17864A')]
    ]
  },
  notas: {
    colecao: 'notas', singular: 'nota fiscal', fem: true, ordem: 'data', desc: true, precisaObras: true,
    campos: [
      { k: 'obra', rotulo: 'Obra', tipo: 'select', opcoes: opObras }, { k: 'etapa', rotulo: 'Parte da obra (etapa)', tipo: 'select', opcoes: ETAPAS },
      { k: 'numero', rotulo: 'Número da NF' }, { k: 'data', rotulo: 'Data de emissão', tipo: 'date', hoje: true },
      { k: 'fornecedor', rotulo: 'Fornecedor', larga: true }, { k: 'chave', rotulo: 'Chave de acesso (44 dígitos)', larga: true },
      { k: 'valor', rotulo: 'Valor total (R$)', tipo: 'number' },
      { k: 'itens', rotulo: 'Itens (um por linha: quantidade ; unidade ; material)', tipo: 'textarea' }
    ],
    colunas: [
      ['NF', (r) => `<b>${esc(r.numero || '—')}</b><br><small>${dataBR(r.data)}</small>`],
      ['Fornecedor', (r) => `${esc(r.fornecedor)}<br><small>${esc(r.obra)}</small>`], ['Parte', (r) => chipEtapa(r.etapa)],
      ['Itens', (r) => `<small>${lerItens(r.itens).length} itens</small>`], ['Valor', (r) => brl(r.valor)],
      ['Estoque', (r) => r.lancada ? chip('Lançada', '#17864A') : (podeEditar('materiais') && podeEditar('notas') ? `<button class="btn btn-secundario" data-lancar="${esc(r.id)}">Lançar no estoque</button>` : chip('Pendente', '#C9500A'))]
    ]
  },
  seguranca: {
    colecao: 'seguranca', singular: 'registro', ordem: 'data', desc: true, precisaObras: true,
    campos: [
      { k: 'data', rotulo: 'Data', tipo: 'date', hoje: true }, { k: 'obra', rotulo: 'Obra', tipo: 'select', opcoes: opObras },
      { k: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ['Checklist diário (NR-18)', 'Ocorrência', 'Paralisação de frente', 'DDS / treinamento'] },
      { k: 'frente', rotulo: 'Frente de trabalho (ex.: 2º pavimento)' },
      ...ITENS_SEG.map(([k, rotulo]) => ({ k, rotulo, tipo: 'checkbox', larga: true })),
      { k: 'liberada', rotulo: 'Frente liberada para trabalho', tipo: 'checkbox', larga: true },
      { k: 'descricao', rotulo: 'Observações / ocorrência', tipo: 'textarea' }, { k: 'foto', rotulo: 'Foto', tipo: 'imagem', max: 900 }
    ],
    colunas: [
      ['Data', (r) => `<b>${dataBR(r.data)}</b><br><small>${esc(r.obra)}</small>`], ['Tipo', (r) => `${esc(r.tipo)}<br><small>${esc(r.frente || '')}</small>`],
      ['Checklist', (r) => `<small>${ITENS_SEG.filter(([k]) => r[k]).length} de ${ITENS_SEG.length}</small>`],
      ['Frente', (r) => r.liberada ? chip('Liberada', '#17864A') : chip('Não liberada', '#B42330')]
    ]
  }
};

// Itens da NF: "120 ; saco ; Cimento CP-II 50 kg" (aceita ; ou | ou tab).
function lerItens(txt) {
  return String(txt || '').split('\n').map((l) => l.split(/[;|\t]/).map((s) => s.trim())).filter((p) => p.length >= 3 && p[2])
    .map(([q, u, nome]) => {
      // "1.200,5" (brasileiro) ou "120.0000" (XML da NF-e)
      const t = String(q).trim(), n = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
      return { qtd: Number(n) || 0, unidade: u, nome };
    });
}

// Lê o XML da NF-e (arquivo que o fornecedor envia) e preenche o formulário. Tudo acontece no navegador.
function lerXmlNFe(texto) {
  const x = new DOMParser().parseFromString(texto, 'application/xml');
  if (x.querySelector('parsererror')) throw new Error('Arquivo XML inválido.');
  const t = (sel, base = x) => base.getElementsByTagName(sel)[0]?.textContent?.trim() || '';
  const inf = x.getElementsByTagName('infNFe')[0];
  if (!inf) throw new Error('Este XML não parece ser de uma NF-e.');
  const emit = x.getElementsByTagName('emit')[0];
  const itens = [...x.getElementsByTagName('det')].map((d) => {
    const prod = d.getElementsByTagName('prod')[0];
    return `${t('qCom', prod)} ; ${t('uCom', prod)} ; ${t('xProd', prod)}`;
  });
  return {
    numero: t('nNF'), data: t('dhEmi').slice(0, 10) || t('dEmi'), fornecedor: emit ? t('xNome', emit) : '',
    chave: (inf.getAttribute('Id') || '').replace(/^NFe/, ''), valor: t('vNF'), itens: itens.join('\n')
  };
}

// Soma os itens da NF no estoque da obra/etapa: material com o mesmo nome ganha a quantidade em "recebido"; senão é criado.
async function lancarNota(nota) {
  const itens = lerItens(nota.itens);
  if (!itens.length) throw new Error('A nota não tem itens no formato "quantidade ; unidade ; material".');
  const mats = await lista('materiais');
  const chaveMat = (o, e, n) => `${o}|${e}|${String(n).trim().toLowerCase()}`;
  const mapa = new Map(mats.map((m) => [chaveMat(m.obra, m.etapa, m.nome), m]));
  const lote = writeBatch(db);
  for (const it of itens) {
    const ex = mapa.get(chaveMat(nota.obra, nota.etapa, it.nome));
    if (ex) {
      ex.recebido = (Number(ex.recebido) || 0) + it.qtd;
      lote.update(doc(db, 'materiais', ex.id), { recebido: ex.recebido, atualizadoEm: serverTimestamp(), atualizadoPor: eu.uid });
    } else {
      const novo = { obra: nota.obra, etapa: nota.etapa, nome: it.nome, unidade: it.unidade, orcado: 0, recebido: it.qtd, usado: 0,
        custoUnit: null, fornecedor: nota.fornecedor || '', criadoEm: serverTimestamp(), atualizadoPor: eu.uid };
      const ref = doc(collection(db, 'materiais'));
      lote.set(ref, novo); mapa.set(chaveMat(nota.obra, nota.etapa, it.nome), { id: ref.id, ...novo });
    }
  }
  lote.update(doc(db, 'notas', nota.id), { lancada: true, lancadaEm: serverTimestamp(), lancadaPor: eu.uid });
  await lote.commit();
  return itens.length;
}


// Caminho de imagem: data URL ou http ficam iguais; caminho do site ganha ../ (o painel está em /admin/)
const urlImg = (v) => (/^(data:|https?:|\/)/.test(v || '') ? v : '../' + v);

const cache = {};
async function lista(colecao) {
  const s = await getDocs(collection(db, colecao));
  cache[colecao] = s.docs.map((d) => ({ id: d.id, ...d.data() }));
  return cache[colecao];
}

function crud(id) {
  return async function render() {
    const cfg = CADASTROS[id];
    const edita = podeEditar(id);
    if (cfg.precisaObras) await lista('obras').catch(() => { cache.obras = []; });
    if (edita) {
      $('#topo-acoes').innerHTML = `<input class="busca" type="search" placeholder="Buscar…" id="busca"><button class="btn btn-primario" id="btn-novo">+ ${cfg.fem ? 'Nova' : 'Novo'} ${esc(cfg.singular)}</button>`;
      $('#btn-novo').onclick = () => formRegistro(id);
    } else {
      $('#topo-acoes').innerHTML = '<input class="busca" type="search" placeholder="Buscar…" id="busca">';
    }
    let dados = await lista(cfg.colecao);
    dados.sort((a, b) => (typeof a[cfg.ordem] === 'number' || typeof b[cfg.ordem] === 'number') ? (a[cfg.ordem] ?? 999) - (b[cfg.ordem] ?? 999) : String(a[cfg.ordem] ?? '').localeCompare(String(b[cfg.ordem] ?? ''), 'pt-BR'));
    if (cfg.desc) dados.reverse();
    const desenhar = (filtro = '') => {
      const f = filtro.toLowerCase();
      const linhas = dados.filter((r) => !f || JSON.stringify(r).toLowerCase().includes(f));
      $('#modulo').innerHTML = `<div class="card">${linhas.length ? `<div class="tabela-caixa"><table>
        <thead><tr>${cfg.colunas.map(([t]) => `<th scope="col">${esc(t)}</th>`).join('')}${edita ? '<th></th>' : ''}</tr></thead>
        <tbody>${linhas.map((r) => `<tr>${cfg.colunas.map(([, fn]) => `<td>${fn(r)}</td>`).join('')}${edita ? `<td><div class="acoes-linha">
          <button class="btn-icone" data-editar="${esc(r.id)}" aria-label="Editar">${icone('M4 20h4L19 9l-4-4L4 16zM14 6l4 4')}</button>
          <button class="btn-icone" data-apagar="${esc(r.id)}" aria-label="Apagar">${icone('M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3')}</button></div></td>` : ''}</tr>`).join('')}</tbody></table></div>`
        : `<p class="vazio">${cfg.fem ? 'Nenhuma' : 'Nenhum'} ${esc(cfg.singular)} ${f ? (cfg.fem ? 'encontrada' : 'encontrado') : (cfg.fem ? 'cadastrada ainda' : 'cadastrado ainda')}.</p>${cfg.precisaObras && edita && !(cache.obras || []).length ? '<p style="text-align:center"><a class="btn btn-primario" href="#obras">Cadastre uma obra primeiro</a></p>' : ''}`}</div>`;
    };
    desenhar();
    $('#busca').oninput = (e) => desenhar(e.target.value);
    $('#modulo').onclick = async (e) => {
      const ed = e.target.closest('[data-editar]'), ap = e.target.closest('[data-apagar]'), la = e.target.closest('[data-lancar]');
      if (la) {
        la.disabled = true;
        try { const n = await lancarNota(dados.find((r) => r.id === la.dataset.lancar)); aviso(`${n} itens somados ao estoque.`); abrir(id); }
        catch (err) { aviso(msgErro(err)); la.disabled = false; }
        return;
      }
      if (ed) formRegistro(id, dados.find((r) => r.id === ed.dataset.editar));
      if (ap && confirm(`Apagar ${cfg.fem ? 'esta' : 'este'} ${cfg.singular}? Não dá para desfazer.`)) {
        try { await deleteDoc(doc(db, cfg.colecao, ap.dataset.apagar)); aviso('Apagado.'); abrir(id); }
        catch (err) { aviso(msgErro(err)); }
      }
    };
  };
}

function formRegistro(id, reg) {
  const cfg = CADASTROS[id];
  janela(`${reg ? 'Editar' : (cfg.fem ? 'Nova' : 'Novo')} ${cfg.singular}`, cfg.campos.map((c) => campoHTML(c, reg?.[c.k])).join(''), async (form) => {
    const dados = { ...lerCampos(form, cfg.campos), atualizadoEm: serverTimestamp(), atualizadoPor: eu.uid };
    if (reg) await updateDoc(doc(db, cfg.colecao, reg.id), dados);
    else await addDoc(collection(db, cfg.colecao), { ...dados, autor: eu.nome || eu.email, criadoEm: serverTimestamp() });
    aviso('Salvo.'); abrir(id);
  });
  if (id === 'notas' && !reg) ligarXml($('#janela-form'));
}

// NF: o XML da NF-e preenche número, data, fornecedor, chave, valor e itens.
function ligarXml(form) {
  const caixa = document.createElement('label');
  caixa.className = 'larga xml-caixa';
  caixa.innerHTML = '<b>Enviar o XML da NF-e</b><span>O sistema lê os itens e preenche o formulário. Confira a obra e a parte antes de salvar.</span><input type="file" accept=".xml,text/xml,application/xml">';
  $('#janela-corpo').prepend(caixa);
  caixa.querySelector('input').onchange = async (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    try {
      const d = lerXmlNFe(await f.text());
      for (const [k, v] of Object.entries(d)) if (form.elements[k] && v) form.elements[k].value = v;
      aviso(`NF ${d.numero} lida: ${d.itens.split('\n').length} itens.`);
    } catch (e) { $('.erro', form).textContent = e.message; }
  };
}


// ───────────────────────── visão geral ─────────────────────────
RENDER.visao = async () => {
  const [obras, etapas, diario, mats, notas, seg] = await Promise.all([
    podeVer('obras') ? lista('obras') : null, podeVer('etapas') ? lista('etapas') : null,
    podeVer('diario') ? lista('diario') : null, podeVer('materiais') ? lista('materiais') : null,
    podeVer('notas') ? lista('notas') : null, podeVer('seguranca') ? lista('seguranca') : null
  ]);
  const kpis = [];
  if (obras) kpis.push(['Obras em andamento', obras.filter((o) => o.status === 'Em andamento').length, '#0B7C8E']);
  const atrasos = (etapas || []).filter(atrasada).sort((a, b) => diasAtraso(b) - diasAtraso(a));
  if (etapas) kpis.push(['Etapas atrasadas', atrasos.length, '#C9500A']);
  const comprar = (mats || []).filter(precisaComprar);
  if (mats) kpis.push(['Materiais para comprar', comprar.length, '#8F6A00']);
  if (notas) kpis.push(['NFs fora do estoque', notas.filter((n) => !n.lancada).length, '#6B45C9']);
  const semana = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  if (seg) kpis.push(['Frentes não liberadas (7 dias)', seg.filter((r) => (r.data || '') >= semana && !r.liberada).length, '#B42330']);
  const fotos = (diario || []).slice().sort((a, b) => String(b.data).localeCompare(String(a.data)))
    .flatMap((r) => fotosDe(r).map((u) => ({ u, r }))).slice(0, 12);
  $('#modulo').innerHTML = `
    <div class="grade">${kpis.map(([t, v, c]) => `<div class="card kpi"><span><i style="background:${c}"></i>${t}</span><b>${esc(v)}</b></div>`).join('') || '<div class="card vazio">Sem módulos liberados para resumo.</div>'}</div>
    <div class="linha">
      ${obras ? `<div class="card" style="flex:2 1 420px"><h2>Obras</h2>${obras.length ? `<div class="tabela-caixa"><table><tbody>${obras.map((o) => `<tr><td><b>${esc(o.nome)}</b><br><small>${esc(o.cliente || '')}</small></td><td>${barra(o.avanco)}</td><td><small>Entrega ${dataBR(o.previsao)}</small></td></tr>`).join('')}</tbody></table></div>` : `<p class="vazio">Nenhuma obra ainda.${podeEditar('obras') ? ' <a href="#obras">Cadastrar a primeira obra</a>.' : ''}</p>`}</div>` : ''}
      ${etapas ? `<div class="card" style="flex:1 1 300px"><h2>Atrasos</h2>${atrasos.length ? atrasos.slice(0, 8).map((e) => `<p>${chip('+' + diasAtraso(e) + ' dias', '#C9500A')} <b>${esc(e.etapa)}</b> · ${esc(e.obra)}${e.motivo ? `<br><small>${esc(e.motivo)}</small>` : ''}</p>`).join('') : '<p class="vazio">Nenhuma etapa atrasada.</p>'}</div>` : ''}
    </div>
    ${diario ? `<div class="card"><h2>Últimas fotos do canteiro</h2>${fotos.length ? `<div class="galeria-diario">${fotos.map(({ u, r }) => `<figure><img src="${esc(urlImg(u))}" alt="Foto de ${esc(r.etapa)} em ${esc(r.obra)}" loading="lazy"><figcaption>${dataBR(r.data)} · ${esc(r.etapa)}</figcaption></figure>`).join('')}</div>` : '<p class="vazio">Nenhuma foto enviada ainda.</p>'}</div>` : ''}
    ${mats && comprar.length ? `<div class="card"><h2>Comprar</h2>${comprar.map((m) => `<p>${chip('Comprar', '#C9500A')} <b>${esc(m.nome)}</b> · ${esc(m.obra)} — em estoque ${estoqueDe(m)} ${esc(m.unidade)}, faltam usar ${(Number(m.orcado) || 0) - (Number(m.usado) || 0)}</p>`).join('')}</div>` : ''}`;
};

// ───────────────────────── editor do site ─────────────────────────
// Cada aba corresponde a uma parte do site. As chaves batem com data-c do index.html.
const ABAS_SITE = [
  { id: 'capa', nome: 'Abertura', campos: [
    { k: 'heroEtiqueta', rotulo: 'Linha acima do título', larga: true }, { k: 'heroTitulo', rotulo: 'Título (parte 1)' },
    { k: 'heroDestaque', rotulo: 'Título (parte em laranja)' }, { k: 'heroTexto', rotulo: 'Texto de apoio', tipo: 'textarea' }
  ] },
  { id: 'contato', nome: 'Contato', campos: [
    { k: 'contatoTitulo', rotulo: 'Título da chamada final', larga: true }, { k: 'contatoTexto', rotulo: 'Texto da chamada final', tipo: 'textarea' },
    { k: 'whatsapp', rotulo: 'WhatsApp (só números, com DDD)' }, { k: 'email', rotulo: 'E-mail de contato' },
    { k: 'whatsappMsg', rotulo: 'Mensagem automática do WhatsApp', larga: true }
  ], nota: 'O botão do WhatsApp e a linha de contato só aparecem no site depois que forem preenchidos aqui.' },
  { id: 'seo', nome: 'Google (SEO)', campos: [
    { k: 'seoTitulo', rotulo: 'Título da página no Google', larga: true },
    { k: 'seoDescricao', rotulo: 'Descrição no Google (até 160 caracteres)', tipo: 'textarea' }
  ] }
];
const CAMPOS_SITE = ABAS_SITE.flatMap((a) => a.campos);
const SITE_PADRAO = {
  heroEtiqueta: 'App de acompanhamento de obras', heroTitulo: 'Sua obra no prumo,', heroDestaque: 'em tempo real.',
  heroTexto: 'O dono acompanha cada etapa por fotos, prazo e materiais. Engenheiro, arquiteto, mestre de obras e técnico de segurança trabalham no mesmo lugar.',
  contatoTitulo: 'Quer ver a sua obra aqui dentro?', contatoTexto: 'Fale com a equipe para uma demonstração com o seu projeto.',
  whatsapp: '', email: '', whatsappMsg: 'Olá! Vim pelo site da Obras Conceito e quero uma demonstração.',
  seoTitulo: 'Obras Conceito — acompanhamento de obras em tempo real',
  seoDescricao: 'App para o dono acompanhar a obra em tempo real: fotos de cada etapa, cronograma, materiais e notas fiscais.'
};

let abaSite = 'capa';
RENDER.editor = async () => {
  const s = await getDoc(doc(db, 'site', 'conteudo'));
  const atual = { ...SITE_PADRAO, ...(s.exists() ? s.data() : {}) };
  const edita = podeEditar('editor');
  $('#topo-acoes').innerHTML = `<a class="btn btn-secundario" href="../" target="_blank" rel="noopener">Abrir site</a>${edita ? '<button class="btn btn-primario" id="btn-publicar">Publicar alterações</button>' : ''}`;
  $('#modulo').innerHTML = `
    <nav class="abas" role="tablist" aria-label="Partes do site">${ABAS_SITE.map((a) => `<button type="button" role="tab" data-aba="${a.id}">${a.nome}</button>`).join('')}</nav>
    <div class="linha">
      <form class="card" id="form-site" style="flex:1 1 460px">
        ${ABAS_SITE.map((a) => `<section data-painel="${a.id}" class="campos-site" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px">
          ${a.campos.map((c) => campoHTML(c, atual[c.k])).join('')}${a.nota ? `<p class="larga" style="margin:0;color:var(--texto3);font-size:13px">${a.nota}</p>` : ''}</section>`).join('')}
        <p class="erro"></p>
        <small style="color:var(--texto3)" id="site-status">${s.exists() ? 'Publicado. Campos vazios usam o texto padrão do site.' : 'Ainda não publicado: o site está usando os textos padrão.'}</small>
      </form>
      <div class="card previa" style="flex:1 1 420px">
        <h2>Prévia do site</h2>
        <iframe id="previa" src="../" title="Prévia do site Obras Conceito" loading="lazy"></iframe>
      </div>
    </div>`;
  const form = $('#form-site');
  const mostrarAba = (id) => {
    abaSite = id;
    document.querySelectorAll('[data-aba]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === id)));
    document.querySelectorAll('[data-painel]').forEach((p) => { p.hidden = p.dataset.painel !== id; });
  };
  $('.abas').onclick = (e) => { const b = e.target.closest('[data-aba]'); if (b) mostrarAba(b.dataset.aba); };
  mostrarAba(abaSite);
  if (!edita) form.querySelectorAll('input,textarea,select').forEach((e) => { e.disabled = true; });
  $('#btn-publicar')?.addEventListener('click', async (ev) => {
    ev.target.disabled = true; $('.erro', form).textContent = '';
    try {
      const d = lerCampos(form, CAMPOS_SITE);
      d.whatsapp = d.whatsapp.replace(/\D/g, '');
      if (d.whatsapp && d.whatsapp.length < 10) throw new Error('WhatsApp precisa ter DDD + número.');
      await setDoc(doc(db, 'site', 'conteudo'), { ...d, atualizadoEm: serverTimestamp(), atualizadoPor: eu.uid });
      $('#site-status').textContent = 'Publicado agora. Campos vazios usam o texto padrão do site.';
      $('#previa').src = '../?v=' + Date.now();
      aviso('Site atualizado.');
    } catch (e) { $('.erro', form).textContent = msgErro(e); }
    finally { ev.target.disabled = false; }
  });
};


// ───────────────────────── usuários e permissões ─────────────────────────
function matrizHTML(perm = {}) {
  return `<div class="larga"><div class="matriz"><span class="cab" style="text-align:left">Módulo</span><span class="cab">Nenhum</span><span class="cab">Ver</span><span class="cab">Editar</span>
    ${SEM_USUARIOS.map((m) => `<span>${m.nome}</span>${['', 'ver', 'editar'].map((n) => `<input type="radio" name="p_${m.id}" value="${n}" aria-label="${m.nome}: ${n || 'nenhum'}" ${(perm[m.id] || '') === n ? 'checked' : ''}>`).join('')}`).join('')}
  </div></div>`;
}
const lerMatriz = (form) => Object.fromEntries(SEM_USUARIOS.map((m) => [m.id, form.elements['p_' + m.id].value]).filter(([, v]) => v));

function ligarPerfil(form) {
  form.elements.papel.onchange = () => {
    const p = PERFIS[form.elements.papel.value]; if (!p || form.elements.papel.value === 'personalizado') return;
    SEM_USUARIOS.forEach((m) => { form.querySelector(`[name=p_${m.id}][value="${p.permissoes[m.id] || ''}"]`).checked = true; });
  };
  form.addEventListener('change', (e) => { if (e.target.name?.startsWith('p_')) form.elements.papel.value = 'personalizado'; });
}

RENDER.usuarios = async () => {
  if (eu.papel !== 'dono') return;
  $('#topo-acoes').innerHTML = '<button class="btn btn-primario" id="btn-novo-usuario">+ Adicionar usuário</button>';
  const setup = (await getDoc(doc(db, 'config', 'setup'))).data();
  const us = await lista('usuarios');
  $('#modulo').innerHTML = `<div class="card"><div class="tabela-caixa"><table>
    <thead><tr><th>Nome</th><th>Perfil</th><th>Acessos</th><th>Situação</th><th></th></tr></thead>
    <tbody>${us.map((u) => `<tr><td><b>${esc(u.nome)}</b><br><small>${esc(u.email)}</small></td>
      <td>${chip(NOME_PAPEL[u.papel] || u.papel, u.papel === 'dono' ? COR.ouro : COR.violeta)}</td>
      <td><small>${u.papel === 'dono' ? 'Tudo, inclusive usuários' : esc(Object.entries(u.permissoes || {}).map(([k, v]) => `${MODULOS.find((m) => m.id === k)?.nome || k} (${v})`).join(', ') || 'Nenhum')}</small></td>
      <td>${u.ativo ? chip('Ativo', COR.verde) : chip('Desativado', '#6B6075')}</td>
      <td>${u.id === setup.ownerUid ? '<small>Dono principal</small>' : `<div class="acoes-linha"><button class="btn-icone" data-editar="${esc(u.id)}" aria-label="Editar">${icone('M4 20h4L19 9l-4-4L4 16zM14 6l4 4')}</button></div>`}</td></tr>`).join('')}</tbody></table></div>
    <p style="color:var(--texto3);font-size:13px;margin:14px 0 0">Ao adicionar alguém, a pessoa recebe um e-mail para criar a própria senha. Desativar bloqueia o acesso aos dados na hora.</p></div>`;
  $('#btn-novo-usuario').onclick = novoUsuario;
  $('#modulo').onclick = (e) => { const b = e.target.closest('[data-editar]'); if (b) editarUsuario(us.find((u) => u.id === b.dataset.editar)); };
};

function opcoesPerfil(sel) {
  return Object.entries(PERFIS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v.nome}</option>`).join('')
    + `<option value="dono" ${sel === 'dono' ? 'selected' : ''}>Dono (acesso total + usuários)</option>`;
}

function novoUsuario() {
  janela('Adicionar usuário', `
    <label>Nome<input name="nome" required></label><label>E-mail<input name="email" type="email" required></label>
    <label class="larga">Perfil<select name="papel">${opcoesPerfil('mestre')}</select></label>${matrizHTML(PERFIS.mestre.permissoes)}`,
  async (form) => {
    const nome = form.elements.nome.value.trim(), email = form.elements.email.value.trim().toLowerCase(), papel = form.elements.papel.value;
    // Cria a conta numa instância separada do Firebase para não derrubar a sessão do dono.
    const sec = initializeApp(firebaseConfig, 'cadastro-' + Date.now());
    const secAuth = getAuth(sec);
    try {
      const senhaTemp = crypto.getRandomValues(new Uint32Array(4)).join('-') + 'Aa!';
      const cred = await createUserWithEmailAndPassword(secAuth, email, senhaTemp);
      await setDoc(doc(db, 'usuarios', cred.user.uid), {
        nome, email, papel, permissoes: papel === 'dono' ? {} : lerMatriz(form), ativo: true,
        criadoEm: serverTimestamp(), criadoPor: eu.uid
      });
      await sendPasswordResetEmail(secAuth, email);
      aviso(`${nome} adicionado. Um e-mail para criar a senha foi enviado.`);
    } finally { await signOut(secAuth).catch(() => {}); await deleteApp(sec).catch(() => {}); }
    abrir('usuarios');
  }, { textoSalvar: 'Adicionar e enviar convite' });
  ligarPerfil($('#janela-form'));
}

function editarUsuario(u) {
  janela(`Editar ${u.nome}`, `
    <label class="larga">Perfil<select name="papel">${opcoesPerfil(u.papel)}</select></label>${matrizHTML(u.permissoes)}
    <label class="check larga"><input type="checkbox" name="ativo" ${u.ativo ? 'checked' : ''}>Acesso ativo</label>
    <button type="button" class="btn btn-secundario larga" id="btn-reset">Enviar e-mail para nova senha</button>`,
  async (form) => {
    const papel = form.elements.papel.value;
    await updateDoc(doc(db, 'usuarios', u.id), { papel, permissoes: papel === 'dono' ? {} : lerMatriz(form), ativo: form.elements.ativo.checked, atualizadoEm: serverTimestamp() });
    aviso('Permissões atualizadas.'); abrir('usuarios');
  });
  const form = $('#janela-form'); ligarPerfil(form);
  $('#btn-reset').onclick = async () => { try { await sendPasswordResetEmail(auth, u.email); aviso('E-mail enviado para ' + u.email); } catch (e) { aviso(msgErro(e)); } };
}

// ───────────────────────── ferramentas por módulo (admin/ferramentas.js) ─────────────────────────
instalar({ $, esc, chip, brl, dataBR, hoje, aviso, msgErro, db, RENDER, cache, podeVer, podeEditar, abrir, icone, urlImg,
  campoHTML, janela, comprimir, lista, crud, opObras, eu: () => eu });
