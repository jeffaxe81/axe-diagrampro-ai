# ADR-005 — Cache

Status: aprovada pelo responsável do produto.

Adotar Valkey como camada de cache, expiração de dados temporários, rate limiting e distribuição de eventos efêmeros entre instâncias, mediante validação de compatibilidade com Hocuspocus. PostgreSQL permanece fonte central de verdade conforme ADR-004. Não usar Pub/Sub como fila durável nem confirmar gravação de diagramas com base apenas no cache. Definir TTL, limites de memória, isolamento de chaves, autenticação, TLS e comportamento degradado seguro; falhas de cache não devem comprometer integridade ou autorização. A tecnologia de filas duráveis depende de aprovação individual. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
