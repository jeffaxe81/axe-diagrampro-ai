# AXE DiagramPro AI

Projeto experimental de edição de diagramas. Publicação inicial autorizada pelo proprietário. A V1.0 permanece em desenvolvimento, sem release homologado.

## Estado atual da branch develop

- Editor React Flow com Zustand, formas SVG, conectores, rotação, redimensionamento, histórico, importação e exportação JSON e SVG.
- Persistência local do documento principal na chave legada `axe-diagram`.
- Cópias locais independentes: **Salvar cópia** cria uma entrada por UUID e nome; **Abrir cópia** recupera o snapshot sem modificar a origem.
- Projetos versionados locais: **Criar projeto versionado** salva o conteúdo atual como versão 1; **Salvar nova versão** acrescenta uma revisão imutável ao projeto selecionado após confirmação. Conteúdo idêntico à última revisão não gera outra versão.
- **Migrar principal** e **Migrar cópia selecionada** importam o documento legado para um projeto com identificador de migração estável, preservando a origem. Repetir a migração seleciona o destino existente, sem sobrescrever suas versões, mesmo se a origem tiver sido editada.
- A seleção de projetos, renomeação e abertura de revisões permitem recuperar estados anteriores. Para restaurar uma revisão antiga como a mais recente, abra-a e use **Salvar nova versão**. A recuperação não modifica os snapshots anteriores.
- **Exportar backup do projeto** salva o esquema e todas as revisões em JSON; **Importar backup do projeto** valida a estrutura e recupera o histórico em um novo projeto com UUID independente, sem sobrescrever um projeto existente. Não confundir esse formato com o JSON de um único diagrama.
- Cada projeto utiliza uma única entrada de armazenamento, com esquema 1 e até 50 revisões; o limite de 5.000.000 bytes por registro e a cota real do navegador podem impedir novas gravações antes disso. Não há descarte automático de versões. Registros inválidos são preservados e sinalizados. Projetos arquivados ou na lixeira mantêm todas as versões, podem ser reabertos e restaurados, mas devem estar ativos para receber versões ou renomeações. A lixeira é reversível; não existe purga definitiva nesta etapa. Ainda não há sincronização remota homologada.
- O versionamento automático é opcional: abra a última versão de um projeto ativo, selecione-o e ative a função. Após 30 segundos sem mudanças, grava uma revisão se o conteúdo diferir; conflito, cota ou limite de versões interrompe a função. Abrir outro documento, criar novo documento, selecionar outro projeto ou fazer operações manuais de escrita desativa a ligação automática. Não há sobrescrita de versões anteriores.
- O rascunho automático é opcional e independente do projeto: após 1,5 segundo sem alterações, guarda uma cópia recuperável por sessão de edição, com opção de reabrir ou excluir rascunhos antigos. Não garante recuperação de alterações imediatamente anteriores ao fechamento inesperado. Rascunhos e versões compartilham a cota local; exporte os backups importantes.
- O armazenamento local é limitado à origem e ao navegador, sujeito a cotas e limpeza de dados. Exporte JSON para manter cópias externas. O salvamento requer Web Locks para proteção contra gravações concorrentes.
- API NestJS/Fastify com verificação de PostgreSQL em `/health`; os controladores de projetos remotos estão condicionados a `ENABLE_REMOTE_PROJECTS=true`. O repositório PostgreSQL oferece listagem das 100 revisões mais recentes e leitura de uma revisão por número, sempre delimitadas pela organização autenticada. O cliente remoto oferece criação de projeto/diagrama, consulta e salvamento com revisão esperada, sem armazenamento de token nem retentativas automáticas. O painel **Projetos remotos** integra o editor a essas rotas, condicionado à configuração OIDC e ao proxy de mesma origem. Não está homologado; a configuração de produção não foi ativada.
- Workflows `ci.yml` e `lockfile-bootstrap.yml` somente por `workflow_dispatch`. Não executar testes, builds, CI ou homologação sem autorização explícita.

A consolidação é feita seletivamente: arquivos originais do M02.2 R2 não devem sobrescrever melhorias posteriores. As funcionalidades acima foram identificadas por leitura de código, não por homologação.

## Integração remota experimental (não homologada)

Configure um cliente público Keycloak com Standard Flow (Authorization Code), PKCE S256 obrigatório, redirect URI exata do editor e Web Origins restritas à origem do editor. Não use client secret no frontend. Informe o UUID da organização autorizada no painel; o servidor verifica o bearer token e a relação viewer/editor pelo OpenFGA. A audiência do access token deve corresponder a `OIDC_AUDIENCE` (mapeador de audiência no Keycloak). O usuário deve ter permissão de leitura para iniciar a sessão. 

Variáveis públicas do frontend (configuração Vite):
- `VITE_OIDC_ISSUER`: emissor HTTPS exato do realm Keycloak.
- `VITE_OIDC_CLIENT_ID`: identificador público do cliente.
- `AXE_API_PROXY_TARGET`: origem do backend para o proxy de desenvolvimento Vite (por exemplo, `http://127.0.0.1:3000` fora de contêiner). Em produção, um proxy HTTPS de mesma origem deve encaminhar `/api/*` ao backend removendo o prefixo `/api`; não usar o servidor Vite como proxy de produção.

