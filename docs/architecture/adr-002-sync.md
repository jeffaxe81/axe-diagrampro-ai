# ADR-002 — Sincronização assíncrona

Status: aprovada pelo responsável do produto.

Adotar Yjs (CRDT) e Hocuspocus para sincronização incremental assíncrona de diagramas, com edição local imediata e reconexão. Autorização por documento, validação de limites, persistência durável e tratamento de conflitos semânticos são requisitos de implementação. IndexedDB, banco, cache e demais componentes dependem de aprovação individual. A decisão não implica implementação ou homologação concluída. Preservar funcionalidades existentes e manter CI exclusivamente manual; não executar testes até autorização.
