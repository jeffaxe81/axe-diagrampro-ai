# ADR-006 — Filas e processamento assíncrono

Status: aprovada pelo responsável do produto.

Adotar BullMQ com Valkey para processamento assíncrono, condicionado à validação de compatibilidade das versões. Separar instâncias de cache e filas; configurar persistência e noeviction para filas. Usar workers isolados, limites de concorrência, timeouts, retries com backoff, idempotência, observabilidade e recuperação de falhas. Para tarefas críticas, registrar intenção e resultado duráveis no PostgreSQL, com transactional outbox e reconciliação conforme necessário. Não presumir entrega exatamente uma vez. Não substituir o protocolo de sincronização Yjs por filas. Implementação e homologação pendentes. Preservar main e workflow_dispatch; não executar testes ou CI até autorização.
