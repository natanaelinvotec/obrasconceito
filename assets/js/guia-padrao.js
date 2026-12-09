// Guia de execução padrão por ofício. Aparece na tela do QR do canteiro (/obra/) e pode ser
// carregado no painel (Execução → Guia por ofício) para o engenheiro adaptar à obra.
// Os números são referências comuns de obra: o projeto e o engenheiro responsável mandam.
export const OFICIOS = ['Pedreiro', 'Eletricista', 'Encanador', 'Pintor', 'Gesseiro', 'Azulejista'];

export const GUIA_PADRAO = [
  {
    oficio: 'Pedreiro', etapa: 'Alvenaria', titulo: 'Levantar parede de bloco cerâmico',
    passos: 'Marque a primeira fiada com linha e esquadro e confira com a planta\nAssente os cantos primeiro e estique a linha entre eles\nConfira prumo e nível a cada 3 fiadas\nAmarre os blocos (junta desencontrada) e deixe as juntas com cerca de 1 cm\nLimpe o excesso de argamassa antes de secar',
    traco: 'Argamassa de assentamento: 1 cimento : 2 cal : 8 areia (referência)\nBloco 9x19x19: cerca de 25 por m²\nBloco 14x19x29: cerca de 17 por m²',
    checklist: 'Prumo conferido\nNível conferido\nEsquadro dos cantos\nJuntas preenchidas\nVãos de porta e janela na medida da planta'
  },
  {
    oficio: 'Pedreiro', etapa: 'Acabamento', titulo: 'Chapisco, emboço e contrapiso',
    passos: 'Molhe a parede antes do chapisco\nEspere o chapisco curar antes do emboço\nUse taliscas e mestras para garantir a espessura\nSarrafeie e desempene no ponto certo\nNo contrapiso, confira o caimento para o ralo',
    traco: 'Chapisco: 1 cimento : 3 areia grossa (referência)\nEmboço: 1 cimento : 2 cal : 8 areia (referência)\nContrapiso: 1 cimento : 4 areia (referência)',
    checklist: 'Parede no prumo com as mestras\nSem trincas aparentes\nCaimento do piso conferido com nível\nCantos e requadros alinhados'
  },
  {
    oficio: 'Eletricista', etapa: 'Elétrica', titulo: 'Eletrodutos, caixas e fiação',
    passos: 'Desligue e sinalize o circuito antes de mexer e teste se está sem tensão\nFixe caixas e eletrodutos conforme o projeto, na altura indicada\nFotografe os eletrodutos antes do reboco fechar a parede\nPasse os fios respeitando as cores: azul-claro no neutro, verde ou verde-amarelo no terra\nIdentifique cada circuito no quadro\nTeste a continuidade e o botão de teste do DR',
    traco: 'Alturas comuns (confira no projeto): tomada baixa 30 cm, interruptor 110 cm, tomada alta 220 cm\nNão ultrapasse a ocupação do eletroduto indicada no projeto',
    checklist: 'Circuito desligado e sinalizado\nFoto dos eletrodutos antes do reboco\nCores dos fios corretas\nCircuitos identificados no quadro\nDR testado\nAterramento ligado'
  },
  {
    oficio: 'Encanador', etapa: 'Hidráulica', titulo: 'Água, esgoto e teste antes de fechar',
    passos: 'Confira no projeto o diâmetro e o trajeto de cada tubo\nLixe, limpe e cole as conexões de PVC soldável; espere o tempo de cura da cola\nNo esgoto, respeite o caimento: 2% em tubos até 75 mm e 1% em tubos de 100 mm ou mais\nFaça o teste de pressão na água antes de fechar a parede\nFotografe o manômetro com a hora e as tubulações abertas\nSó libere para o reboco depois do teste aprovado',
    traco: 'Teste de pressão: siga a pressão e o tempo indicados pelo engenheiro\nDeixe os registros acessíveis e na altura do projeto',
    checklist: 'Teste de pressão feito e fotografado\nSem vazamento nas conexões\nCaimento do esgoto conferido\nFoto das tubulações antes de fechar\nRegistros e pontos na altura do projeto'
  },
  {
    oficio: 'Pintor', etapa: 'Acabamento', titulo: 'Preparar e pintar',
    passos: 'Espere o reboco curar antes de pintar\nLixe, tire o pó e aplique selador\nCorrija com massa, lixe de novo e limpe\nProteja pisos, esquadrias e tomadas\nAplique as demãos respeitando o intervalo da lata',
    traco: 'Rendimento e diluição: siga a embalagem da tinta\nAnote o código da cor para retoques',
    checklist: 'Parede seca e sem pó\nSelador aplicado\nPiso e esquadrias protegidos\nDemãos uniformes, sem manchas'
  },
  {
    oficio: 'Gesseiro', etapa: 'Acabamento', titulo: 'Forro e paredes de gesso',
    passos: 'Marque o nível do forro em todo o ambiente\nFixe a estrutura nos pontos e espaçamentos do fabricante\nConfira a posição de luminárias e ar-condicionado antes de fechar\nTrate as juntas com fita e massa\nLixe e deixe pronto para pintura',
    traco: 'Siga o espaçamento de pendurais e perfis do fabricante',
    checklist: 'Nível do forro conferido\nPontos de luz na posição do projeto\nJuntas tratadas\nSem trincas ou ondulações'
  },
  {
    oficio: 'Azulejista', etapa: 'Acabamento', titulo: 'Assentar piso e revestimento',
    passos: 'Confira a paginação do projeto e por onde começar\nVerifique se o contrapiso está curado, limpo e no caimento\nUse a argamassa colante indicada para a peça e o local\nPasse a desempenadeira e, em peças grandes, cole dos dois lados\nUse espaçadores e confira o alinhamento\nRejunte só depois do tempo indicado na embalagem',
    traco: 'Argamassa colante: AC-I interno, AC-II externo, AC-III peças grandes ou porcelanato (referência)\nDeixe juntas de dilatação conforme o projeto',
    checklist: 'Paginação igual ao projeto\nPeças alinhadas e niveladas\nSem som oco ao bater\nRecortes escondidos nos cantos\nCaimento para o ralo mantido'
  }
];
