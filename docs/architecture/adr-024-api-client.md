# ADR-024 — Comunicação com APIs e dados remotos

Status: aprovada pelo responsável do produto.

Adotar TanStack Query v5 com Fetch API e AbortController para consultas e mutações HTTP. Centralizar tratamento de status HTTP, erros, cancelamento e autenticação conforme ADR de identidade. Isolar cache por usuário e organização, limpar dados na troca de sessão e não persistir informações sensíveis indiscriminadamente. Definir invalidação seletiva, políticas de atualização e retry limitado para falhas transitórias; não repetir mutações sem garantias de idempotência. Atualizações otimistas exigem rollback e reconciliação. Yjs/Hocuspocus permanecem responsáveis pela colaboração; Zustand pelo estado local. Validar compatibilidade, segurança e desempenho na homologação autorizada. Implementação pendente. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização explícita.