Variáveis do backend (configurar apenas no ambiente autorizado): `ENABLE_REMOTE_PROJECTS=true`, `OIDC_ISSUER`, `OIDC_AUDIENCE`, `OIDC_JWKS_URL` HTTPS, `OPENFGA_API_URL`, `OPENFGA_STORE_ID`, `OPENFGA_MODEL_ID` e configuração PostgreSQL. Nenhum valor real, segredo, realm ou credencial foi incluído. O Compose e a configuração de produção permanecem inalterados; o modo remoto continua desabilitado por padrão.

O login usa Authorization Code com PKCE e estado temporário de uso único. O frontend não utiliza claims decodificadas sem validação para identidade; confirma a sessão com a API autenticada. Access token somente em memória, sem refresh token persistido. Expiração exige novo login; sair encerra apenas a sessão local, não o SSO Keycloak. Salve ou exporte alterações antes do redirecionamento.

Operação: consulte projetos, selecione um diagrama remoto e abra a revisão atual. Publicar cria um novo diagrama; salvar revisão usa a revisão esperada. Se substituir o documento no editor, reabra o destino remoto antes de salvar. As operações são explícitas, não há upload silencioso de diagramas locais. As pendências de edição são gravadas no armazenamento local antes do PUT, associadas à organização e ao subject autenticado, sem tokens. Elas são visíveis após novo login na mesma identidade/organização. A cota ou indisponibilidade do armazenamento impede iniciar o PUT. Em modo offline, a edição fica pendente.

Após reconexão, **Reconciliar pendência** consulta a revisão atual: conteúdo idêntico confirma a operação; revisão esperada permite reenviar após confirmação; revisão diferente sinaliza conflito. O usuário pode exportar ou abrir a edição pendente, descartar a pendência (sem desfazer gravações no servidor), ou reaplicar o conteúdo local como uma nova revisão explícita, mantendo o estado anterior no histórico. Não há mesclagem automática. A criação POST não é idempotente; se a resposta for perdida, consulte a lista antes de tentar criar novamente. Uma pendência local não é backup externo; a limpeza de dados do navegador pode apagá-la. 

Ainda pendentes: provisionamento real de Keycloak/OpenFGA, configuração de proxy e migrações PostgreSQL no ambiente autorizado, logout federado, renovação de sessão e homologação de rede/concorrência. Nenhuma execução, teste ou alteração de produção foi realizada.

## Histórico original recuperado — pacote axe-diagrampro-ai-m022-r2.zip

O texto abaixo é o README original, mantido como registro histórico. Seus comandos, dependências, pendências e resultados descrevem aquele pacote, não o estado atual. Não devem ser usados como instruções de liberação nem como evidência de homologação da V1.0.

# AXE DiagramPro AI — M01
Base experimental, não homologada. Editor React Flow com Zustand, Tailwind, criação de nós genéricos, conexões, edição de texto, organização em grade, salvamento local e JSON. API NestJS verifica PostgreSQL em /health; não persiste projetos ainda. Não há autenticação, IA, símbolos normativos, exportação gráfica ou colaboração.
## Execução local de desenvolvimento
Defina POSTGRES_PASSWORD com valor aleatório alfanumérico longo no ambiente ou .env (não versionar). Execute `docker compose up --build`. Abra http://localhost:5173 e consulte http://localhost:3000/health. Não exponha à internet. Portas podem conflitar com serviços locais; ajuste antes de executar.
## Testes
Em web: npm install, npm run test, npm run build. Em api: npm install, npm run build. Dependências ainda sem lockfile; gerar e revisar antes da homologação. CI definido mas não executado. Docker não validado.

## M02 — candidato não homologado
Conectores smoothstep, duplicação, histórico parcial (inserção, conexão, importação, exclusão e organização), validação de IDs de arestas. Movimentação e edição de texto ainda não integram o histórico. A validação sintática não substitui build ou testes. Registro npm inacessível no ambiente; lockfiles pendentes. Evidências em evidence/.

## M02.1
Histórico extraído para módulo independente; integração com arraste, edição de texto, exclusão pelo canvas e cor de fundo. A integração visual ainda precisa de testes no navegador. Evidências em `evidence/m021/`. Sem lockfiles: registro npm indisponível e cache insuficiente. Não homologado.

## M02.2 — candidato
Formas SVG, redimensionamento por NodeResizer, rotação visual, seleção de tipo de conexão para novas arestas e exportação SVG independente. Testes isolados de geometria em evidence/m022. Rotação não altera portas de conexão; exportação aproxima conectores e não reproduz todos os estilos legados. Histórico de redimensionamento e homologação de navegador pendentes. GitHub HTTP 404; build completo não confirmado.

## M02.2 R1
Corrected TSX syntax, captured resize history and rotated SVG endpoints. Live connector rotation and exact SVG parity remain pending. See evidence/m022r1. Full build and browser tests not run.

### M02.2 R2
Rotated handles and shared connector path renderer for editor and SVG; initial dimensions explicit. Isolated tests: `tsc web/src/geometry.ts web/src/history.ts --target es2022 --module commonjs --strict --outDir /tmp/axe-r2` then `node tests/r2.cjs /tmp/axe-r2`. Browser integration, full type checking, legacy default-node parity and resize interaction remain unverified. See evidence/m022r2.
