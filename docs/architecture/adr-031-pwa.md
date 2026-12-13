# ADR-031 — Aplicação instalável e offline

Status: aprovada pelo responsável do produto.

Adotar Vite PWA e Workbox para manifesto, instalação via navegador e cache versionado de recursos públicos da aplicação. Não armazenar tokens ou respostas autenticadas indiscriminadamente no cache. Usar IndexedDB e Yjs para documentos autorizados, com isolamento por usuário e organização, política de acesso offline, preservação de alterações pendentes e revalidação de permissões na reconexão. Atualizações não devem interromper edições nem descartar dados. Revogação remota não é instantânea offline; definir limites de acesso e limpeza controlada. HTTPS obrigatório em produção. Implementação em develop, sem testes ou CI; preservar main e produção.
