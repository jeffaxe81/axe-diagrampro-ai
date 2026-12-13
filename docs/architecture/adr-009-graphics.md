# ADR-009 — Motor gráfico

Status: aprovada pelo responsável do produto.

Adotar React Flow como editor interativo e PixiJS como camada complementar de renderização acelerada, introduzida gradualmente conforme necessidade e desempenho comprovado. Manter modelo de documento compartilhado, coordenadas consistentes, seleção, eventos, acessibilidade, exportação vetorial e sincronização Yjs. Evitar duplicação de estado e renderização desnecessária. Prever fallback para ambientes sem aceleração gráfica. Preservar funcionalidades existentes. Layout automático depende de aprovação individual. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
