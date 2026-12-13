# ADR-004 — Persistência e contingência

Status: aprovada pelo responsável do produto.

PostgreSQL é a fonte central de verdade; SQLite é a persistência durável de contingência no servidor; IndexedDB mantém dados locais e alterações pendentes no navegador. Integrar Yjs e Hocuspocus conforme ADR-002. SQLite não é réplica PostgreSQL: implementar journal durável, identificadores idempotentes, reconciliação, controle de autoridade de escrita, failover/failback e prevenção de split-brain. Não confirmar persistência central antes de gravação durável. Operações administrativas sem garantia de consistência devem permanecer bloqueadas em contingência. Definir RPO/RTO e política de segurança, recuperação e retenção antes da homologação. Réplica PostgreSQL não integra esta aprovação. Decisão registrada, implementação pendente. Preservar develop, workflow_dispatch e não executar testes ou CI até autorização.
