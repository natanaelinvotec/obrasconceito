// Ferramentas por módulo do painel Obras Conceito.
// Cada ferramenta é só uma descrição (campos e colunas): a tela, o formulário, a busca, o filtro por obra
// e o PDF saem prontos do motor no fim deste arquivo. Para criar uma ferramenta nova, basta acrescentar um bloco.
import {
  collection, doc, addDoc, updateDoc, deleteDoc, setDoc, getDoc, getDocs, writeBatch, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js';
import { GUIA_PADRAO, OFICIOS } from '../assets/js/guia-padrao.js';

const ETAPAS = ['Canteiro', 'Fundação', 'Estrutura', 'Alvenaria', 'Elétrica', 'Hidráulica', 'Cobertura', 'Acabamento'];
const UNIDADES = ['un', 'saco', 'm³', 'm²', 'm', 'kg', 'barra', 'chapa', 'lata', 'litro', 'rolo', 'pct'];

// ── atalhos para descrever campos ──
const F = (k, rotulo, tipo = 'text', x = {}) => ({ k, rotulo, tipo, ...x });
const obra = F('obra', 'Obra', 'obra');
const data = (k = 'data', r = 'Data') => F(k, r, 'date', { hoje: true });
const prazo = (k, r) => F(k, r, 'date', { vence: true });
const sel = (k, r, opcoes) => F(k, r, 'select', { opcoes });
const st = (...o) => sel('status', 'Situação', o);
const txt = (k, r) => F(k, r, 'textarea');
const foto = (k = 'foto', r = 'Foto') => F(k, r, 'imagem', { max: 900 });
const num = (k, r) => F(k, r, 'number');
const rs = (k, r) => F(k, r, 'number', { moeda: true });
const etapa = sel('etapa', 'Etapa', ETAPAS);
const lista = (k, r, itens) => F(k, r, 'lista', { itens });

// ── módulos novos (entram no menu e na matriz de permissões) ──
export const MODS = [
  {
    id: 'cliente', nome: 'Área do cliente', d: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-1a8 8 0 0 1 16 0v1',
    tools: [
      { id: 'aprovacoes', nome: 'Aprovações', singular: 'pedido de aprovação', resumo: 'aprovacoes',
        campos: [obra, F('titulo', 'O que precisa ser aprovado', 'text', { obrig: true, larga: true }),
          sel('tipo', 'Tipo', ['Mudança de projeto', 'Acabamento', 'Serviço extra', 'Aditivo de contrato', 'Amostra']),
          rs('valor', 'Valor (R$)'), num('impactoDias', 'Impacto no prazo (dias)'), txt('descricao', 'Explicação'), foto(),
          st('Pendente', 'Aprovado', 'Recusado'), txt('resposta', 'Resposta do dono da obra'), F('assinatura', 'Assinatura do dono da obra', 'assinatura')],
        cols: ['titulo', 'obra', 'tipo', 'valor', 'impactoDias', 'status'] },
      { id: 'perguntas', nome: 'Perguntas', singular: 'pergunta', fem: true,
        campos: [obra, etapa, txt('pergunta', 'Pergunta'), foto(), txt('resposta', 'Resposta'), st('Aberta', 'Respondida')],
        cols: ['pergunta', 'obra', 'etapa', 'resposta', 'status'] },
      { id: 'pendencias', nome: 'Vistoria de entrega', singular: 'pendência', fem: true,
        campos: [obra, F('ambiente', 'Ambiente'), F('item', 'Pendência', 'text', { obrig: true, larga: true }), foto(),
          F('responsavel', 'Responsável'), prazo('prazo', 'Prazo'), st('Aberta', 'Resolvida')],
        cols: ['item', 'obra', 'ambiente', 'responsavel', 'prazo', 'status'] },
      { id: 'garantia', nome: 'Garantia e manutenção', singular: 'registro',
        campos: [obra, sel('tipo', 'Tipo', ['Chamado de garantia', 'Lembrete de manutenção']), F('descricao', 'Descrição', 'text', { obrig: true, larga: true }),
          foto(), data(), prazo('proxima', 'Próxima manutenção ou prazo'), st('Aberto', 'Em atendimento', 'Resolvido')],
        cols: ['descricao', 'obra', 'tipo', 'proxima', 'status'] }
    ]
  },
  {
    id: 'financeiro', nome: 'Financeiro e contratos', d: 'M3 6h18v12H3zM3 10h18M7 15h4',
    tools: [
      { id: 'parcelas', nome: 'Pagamentos', singular: 'pagamento', resumo: 'parcelas', ordem: 'vencimento',
        campos: [obra, F('descricao', 'Descrição', 'text', { obrig: true }), etapa, F('vencimento', 'Vencimento', 'date'),
          rs('valorPrevisto', 'Valor previsto (R$)'), rs('valorPago', 'Valor pago (R$)'), F('pagoEm', 'Pago em', 'date'), st('A pagar', 'Pago', 'Atrasado')],
        cols: ['descricao', 'obra', 'vencimento', 'valorPrevisto', 'valorPago', 'status'] },
      { id: 'medicoes', nome: 'Medições de empreiteiros', singular: 'medição', fem: true,
        campos: [obra, F('empreiteiro', 'Empreiteiro', 'text', { obrig: true }), F('servico', 'Serviço'), F('periodo', 'Período medido'),
          rs('valorContrato', 'Valor do contrato (R$)'), num('percentual', 'Executado nesta medição (%)'), num('retencao', 'Retenção (%)'),
          F('aPagar', 'A pagar', 'calc', { calc: 'medicao' }), foto(), st('Em análise', 'Aprovada', 'Paga')],
        cols: ['empreiteiro', 'obra', 'servico', 'percentual', 'aPagar', 'status'] },
      { id: 'compras', nome: 'Pedidos de compra', singular: 'pedido de compra',
        campos: [obra, F('material', 'Material', 'text', { obrig: true }), num('quantidade', 'Quantidade'), sel('unidade', 'Unidade', UNIDADES),
          F('forn1', 'Fornecedor 1'), rs('preco1', 'Preço 1 (R$)'), F('forn2', 'Fornecedor 2'), rs('preco2', 'Preço 2 (R$)'),
          F('forn3', 'Fornecedor 3'), rs('preco3', 'Preço 3 (R$)'), F('melhor', 'Melhor preço', 'calc', { calc: 'melhorPreco' }),
          st('Solicitado', 'Cotado', 'Comprado', 'Entregue')],
        cols: ['material', 'obra', 'quantidade', 'melhor', 'status'] },
      { id: 'documentos', nome: 'Documentos', singular: 'documento',
        campos: [obra, sel('tipo', 'Tipo', ['Contrato', 'ART ou RRT', 'Alvará', 'Projeto', 'Garantia', 'Nota', 'Outro']),
          F('titulo', 'Título', 'text', { obrig: true }), F('link', 'Link do arquivo (Drive, etc.)', 'url', { larga: true }),
          foto('foto', 'Foto ou digitalização'), prazo('validade', 'Validade')],
        cols: ['titulo', 'obra', 'tipo', 'link', 'validade'] }
    ]
  },
  {
    id: 'engenharia', nome: 'Engenharia e qualidade', d: 'M4 20V8l8-5 8 5v12M9 20v-6h6v6M9 9h6',
    tools: [
      { id: 'fvs', nome: 'FVS (serviços)', singular: 'ficha de serviço', fem: true,
        campos: [data(), obra, etapa, F('servico', 'Serviço verificado', 'text', { obrig: true }), F('local', 'Local'),
          lista('itens', 'Itens conferidos', ['Prumo', 'Nível', 'Esquadro', 'Alinhamento', 'Juntas', 'Limpeza']), foto(),
          sel('resultado', 'Resultado', ['Conforme', 'Conforme com ressalva', 'Não conforme']), txt('acao', 'Ação corretiva')],
        cols: ['servico', 'obra', 'data', 'itens', 'resultado'] },
      { id: 'fvm', nome: 'FVM (materiais)', singular: 'ficha de material', fem: true,
        campos: [data(), obra, F('material', 'Material recebido', 'text', { obrig: true }), F('fornecedor', 'Fornecedor'), F('nf', 'Nota fiscal'),
          F('quantidade', 'Quantidade'), lista('itens', 'Itens conferidos', ['Quantidade confere com a nota', 'Sem avarias', 'Dentro da validade', 'Especificação correta', 'Armazenado corretamente']),
          foto(), sel('resultado', 'Resultado', ['Aceito', 'Aceito com ressalva', 'Recusado']), txt('obs', 'Observação')],
        cols: ['material', 'obra', 'data', 'itens', 'resultado'] },
      { id: 'concretagem', nome: 'Concretagem', singular: 'concretagem', fem: true,
        campos: [data(), obra, F('peca', 'Peça concretada', 'text', { obrig: true }), F('fornecedor', 'Concreteira'), F('nf', 'Nota do caminhão'),
          num('fck', 'fck do projeto (MPa)'), num('slump', 'Slump (cm)'), num('volume', 'Volume (m³)'), num('cps', 'Corpos de prova'),
          num('res7', 'Resultado 7 dias (MPa)'), num('res28', 'Resultado 28 dias (MPa)'), F('laudo', 'Resistência', 'calc', { calc: 'concreto' }), foto()],
        cols: ['peca', 'obra', 'data', 'fck', 'slump', 'laudo'] },
      { id: 'modelos', nome: 'Modelos de obra', singular: 'modelo', acao: 'usarModelo', semente: 'modelos',
        campos: [F('nome', 'Nome do modelo', 'text', { obrig: true, larga: true }),
          txt('etapas', 'Etapas, uma por linha, no formato: Etapa; descrição; dias (ex.: Fundação; sapatas e baldrame; 15)')],
        cols: ['nome', 'etapas'] }
    ]
  },
  {
    id: 'projeto', nome: 'Projeto', d: 'M4 4h16v16H4zM4 10h16M10 4v16',
    tools: [
      { id: 'pranchas', nome: 'Pranchas e revisões', singular: 'prancha', fem: true, resumo: 'pranchas',
        campos: [obra, sel('disciplina', 'Disciplina', ['Arquitetura', 'Estrutura', 'Elétrica', 'Hidráulica', 'Interiores', 'Outro']),
          F('titulo', 'Título da prancha', 'text', { obrig: true }), F('revisao', 'Revisão (ex.: R02)'), data(),
          F('link', 'Link do arquivo', 'url', { larga: true }), foto('foto', 'Imagem da prancha'), st('Vigente', 'Superada'), txt('notas', 'O que mudou nesta revisão')],
        cols: ['titulo', 'obra', 'disciplina', 'revisao', 'data', 'status'] },
      { id: 'marcacoes', nome: 'Marcações', singular: 'marcação', fem: true,
        campos: [obra, F('local', 'Local'), F('desenho', 'Foto ou planta: escolha a imagem e risque com o dedo', 'desenho'),
          F('descricao', 'O que está errado', 'text', { obrig: true, larga: true }), F('responsavel', 'Quem corrige'), st('Aberta', 'Corrigida')],
        cols: ['desenho', 'descricao', 'obra', 'local', 'responsavel', 'status'] },
      { id: 'duvidas', nome: 'Dúvidas de projeto', singular: 'dúvida', fem: true,
        campos: [obra, txt('pergunta', 'Dúvida'), foto(), F('para', 'Quem responde'), prazo('prazo', 'Responder até'), txt('resposta', 'Resposta'), st('Aberta', 'Respondida')],
        cols: ['pergunta', 'obra', 'para', 'prazo', 'status'] },
      { id: 'acabamentos', nome: 'Caderno de acabamentos', singular: 'acabamento',
        campos: [obra, F('ambiente', 'Ambiente', 'text', { obrig: true }), F('item', 'Item (piso, parede, bancada…)'), F('produto', 'Produto'),
          F('cor', 'Cor'), F('codigo', 'Código'), F('fornecedor', 'Fornecedor'), foto(), st('Sugerido', 'Aprovado pelo dono', 'Comprado')],
        cols: ['foto', 'ambiente', 'item', 'produto', 'cor', 'status'], ordem: 'ambiente' },
      { id: 'visitas', nome: 'Visitas técnicas', singular: 'visita', fem: true,
        campos: [data(), obra, F('participantes', 'Participantes', 'text', { larga: true }), txt('observacoes', 'O que foi visto'),
          foto('foto1', 'Foto 1'), foto('foto2', 'Foto 2'), txt('pendencias', 'Pendências combinadas')],
        cols: ['data', 'obra', 'participantes', 'observacoes'] }
    ]
  },
  {
    id: 'canteiro', nome: 'Canteiro', d: 'M3 20h18M6 20V10l6-4 6 4v10M10 20v-5h4v5',
    tools: [
      { id: 'tarefas', nome: 'Tarefas do dia', singular: 'tarefa', fem: true, alternar: 'feito', resumo: 'tarefas',
        campos: [data(), obra, F('tarefa', 'Tarefa', 'text', { obrig: true, larga: true }), etapa, sel('oficio', 'Ofício', ['Todos', ...OFICIOS]),
          F('responsavel', 'Responsável'), F('feito', 'Feito', 'checkbox')],
        cols: ['tarefa', 'obra', 'data', 'oficio', 'responsavel', 'feito'] },
      { id: 'presenca', nome: 'Chamada da equipe', singular: 'chamada', fem: true,
        campos: [data(), obra, txt('presentes', 'Presentes (um por linha)'), txt('ausentes', 'Ausentes (um por linha)'),
          F('total', 'Presentes', 'calc', { calc: 'presentes' }), foto('foto', 'Foto da equipe')],
        cols: ['data', 'obra', 'total', 'ausentes'] },
      { id: 'pedidos', nome: 'Pedido de material', singular: 'pedido',
        campos: [data(), obra, F('material', 'Material', 'text', { obrig: true }), num('quantidade', 'Quantidade'), sel('unidade', 'Unidade', UNIDADES),
          sel('urgencia', 'Urgência', ['Normal', 'Urgente']), foto(), st('Pedido', 'Comprado', 'Entregue', 'Conferido'),
          txt('conferencia', 'Conferência da entrega (bateu com a nota?)')],
        cols: ['material', 'obra', 'quantidade', 'unidade', 'urgencia', 'status'] },
      { id: 'requisicoes', nome: 'Almoxarifado', singular: 'retirada', fem: true,
        campos: [data(), obra, F('material', 'Material', 'text', { obrig: true }), num('quantidade', 'Quantidade'), sel('unidade', 'Unidade', UNIDADES),
          F('retiradoPor', 'Quem retirou'), etapa],
        cols: ['material', 'obra', 'data', 'quantidade', 'retiradoPor', 'etapa'] },
      { id: 'ferramentas', nome: 'Ferramentas e locação', singular: 'ferramenta', fem: true, ordem: 'item',
        campos: [F('item', 'Ferramenta ou equipamento', 'text', { obrig: true }), sel('tipo', 'Tipo', ['Própria', 'Alugada']), obra, F('comQuem', 'Está com quem'),
          F('retirada', 'Retirada', 'date'), prazo('devolucao', 'Devolver até'), F('fornecedor', 'Locadora'), st('Em uso', 'Devolvida', 'Manutenção')],
        cols: ['item', 'tipo', 'obra', 'comQuem', 'devolucao', 'status'] },
      { id: 'paralisacoes', nome: 'Chuva e paralisações', singular: 'paralisação', fem: true,
        campos: [data(), obra, sel('motivo', 'Motivo', ['Chuva', 'Falta de material', 'Falta de equipe', 'Embargo', 'Segurança', 'Outro']),
          num('horas', 'Horas paradas'), etapa, txt('obs', 'Observação')],
        cols: ['data', 'obra', 'motivo', 'horas', 'etapa'] },
      { id: 'cacambas', nome: 'Caçamba e entulho', singular: 'pedido de caçamba',
        campos: [data(), obra, sel('tipo', 'Pedido', ['Colocação', 'Troca', 'Retirada']), F('fornecedor', 'Empresa'), st('Pedido', 'Atendido'), txt('obs', 'Observação')],
        cols: ['data', 'obra', 'tipo', 'fornecedor', 'status'] },
      { id: 'ocorrencias', nome: 'Ocorrências', singular: 'ocorrência', fem: true,
        campos: [data(), obra, F('titulo', 'O que aconteceu', 'text', { obrig: true, larga: true }), txt('descricao', 'Detalhes'), foto(),
          sel('gravidade', 'Gravidade', ['Baixa', 'Média', 'Alta']), st('Aberta', 'Resolvida')],
        cols: ['titulo', 'obra', 'data', 'gravidade', 'status'] },
      { id: 'chamados', nome: 'Chamados do QR', singular: 'chamado', col: 'chamados', semNovo: true, ordem: 'criadoEm',
        campos: [sel('tipo', 'Tipo', ['Dúvida', 'Faltou material', 'Quase-acidente', 'Produção do dia']), F('obra', 'Obra'), F('oficio', 'Ofício'),
          txt('texto', 'Mensagem'), F('nome', 'Quem enviou'), st('Aberto', 'Resolvido')],
        cols: ['tipo', 'texto', 'obra', 'oficio', 'nome', 'status'] },
      { id: 'qr', nome: 'QR do canteiro', custom: 'qr' }
    ]
  },
  {
    id: 'execucao', nome: 'Execução por ofício', d: 'M14 4l6 6-9 9H5v-6zM12 6l6 6',
    tools: [
      { id: 'guia', nome: 'Guia por ofício', singular: 'guia', col: 'guia', semente: 'guia', ordem: 'oficio',
        campos: [sel('oficio', 'Ofício', OFICIOS), sel('etapa', 'Etapa', ETAPAS), F('titulo', 'Título', 'text', { obrig: true, larga: true }),
          txt('passos', 'Passo a passo (um por linha)'), txt('traco', 'Traços, consumos e medidas (um por linha)'), txt('checklist', 'Checklist de qualidade (um por linha)'),
          foto('foto', 'Foto de referência'), F('video', 'Link de vídeo curto', 'url', { larga: true })],
        cols: ['oficio', 'etapa', 'titulo', 'passos'] },
      { id: 'producao', nome: 'Produção do dia', singular: 'produção', fem: true,
        campos: [data(), obra, F('trabalhador', 'Trabalhador', 'text', { obrig: true }), sel('oficio', 'Ofício', OFICIOS), F('servico', 'Serviço'),
          num('quantidade', 'Quantidade'), sel('unidade', 'Unidade', ['m²', 'm', 'un', 'm³']), rs('valorUnit', 'Valor por unidade (R$)'),
          F('total', 'Total', 'calc', { calc: 'producao' })],
        cols: ['trabalhador', 'obra', 'data', 'servico', 'quantidade', 'unidade', 'total'] }
    ]
  },
  {
    id: 'marketing', nome: 'Marketing', d: 'M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
    tools: [
      { id: 'fotos', nome: 'Banco de fotos', singular: 'foto', fem: true, acao: 'marcaDagua', ordem: 'titulo',
        campos: [obra, F('titulo', 'Título', 'text', { obrig: true }), foto(), F('autorizada', 'O dono da obra autorizou o uso', 'checkbox'),
          F('autorizadoPor', 'Quem autorizou'), txt('legenda', 'Legenda para o post')],
        cols: ['foto', 'titulo', 'obra', 'autorizada', 'legenda'] },
      { id: 'marcos', nome: 'Calendário de marcos', singular: 'marco',
        campos: [obra, sel('marco', 'Marco', ['Início da obra', 'Fundação pronta', 'Laje', 'Cobertura', 'Acabamento', 'Entrega das chaves', 'Outro']),
          data(), st('Previsto', 'Aconteceu', 'Publicado'), txt('ideia', 'Ideia de post')],
        cols: ['marco', 'obra', 'data', 'status', 'ideia'] },
      { id: 'depoimentos', nome: 'Depoimentos', singular: 'depoimento',
        campos: [obra, F('cliente', 'Nome do cliente', 'text', { obrig: true }), txt('texto', 'Depoimento, com as palavras do cliente'),
          F('autorizado', 'O cliente autorizou publicar', 'checkbox'), data()],
        cols: ['cliente', 'obra', 'texto', 'autorizado', 'data'] },
      { id: 'contatos', nome: 'Contatos do site', singular: 'contato', col: 'leads', semNovo: true, ordem: 'criadoEm',
        campos: [F('nome', 'Nome'), F('telefone', 'Telefone'), txt('mensagem', 'Mensagem'), st('Novo', 'Em contato', 'Fechado', 'Sem interesse')],
        cols: ['nome', 'telefone', 'mensagem', 'status'] },
      { id: 'portfolio', nome: 'Portfólio do site', singular: 'obra entregue', fem: true, col: 'portfolio', ordem: 'titulo',
        campos: [F('titulo', 'Nome da obra', 'text', { obrig: true }), F('cidade', 'Cidade'), F('ano', 'Ano'), txt('descricao', 'Descrição curta'),
          foto(), F('publicar', 'Mostrar no site', 'checkbox')],
        cols: ['foto', 'titulo', 'cidade', 'ano', 'publicar'] }
    ]
  }
];

// ── abas novas dentro do módulo Segurança (que já existia) ──
export const ABAS_SEGURANCA = [
  { id: 'checklist', nome: 'Checklist diário', legado: 'seguranca' },
  { id: 'apr', nome: 'APR e permissão de trabalho', singular: 'permissão de trabalho', fem: true,
    campos: [data(), obra, F('atividade', 'Atividade', 'text', { obrig: true, larga: true }),
      sel('tipo', 'Tipo', ['Trabalho em altura', 'Eletricidade', 'Escavação', 'Trabalho a quente', 'Espaço confinado', 'Içamento de carga']),
      txt('riscos', 'Riscos identificados'), txt('medidas', 'Medidas de controle'), F('equipe', 'Equipe autorizada', 'text', { larga: true }),
      prazo('validade', 'Válida até'), F('assinatura', 'Assinatura do responsável', 'assinatura'), st('Liberada', 'Encerrada', 'Suspensa')],
    cols: ['atividade', 'obra', 'tipo', 'validade', 'status'] },
  { id: 'dds', nome: 'DDS', singular: 'DDS',
    campos: [data(), obra, F('tema', 'Tema do dia', 'text', { obrig: true, larga: true }), txt('resumo', 'Resumo'),
      txt('participantes', 'Participantes (um por linha)'), F('total', 'Presentes', 'calc', { calc: 'participantes' }), foto('foto', 'Foto da equipe')],
    cols: ['data', 'tema', 'obra', 'total'] },
  { id: 'epi', nome: 'Ficha de EPI', singular: 'entrega de EPI', fem: true, ordem: 'trabalhador',
    campos: [F('trabalhador', 'Trabalhador', 'text', { obrig: true }), F('funcao', 'Função'), F('empresa', 'Empresa'), F('epi', 'EPI entregue', 'text', { obrig: true }),
      F('ca', 'Número do CA'), F('entrega', 'Entregue em', 'date', { hoje: true }), prazo('validade', 'Validade ou troca'), F('assinatura', 'Assinatura do trabalhador', 'assinatura')],
    cols: ['trabalhador', 'epi', 'ca', 'entrega', 'validade'] },
  { id: 'vencimentos', nome: 'Documentos e treinamentos', singular: 'documento', resumo: 'vencimentos', ordem: 'validade',
    campos: [F('trabalhador', 'Trabalhador', 'text', { obrig: true }), F('empresa', 'Empresa'),
      sel('tipo', 'Documento', ['ASO', 'NR-35 (altura)', 'NR-10 (eletricidade)', 'NR-18', 'NR-12 (máquinas)', 'NR-33 (espaço confinado)', 'Integração', 'Outro']),
      F('emissao', 'Emitido em', 'date'), prazo('validade', 'Vence em'), foto('foto', 'Foto do documento')],
    cols: ['trabalhador', 'empresa', 'tipo', 'validade'] },
  { id: 'inspecoes', nome: 'Inspeções', singular: 'inspeção', fem: true,
    campos: [data(), obra, sel('equipamento', 'Equipamento', ['Andaime', 'Extintor', 'Quadro elétrico', 'Betoneira', 'Guincho', 'Serra circular', 'Escada']),
      lista('itens', 'Itens conferidos', ['Estado geral bom', 'Proteções instaladas', 'Sinalização', 'Ligação elétrica e aterramento', 'Dentro da validade']),
      foto(), sel('resultado', 'Resultado', ['Liberado', 'Interditado']), prazo('proxima', 'Próxima inspeção')],
    cols: ['equipamento', 'obra', 'data', 'itens', 'resultado', 'proxima'] },
  { id: 'terceiros', nome: 'Terceiros', singular: 'empresa terceirizada', fem: true, ordem: 'empresa',
    campos: [F('empresa', 'Empresa', 'text', { obrig: true }), F('responsavel', 'Responsável'), F('servico', 'Serviço'), obra,
      lista('itens', 'Documentos entregues', ['Contrato', 'PGR', 'PCMSO', 'ASO dos trabalhadores', 'Treinamentos de NR', 'Ficha de EPI', 'Integração feita']),
      st('Pendente', 'Liberado', 'Bloqueado')],
    cols: ['empresa', 'servico', 'obra', 'itens', 'status'] },
  { id: 'emergencia', nome: 'Plano de emergência', singular: 'contato de emergência', ordem: 'contato',
    campos: [obra, F('contato', 'Contato', 'text', { obrig: true }), F('telefone', 'Telefone', 'tel'),
      sel('tipo', 'Tipo', ['SAMU 192', 'Bombeiros 193', 'Hospital', 'Responsável da obra', 'Outro']), txt('obs', 'Como chegar ou observação')],
    cols: ['contato', 'telefone', 'tipo', 'obra'] }
];

// Permissões novas de cada perfil pronto (somam às que o perfil já tinha).
export const PERMISSOES_EXTRAS = {
  arquiteto: { projeto: 'editar', cliente: 'editar', engenharia: 'ver' },
  mestre: { canteiro: 'editar', execucao: 'editar', engenharia: 'ver', projeto: 'ver' },
  tecnico: { canteiro: 'ver', execucao: 'ver' },
  cliente: { cliente: 'editar', financeiro: 'ver', projeto: 'ver' },
  marketing: { marketing: 'editar' }
};

const SEMENTES = {
  guia: GUIA_PADRAO,
  modelos: [
    { nome: 'Casa térrea', etapas: 'Canteiro; limpeza, tapume e ligações provisórias; 7\nFundação; sapatas e baldrame; 20\nEstrutura; pilares, vigas e laje; 30\nAlvenaria; paredes; 25\nCobertura; telhado; 15\nElétrica; eletrodutos e fiação; 15\nHidráulica; água e esgoto; 15\nAcabamento; reboco, piso, pintura e louças; 45' },
    { nome: 'Sobrado', etapas: 'Canteiro; limpeza, tapume e ligações provisórias; 7\nFundação; sapatas e baldrame; 25\nEstrutura; térreo e primeira laje; 35\nAlvenaria; paredes do térreo; 20\nEstrutura; pavimento superior e laje de cobertura; 35\nAlvenaria; paredes do superior; 20\nCobertura; telhado; 15\nElétrica; eletrodutos e fiação; 20\nHidráulica; água e esgoto; 20\nAcabamento; reboco, piso, pintura e louças; 60' },
    { nome: 'Reforma', etapas: 'Canteiro; proteção e demolições; 7\nAlvenaria; novas paredes e fechamentos; 10\nElétrica; revisão e novos pontos; 10\nHidráulica; revisão e novos pontos; 10\nAcabamento; revestimentos, pintura e louças; 30' }
  ]
};

// ───────────────────────── motor ─────────────────────────
export function instalar(h) {
  const { $, esc, chip, brl, dataBR, hoje, aviso, msgErro, db, RENDER, cache, podeVer, podeEditar, abrir, icone, urlImg } = h;
  // Quem abre o painel com a página antiga guardada no aparelho ainda não tem estes dois blocos: cria na hora.
  if (!$('#abas-mod')) $('#modulo').insertAdjacentHTML('beforebegin', '<div id="abas-mod"></div>');
  if (!$('#impressao')) document.body.insertAdjacentHTML('beforeend', '<div id="impressao"></div>');
  if (![...document.styleSheets].some((f) => (f.href || '').includes('admin.css?v=3'))) document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="admin.css?v=3">');
  const MOD = Object.fromEntries(MODS.map((m) => [m.id, m]));
  MOD.seguranca = { id: 'seguranca', tools: ABAS_SEGURANCA };
  const caminho = (mod, t) => t.col || `ferramentas/${mod}/${t.id}`;

  const VERDE = '#17864A', LARANJA = '#C9500A', VERMELHO = '#B42330', CINZA = '#5A616B', AZUL = '#0B7C8E';
  const corEstado = (v) => /^(aprovad|conclu|resolvid|respondid|ok|entregue|conferid|conforme$|aceito$|liberad|pago|paga|vigente|devolvid|atendid|corrigid|aconteceu|publicad|comprad|fechad)/i.test(v) ? VERDE
    : /^(recusad|não conforme|vencid|atrasad|bloquead|interditad|suspens|alta|urgente|sem interesse)/i.test(v) ? VERMELHO
    : /^(pendente|abert|a pagar|em análise|pedido|solicitad|novo|sugerid|previsto|superada|média|em uso)/i.test(v) ? LARANJA : CINZA;
  const diasAte = (s) => (s ? Math.round((new Date(s + 'T12:00:00') - new Date(hoje() + 'T12:00:00')) / 864e5) : null);
  const chipPrazo = (s) => { const d = diasAte(s); return d === null ? '' : d < 0 ? chip(`Vencido há ${-d} d`, VERMELHO) : d <= 30 ? chip(d === 0 ? 'Vence hoje' : `Vence em ${d} d`, LARANJA) : chip('Em dia', VERDE); };
  const linhas = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const n = (v) => Number(v) || 0;

  // colunas calculadas
  const CALC = {
    medicao: (r) => brl(n(r.valorContrato) * n(r.percentual) / 100 * (1 - n(r.retencao) / 100)),
    melhorPreco: (r) => { const p = [[r.forn1, r.preco1], [r.forn2, r.preco2], [r.forn3, r.preco3]].filter(([, v]) => n(v) > 0).sort((a, b) => a[1] - b[1])[0]; return p ? `${brl(p[1])} · ${esc(p[0] || 'sem nome')}` : '—'; },
    concreto: (r) => (n(r.res28) ? (n(r.res28) >= n(r.fck) ? chip('Atingiu o fck', VERDE) : chip('Abaixo do fck', VERMELHO)) : chip('Aguardando 28 dias', CINZA)),
    presentes: (r) => String(linhas(r.presentes).length),
    participantes: (r) => String(linhas(r.participantes).length),
    producao: (r) => brl(n(r.quantidade) * n(r.valorUnit))
  };
  // números de resumo no topo de algumas ferramentas
  const RESUMO = {
    aprovacoes: (d) => [['Aguardando o dono', d.filter((r) => r.status === 'Pendente').length, LARANJA], ['Aprovado', brl(d.filter((r) => r.status === 'Aprovado').reduce((s, r) => s + n(r.valor), 0)), VERDE],
      ['Dias somados ao prazo', d.filter((r) => r.status === 'Aprovado').reduce((s, r) => s + n(r.impactoDias), 0), AZUL]],
    parcelas: (d) => { const prev = d.reduce((s, r) => s + n(r.valorPrevisto), 0), pago = d.reduce((s, r) => s + n(r.valorPago), 0);
      return [['Previsto', brl(prev), AZUL], ['Pago', brl(pago), VERDE], ['Falta pagar', brl(prev - pago), LARANJA], ['Vencidos', d.filter((r) => r.status !== 'Pago' && diasAte(r.vencimento) < 0 && r.vencimento).length, VERMELHO]]; },
    vencimentos: (d) => [['Vencidos', d.filter((r) => diasAte(r.validade) < 0 && r.validade).length, VERMELHO], ['Vencem em 30 dias', d.filter((r) => { const x = diasAte(r.validade); return x !== null && x >= 0 && x <= 30; }).length, LARANJA], ['Em dia', d.filter((r) => diasAte(r.validade) > 30).length, VERDE]],
    tarefas: (d) => { const h2 = d.filter((r) => r.data === hoje()); return [['Tarefas de hoje', h2.length, AZUL], ['Feitas hoje', h2.filter((r) => r.feito).length, VERDE], ['Atrasadas', d.filter((r) => !r.feito && r.data < hoje()).length, VERMELHO]]; },
    pranchas: (d) => [['Vigentes', d.filter((r) => r.status === 'Vigente').length, VERDE], ['Superadas', d.filter((r) => r.status === 'Superada').length, CINZA]]
  };

  // ── campos que o painel antigo não tinha: checklist, assinatura, desenho sobre foto, obra, link ──
  function campoX(c, v) {
    if (c.tipo === 'calc') return '';
    if (c.tipo === 'obra') return h.campoHTML({ ...c, tipo: 'select', opcoes: h.opObras }, v);
    if (c.tipo === 'lista') return `<fieldset class="larga lista-check"><legend>${esc(c.rotulo)}</legend>${c.itens.map((i) => `<label class="check"><input type="checkbox" name="${c.k}" value="${esc(i)}" ${(v || []).includes(i) ? 'checked' : ''}>${esc(i)}</label>`).join('')}</fieldset>`;
    if (c.tipo === 'assinatura' || c.tipo === 'desenho') {
      const des = c.tipo === 'desenho';
      return `<div class="larga quadro"><span>${esc(c.rotulo)}</span>${des ? '<input type="file" accept="image/*" data-fundo>' : ''}
        <canvas width="640" height="${des ? 420 : 170}" data-quadro="${c.k}" data-cor="${des ? '#E5341D' : '#16181C'}"></canvas>
        <input type="hidden" name="${c.k}" value="${esc(v || '')}"><button type="button" class="btn-link" data-limpar>Limpar</button></div>`;
    }
    const html = h.campoHTML(c, v);
    // ditado por voz nos campos de texto longo (Chrome e Edge)
    return c.tipo === 'textarea' && (window.SpeechRecognition || window.webkitSpeechRecognition) ? html.replace('</label>', `<button type="button" class="btn-voz" data-voz="${c.k}" aria-label="Ditar por voz">🎙 Ditar</button></label>`) : html;
  }
  function ligarExtras(form) {
    form.querySelectorAll('[data-quadro]').forEach((cv) => {
      const ctx = cv.getContext('2d'), oculto = form.elements[cv.dataset.quadro], caixa = cv.parentElement;
      const guardar = () => { oculto.value = cv.toDataURL('image/webp', 0.7); };
      const fundo = (src, salvar) => { const im = new Image(); im.onload = () => { const e = Math.min(cv.width / im.width, cv.height / im.height); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, (cv.width - im.width * e) / 2, (cv.height - im.height * e) / 2, im.width * e, im.height * e); if (salvar) guardar(); }; im.src = src; };
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      if (oculto.value) fundo(oculto.value);
      ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = cv.dataset.cor;
      let riscando = false;
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
      cv.addEventListener('pointerdown', (e) => { riscando = true; cv.setPointerCapture(e.pointerId); ctx.strokeStyle = cv.dataset.cor; ctx.beginPath(); ctx.moveTo(...pos(e)); });
      cv.addEventListener('pointermove', (e) => { if (!riscando) return; ctx.lineTo(...pos(e)); ctx.stroke(); });
      cv.addEventListener('pointerup', () => { if (riscando) { riscando = false; guardar(); } });
      caixa.querySelector('[data-limpar]').onclick = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); oculto.value = ''; };
      caixa.querySelector('[data-fundo]')?.addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) fundo(await h.comprimir(f, 900), true); });
    });
    form.querySelectorAll('[data-voz]').forEach((b) => { b.onclick = () => {
      const R = window.SpeechRecognition || window.webkitSpeechRecognition, rec = new R(); rec.lang = 'pt-BR';
      b.textContent = '● Ouvindo…';
      rec.onresult = (e) => { const el = form.elements[b.dataset.voz]; el.value = (el.value ? el.value + ' ' : '') + e.results[0][0].transcript; };
      rec.onend = () => { b.textContent = '🎙 Ditar'; }; rec.onerror = rec.onend; rec.start();
    }; });
  }
  function ler(form, campos) {
    const d = {};
    for (const c of campos) {
      if (c.tipo === 'calc') continue;
      if (c.tipo === 'lista') d[c.k] = [...form.querySelectorAll(`[name="${c.k}"]:checked`)].map((i) => i.value);
      else if (c.tipo === 'checkbox') d[c.k] = form.elements[c.k].checked;
      else if (c.tipo === 'number') d[c.k] = form.elements[c.k].value === '' ? null : Number(form.elements[c.k].value);
      else d[c.k] = form.elements[c.k].value.trim();
    }
    return d;
  }
  const ehImg = (c) => ['imagem', 'assinatura', 'desenho'].includes(c.tipo);
  function celula(c, r, primeira) {
    const v = r[c.k];
    if (c.tipo === 'calc') return CALC[c.calc](r);
    if (ehImg(c)) return v ? `<img class="mini" src="${esc(urlImg(v))}" alt="">` : '';
    if (c.tipo === 'date') return `${dataBR(v)}${c.vence ? '<br>' + chipPrazo(v) : ''}`;
    if (c.tipo === 'checkbox') return v ? chip('Sim', VERDE) : chip('Não', CINZA);
    if (c.tipo === 'lista') return chip(`${(v || []).length} de ${c.itens.length}`, (v || []).length === c.itens.length ? VERDE : LARANJA);
    if (c.tipo === 'number') return v == null ? '—' : (c.moeda ? brl(v) : esc(v));
    if (c.tipo === 'url') return v ? `<a href="${esc(v)}" target="_blank" rel="noopener">Abrir</a>` : '—';
    if (c.tipo === 'select' && ['status', 'resultado', 'urgencia', 'gravidade'].includes(c.k)) return chip(v || '—', corEstado(v || ''));
    const t = esc(String(v ?? '').slice(0, 110)) || '—';
    return primeira ? `<b>${t}</b>` : (c.tipo === 'textarea' ? `<small>${t}</small>` : t);
  }
  const ordemDe = (r, k) => { const v = r[k]; return v?.seconds ?? v ?? ''; };

  // PDF de um registro: monta uma folha limpa e chama a impressão do navegador ("Salvar como PDF")
  function pdfRegistro(t, r) {
    const el = $('#impressao');
    el.innerHTML = `<header><img src="../assets/img/logo.svg" alt=""><div><b>Obras Conceito</b><span>${esc(t.nome)}${r.obra ? ' · ' + esc(r.obra) : ''}</span></div></header>
      <dl>${t.campos.map((c) => { const v = r[c.k]; if (c.tipo !== 'calc' && (v == null || v === '' || (Array.isArray(v) && !v.length))) return '';
        const val = c.tipo === 'calc' ? CALC[c.calc](r) : ehImg(c) ? `<img src="${esc(urlImg(v))}" alt="">` : c.tipo === 'date' ? dataBR(v) : c.tipo === 'checkbox' ? (v ? 'Sim' : 'Não')
          : c.tipo === 'lista' ? c.itens.map((i) => `${v.includes(i) ? '☑' : '☐'} ${esc(i)}`).join('<br>') : c.moeda ? brl(v) : esc(v).replace(/\n/g, '<br>');
        return `<div class="${ehImg(c) || c.tipo === 'textarea' || c.tipo === 'lista' ? 'larga' : ''}"><dt>${esc(c.rotulo)}</dt><dd>${val}</dd></div>`; }).join('')}</dl>
      <footer>Registrado por ${esc(r.autor || '—')} · impresso em ${new Date().toLocaleString('pt-BR')}</footer>`;
    document.body.classList.add('imprime-um');
    const fim = () => { document.body.classList.remove('imprime-um'); removeEventListener('afterprint', fim); };
    addEventListener('afterprint', fim);
    setTimeout(() => print(), 150);
  }

  // ações especiais de linha
  const ACAO = {
    usarModelo: { rotulo: 'Usar numa obra', fn: (r) => {
      h.janela('Criar as etapas da obra a partir do modelo', campoX(obra) + h.campoHTML(F('inicio', 'Começa em', 'date', { hoje: true })), async (form) => {
        const lote = writeBatch(db); let dia = new Date(form.elements.inicio.value + 'T12:00:00');
        const iso = (d) => d.toISOString().slice(0, 10);
        linhas(r.etapas).forEach((l) => { const [e, desc, dias] = l.split(';').map((x) => x.trim()); const fim = new Date(dia.getTime() + (n(dias) || 7) * 864e5);
          lote.set(doc(collection(db, 'etapas')), { obra: form.elements.obra.value, etapa: ETAPAS.includes(e) ? e : 'Acabamento', descricao: desc || e, inicioPrev: iso(dia), fimPrev: iso(fim), status: 'A iniciar', avanco: 0, autor: h.eu().nome || h.eu().email, criadoEm: serverTimestamp() });
          dia = fim; });
        await lote.commit(); aviso('Etapas criadas no cronograma.'); location.hash = 'etapas';
      }, { textoSalvar: 'Criar etapas' });
    } },
    marcaDagua: { rotulo: 'Baixar com marca', fn: (r) => {
      if (!r.foto) return aviso('Este registro não tem foto.');
      const im = new Image(); im.onload = () => {
        const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const c = cv.getContext('2d'); c.drawImage(im, 0, 0);
        const fs = Math.round(im.width / 22); c.font = `700 ${fs}px Inter, sans-serif`; c.textAlign = 'right'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = fs / 3;
        c.fillStyle = 'rgba(255,255,255,.92)'; c.fillText('obrasconceito', im.width - fs * 0.7, im.height - fs * 0.7);
        const a = document.createElement('a'); a.href = cv.toDataURL('image/jpeg', 0.9); a.download = (r.titulo || 'foto').replace(/[^\p{L}\p{N} _-]/gu, '') + '.jpg'; a.click();
      }; im.src = urlImg(r.foto);
    } }
  };

  async function tabela(modId, t) {
    const edita = podeEditar(modId), col = caminho(modId, t);
    if (t.campos.some((c) => c.tipo === 'obra')) await h.lista('obras').catch(() => { cache.obras = []; });
    let dados = (await getDocs(collection(db, col))).docs.map((d) => ({ id: d.id, ...d.data() }));
    const k = t.ordem || (t.campos.find((c) => c.k === 'data') ? 'data' : t.campos[0].k), desc = k === 'criadoEm' || t.campos.find((c) => c.k === k)?.tipo === 'date' && k === 'data';
    dados.sort((a, b) => String(ordemDe(a, k)).localeCompare(String(ordemDe(b, k)), 'pt-BR', { numeric: true })); if (desc) dados.reverse();
    const temObra = t.campos.some((c) => c.k === 'obra'), obras = [...new Set(dados.map((r) => r.obra).filter(Boolean))].sort();
    $('#topo-acoes').innerHTML = `${temObra && obras.length > 1 ? `<select class="busca" id="f-obra" aria-label="Filtrar por obra"><option value="">Todas as obras</option>${obras.map((o) => `<option>${esc(o)}</option>`).join('')}</select>` : ''}
      <input class="busca" type="search" placeholder="Buscar…" id="busca"><button class="btn btn-secundario" id="btn-pdf">PDF da lista</button>
      ${edita && !t.semNovo ? `<button class="btn btn-primario" id="btn-novo">+ ${t.fem ? 'Nova' : 'Novo'} ${esc(t.singular)}</button>` : ''}`;
    const cols = (t.cols || t.campos.slice(0, 5).map((c) => c.k)).map((kk) => t.campos.find((c) => c.k === kk)).filter(Boolean);
    const form = (reg) => {
      h.janela(`${reg ? 'Editar' : (t.fem ? 'Nova' : 'Novo')} ${t.singular}`, t.campos.map((c) => campoX(c, reg?.[c.k])).join(''), async (f) => {
        const d = { ...ler(f, t.campos), atualizadoEm: serverTimestamp(), atualizadoPor: h.eu().uid };
        if (reg) await updateDoc(doc(db, col, reg.id), d); else await addDoc(collection(db, col), { ...d, autor: h.eu().nome || h.eu().email, criadoEm: serverTimestamp() });
        aviso('Salvo.'); abrir(`${modId}/${t.id}`);
      });
      ligarExtras($('#janela-form'));
    };
    const desenhar = () => {
      const f = ($('#busca').value || '').toLowerCase(), fo = $('#f-obra')?.value || '';
      const vis = dados.filter((r) => (!fo || r.obra === fo) && (!f || JSON.stringify({ ...r, foto: 0, foto1: 0, foto2: 0, assinatura: 0, desenho: 0 }).toLowerCase().includes(f)));
      const kpis = t.resumo ? RESUMO[t.resumo](vis) : [];
      const semente = !dados.length && edita && t.semente ? `<p style="text-align:center"><button class="btn btn-primario" id="btn-semente">Carregar ${t.semente === 'guia' ? 'o guia padrão dos 6 ofícios' : 'os 3 modelos prontos'}</button></p>` : '';
      $('#modulo').innerHTML = `${kpis.length ? `<div class="grade">${kpis.map(([a, b, c]) => `<div class="card kpi"><span><i style="background:${c}"></i>${a}</span><b>${esc(b)}</b></div>`).join('')}</div>` : ''}
        <div class="card">${vis.length ? `<div class="tabela-caixa"><table><thead><tr>${cols.map((c) => `<th scope="col">${esc(ehImg(c) ? '' : c.rotulo.split(' (')[0])}</th>`).join('')}<th></th></tr></thead>
        <tbody>${vis.map((r) => `<tr>${cols.map((c, i) => `<td>${celula(c, r, i === cols.findIndex((x) => !ehImg(x)))}</td>`).join('')}<td><div class="acoes-linha">
          ${edita && t.alternar ? `<button class="btn-icone" data-alternar="${r.id}" aria-label="${r[t.alternar] ? 'Desmarcar' : 'Marcar como feito'}" title="Marcar como feito">${icone('M5 12l5 5 9-10')}</button>` : ''}
          ${t.acao ? `<button class="btn-link" data-acao-linha="${r.id}">${ACAO[t.acao].rotulo}</button>` : ''}
          <button class="btn-icone" data-pdf="${r.id}" aria-label="PDF" title="PDF deste registro">${icone('M6 2h9l5 5v15H6zM14 2v6h6M9 14h6M9 18h6')}</button>
          ${edita ? `<button class="btn-icone" data-editar="${r.id}" aria-label="Editar">${icone('M4 20h4L19 9l-4-4L4 16zM14 6l4 4')}</button>
          <button class="btn-icone" data-apagar="${r.id}" aria-label="Apagar">${icone('M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`
        : `<p class="vazio">${t.fem ? 'Nenhuma' : 'Nenhum'} ${esc(t.singular)} ${f || fo ? 'com esse filtro' : 'por aqui ainda'}.</p>${semente}`}</div>`;
      if ($('#btn-semente')) $('#btn-semente').onclick = async () => { const lote = writeBatch(db); SEMENTES[t.semente].forEach((s) => lote.set(doc(collection(db, col)), { ...s, autor: 'Padrão Obras Conceito', criadoEm: serverTimestamp() })); await lote.commit(); aviso('Carregado. Agora é só adaptar.'); abrir(`${modId}/${t.id}`); };
    };
    desenhar();
    $('#busca').oninput = desenhar; if ($('#f-obra')) $('#f-obra').onchange = desenhar;
    $('#btn-pdf').onclick = () => print();
    if ($('#btn-novo')) $('#btn-novo').onclick = () => form();
    $('#modulo').onclick = async (e) => {
      const alvo = (a) => { const b = e.target.closest(`[data-${a}]`); return b && dados.find((r) => r.id === b.dataset[a.replace(/-(.)/g, (_, c) => c.toUpperCase())]); };
      let r;
      try {
        if ((r = alvo('pdf'))) return pdfRegistro(t, r);
        if ((r = alvo('acao-linha'))) return ACAO[t.acao].fn(r);
        if ((r = alvo('editar'))) return form(r);
        if ((r = alvo('alternar'))) { await updateDoc(doc(db, col, r.id), { [t.alternar]: !r[t.alternar] }); return abrir(`${modId}/${t.id}`); }
        if ((r = alvo('apagar')) && confirm(`Apagar ${t.fem ? 'esta' : 'este'} ${t.singular}? Não dá para desfazer.`)) { await deleteDoc(doc(db, col, r.id)); aviso('Apagado.'); abrir(`${modId}/${t.id}`); }
      } catch (err) { aviso(msgErro(err)); }
    };
  }

  // QR do canteiro: cada obra tem um endereço público com as tarefas do dia e o guia por ofício
  async function telaQR() {
    const obras = await h.lista('obras'), edita = podeEditar('canteiro');
    const link = (o) => new URL(`../obra/?o=${o.id}`, location.href).href;
    $('#modulo').innerHTML = `<div class="card">${obras.length ? `<p style="margin-top:0;color:var(--texto2)">Imprima o QR e cole no canteiro. Pedreiro, eletricista, encanador e os outros ofícios abrem pelo celular, sem senha: veem o que fazer hoje, o passo a passo do ofício e avisam o mestre de dúvida, falta de material ou quase-acidente.</p>
      <div class="tabela-caixa"><table><tbody>${obras.map((o) => `<tr><td><b>${esc(o.nome)}</b><br><small>${esc(link(o))}</small></td><td><div class="acoes-linha">
      ${edita ? `<button class="btn btn-secundario" data-cfg="${o.id}">Recados do dia</button>` : ''}<button class="btn btn-primario" data-ver="${o.id}">Ver QR</button></div></td></tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Cadastre uma obra primeiro.</p>'}</div>`;
    $('#modulo').onclick = async (e) => {
      const cfg = e.target.closest('[data-cfg]'), ver = e.target.closest('[data-ver]');
      const o = obras.find((x) => x.id === (cfg || ver)?.dataset[cfg ? 'cfg' : 'ver']); if (!o) return;
      try {
        if (cfg) {
          const s = await getDoc(doc(db, 'qr', o.id)), a = s.exists() ? s.data() : {};
          const campos = [txt('hoje', 'O que fazer hoje (uma tarefa por linha)'), F('aviso', 'Recado do mestre', 'text', { larga: true }), F('emergencia', 'Telefone de emergência da obra', 'tel')];
          h.janela(`Recados do dia · ${o.nome}`, campos.map((c) => campoX(c, a[c.k])).join(''), async (f) => { await setDoc(doc(db, 'qr', o.id), { ...ler(f, campos), obra: o.nome, atualizadoEm: serverTimestamp() }); aviso('Publicado no QR.'); });
          ligarExtras($('#janela-form'));
        } else {
          if (!(await getDoc(doc(db, 'qr', o.id))).exists() && edita) await setDoc(doc(db, 'qr', o.id), { obra: o.nome, hoje: '', aviso: '', emergencia: '', atualizadoEm: serverTimestamp() });
          let svg = '';
          try { if (!window.qrcode) await new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.onload = ok; s.onerror = erro; document.head.append(s); });
            const q = window.qrcode(0, 'M'); q.addData(link(o)); q.make(); svg = q.createSvgTag({ cellSize: 7, margin: 2 }); } catch { svg = '<p>Não foi possível desenhar o QR agora. Use o endereço abaixo.</p>'; }
          const el = $('#impressao');
          el.innerHTML = `<div class="folha-qr"><img src="../assets/img/logo.svg" alt=""><h1>${esc(o.nome)}</h1><p>Aponte a câmera do celular</p>${svg}<p><b>O que fazer hoje, passo a passo do seu ofício e avisos ao mestre</b></p><small>${esc(link(o))}</small></div>`;
          h.janela(`QR · ${o.nome}`, `<div class="larga" style="text-align:center">${svg}<p><a href="${esc(link(o))}" target="_blank" rel="noopener">${esc(link(o))}</a></p></div>`, async () => {
            document.body.classList.add('imprime-um'); const fim = () => { document.body.classList.remove('imprime-um'); removeEventListener('afterprint', fim); }; addEventListener('afterprint', fim); setTimeout(() => print(), 150);
          }, { textoSalvar: 'Imprimir o QR' });
        }
      } catch (err) { aviso(msgErro(err)); }
    };
  }

  // tela de um módulo com abas
  async function tela(modId, toolId) {
    const tools = MOD[modId].tools, t = tools.find((x) => x.id === toolId) || tools[0];
    $('#abas-mod').innerHTML = `<nav class="abas" role="tablist">${tools.map((x) => `<button type="button" role="tab" aria-selected="${x === t}" data-ir="${modId}/${x.id}">${esc(x.nome)}</button>`).join('')}</nav>`;
    $('#abas-mod').onclick = (e) => { const b = e.target.closest('[data-ir]'); if (b) location.hash = b.dataset.ir; };
    $('#topo-titulo').textContent = t.nome;
    if (t.legado) return h.crud(t.legado)();
    if (t.custom === 'qr') return telaQR();
    return tabela(modId, t);
  }
  [...MODS.map((m) => m.id), 'seguranca'].forEach((id) => { RENDER[id] = (sub) => tela(id, sub); });

  // ── Visão geral: pendências das ferramentas novas, planejado × realizado e resumo da semana ──
  const visaoAntiga = RENDER.visao;
  RENDER.visao = async () => {
    await visaoAntiga();
    const ler2 = async (mod, tool) => (podeVer(mod) ? (await getDocs(collection(db, caminho(mod, MOD[mod].tools.find((x) => x.id === tool)))).catch(() => ({ docs: [] }))).docs.map((d) => d.data()) : null);
    const [apr, venc, ped, cham, tar] = await Promise.all([ler2('cliente', 'aprovacoes'), ler2('seguranca', 'vencimentos'), ler2('canteiro', 'pedidos'), ler2('canteiro', 'chamados'), ler2('canteiro', 'tarefas')]);
    const k = [];
    if (apr) k.push(['Aprovações aguardando o dono', apr.filter((r) => r.status === 'Pendente').length, LARANJA, 'cliente/aprovacoes']);
    if (venc) k.push(['Documentos de segurança vencidos', venc.filter((r) => r.validade && diasAte(r.validade) < 0).length, VERMELHO, 'seguranca/vencimentos']);
    if (ped) k.push(['Pedidos de material em aberto', ped.filter((r) => ['Pedido', 'Comprado'].includes(r.status)).length, '#8F6A00', 'canteiro/pedidos']);
    if (cham) k.push(['Chamados do QR em aberto', cham.filter((r) => r.status !== 'Resolvido').length, '#6B45C9', 'canteiro/chamados']);
    if (tar) k.push(['Tarefas de hoje por fazer', tar.filter((r) => r.data === hoje() && !r.feito).length, AZUL, 'canteiro/tarefas']);
    const obras = cache.obras || [], etapas = cache.etapas || [];
    const plano = obras.map((o) => { const es = etapas.filter((e) => e.obra === o.nome && e.inicioPrev && e.fimPrev); if (!es.length) return null;
      const p = es.reduce((s, e) => s + Math.max(0, Math.min(1, (Date.now() - new Date(e.inicioPrev)) / Math.max(864e5, new Date(e.fimPrev) - new Date(e.inicioPrev)))), 0) / es.length * 100;
      const real = es.reduce((s, e) => s + (e.status === 'Concluída' ? 100 : n(e.avanco)), 0) / es.length; return { o, p: Math.round(p), real: Math.round(real) }; }).filter(Boolean);
    const bloco = document.createElement('div');
    bloco.innerHTML = `${k.length ? `<div class="grade">${k.map(([a, b, c, ir]) => `<a class="card kpi" href="#${ir}" style="text-decoration:none;color:inherit"><span><i style="background:${c}"></i>${a}</span><b>${b}</b></a>`).join('')}</div>` : ''}
      <div class="linha">${plano.length ? `<div class="card" style="flex:2 1 420px"><h2>Planejado × realizado</h2>${plano.map(({ o, p, real }) => `<p style="margin:10px 0 4px"><b>${esc(o.nome)}</b> ${real + 5 < p ? chip(`${p - real} pontos atrás`, LARANJA) : chip('No ritmo', VERDE)}</p>
        <div class="par-barras"><span>Planejado ${p}%</span><i style="width:${p}%;background:#B9BEC7"></i><span>Realizado ${real}%</span><i style="width:${real}%;background:${real + 5 < p ? LARANJA : VERDE}"></i></div>`).join('')}</div>` : ''}
      ${obras.length ? `<div class="card" style="flex:1 1 280px"><h2>Resumo da semana</h2><p style="color:var(--texto2)">Texto pronto para mandar ao dono da obra pelo WhatsApp, com avanço, atrasos e fotos da semana.</p>${obras.map((o) => `<p><button class="btn btn-secundario" data-resumo="${esc(o.nome)}">${esc(o.nome)}</button></p>`).join('')}</div>` : ''}</div>`;
    $('#modulo').prepend(bloco);
    bloco.onclick = (e) => {
      const b = e.target.closest('[data-resumo]'); if (!b) return;
      const nome = b.dataset.resumo, o = obras.find((x) => x.nome === nome), ini = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
      const es = etapas.filter((x) => x.obra === nome), di = (cache.diario || []).filter((x) => x.obra === nome && (x.data || '') >= ini);
      const fotos = di.reduce((s, r) => s + ['foto1', 'foto2', 'foto3', 'foto4', 'foto5'].filter((f) => r[f]).length, 0);
      const atras = es.filter((x) => x.status !== 'Concluída' && x.fimPrev && x.fimPrev < hoje());
      const texto = [`*${nome}* · resumo da semana`, `Avanço geral: ${n(o.avanco)}%`, o.previsao ? `Entrega prevista: ${dataBR(o.previsao)}` : '',
        es.filter((x) => x.status === 'Em andamento').length ? `Em andamento: ${es.filter((x) => x.status === 'Em andamento').map((x) => `${x.etapa} (${n(x.avanco)}%)`).join(', ')}` : '',
        atras.length ? `Atenção: ${atras.map((x) => `${x.etapa}${x.motivo ? ' (' + x.motivo + ')' : ''}`).join(', ')} com atraso` : 'Sem etapas atrasadas',
        `Registros no diário: ${di.length} · fotos novas: ${fotos}`,
        apr ? `Aprovações aguardando você: ${apr.filter((r) => r.obra === nome && r.status === 'Pendente').length}` : '',
        `Acompanhe: ${new URL('./', location.href).href}`].filter(Boolean).join('\n');
      h.janela(`Resumo da semana · ${nome}`, `<label class="larga">Confira e ajuste antes de enviar<textarea name="t" rows="10">${esc(texto)}</textarea></label>`,
        async (f) => { open('https://wa.me/?text=' + encodeURIComponent(f.elements.t.value), '_blank', 'noopener'); }, { textoSalvar: 'Abrir no WhatsApp' });
    };
  };
}
