# Obras Conceito

Site público + painel da equipe para acompanhar obras em tempo real. Mesma arquitetura do Beli Art: HTML, CSS e JavaScript puros (sem build), Firebase Authentication + Cloud Firestore (São Paulo) e GitHub Pages.

- **Site:** `index.html` (abertura em camadas 3D, maquete da obra que gira com mouse ou toque, temas claro e escuro)
- **Painel:** `admin/` (login, permissões por módulo, obras, cronograma, diário com fotos, materiais, notas fiscais, segurança, editor do site e usuários)

## Módulos do painel

| Módulo | Coleção | O que faz |
|---|---|---|
| Visão geral | — | Obras em andamento, etapas atrasadas, materiais para comprar, NFs fora do estoque, últimas fotos |
| Obras | `obras` | Cadastro da obra, dono, equipe, prazos, avanço e foto de capa |
| Cronograma | `etapas` | Planejado × real por etapa, dias de atraso calculados, motivo, sugestões de execução para os pedreiros |
| Diário e fotos | `diario` | Registro do dia com até 5 fotos (comprimidas no navegador), clima e equipe |
| Materiais | `materiais` | Orçado, recebido, usado e estoque por obra e parte da obra, com alerta de compra |
| Notas fiscais | `notas` | Envio do **XML da NF-e** (o sistema lê número, chave, fornecedor, valor e itens) e botão **Lançar no estoque** |
| Segurança | `seguranca` | Checklist diário NR-18, ocorrências, frente liberada ou não |
| Editor do site | `site/conteudo` | Textos da abertura, contato (WhatsApp e e-mail) e SEO |
| Usuários | `usuarios` | Só o administrador: adiciona pessoas com perfil pronto ou matriz Nenhum/Ver/Editar |

Perfis prontos: Engenheiro, Arquiteto, Mestre de obras, Técnico de segurança, Dono da obra (só vê), Marketing (site), Somente leitura, Personalizado.

## Colocar no ar

1. **Firebase** (https://console.firebase.google.com): criar projeto (atual: `obrasconceito-fdea3`) → Authentication com e-mail/senha → Firestore em `southamerica-east1`, modo produção → colar `firestore.rules` em Regras e publicar → registrar app Web e colar o `firebaseConfig` em `assets/js/firebase-config.js`.
2. **GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / `(root)`.
3. **Abrir `/admin/` e fazer o primeiro acesso imediatamente.** Até isso acontecer, quem tiver o link consegue criar a conta de administrador.
4. Criar os usuários da equipe em **Usuários**.

## Limites desta versão

- **Permissão é por módulo, não por obra:** um "Dono da obra" vê todas as obras cadastradas. Para restringir cada cliente à própria obra, o próximo passo é guardar a lista de obras no usuário e conferir isso nas regras.
- **Fotos no Firestore** (data URL WebP): cada registro do diário cabe até ~1 MB (5 fotos de 800 px). Com muito volume, migrar para Firebase Storage (plano Blaze).
- **NF pela chave de acesso:** consultar a SEFAZ só pela chave exige um serviço pago ou certificado digital. Hoje o painel lê o **XML** que o fornecedor envia.
- **Apagar conta** do Authentication exige Cloud Functions (Blaze). O painel desativa o acesso.
- Ao mudar JS/CSS, aumente o `?v=` nas importações para furar o cache do GitHub Pages.
