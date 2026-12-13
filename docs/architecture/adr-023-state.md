# ADR-023 — Gerenciamento de estado do frontend

Status: aprovada pelo responsável do produto.

Adotar Zustand para estados locais da interface, seleção, ferramentas, viewport e preferências. Utilizar seletores granulares e separar stores por responsabilidade. Yjs permanece responsável pelo estado colaborativo dos documentos e seu histórico compartilhado; não duplicar fontes de verdade nem persistir credenciais no store. Separar estado remoto, cache de API e estados internos do React Flow. Coordenar undo/redo com transações do documento, evitar atualizações redundantes e validar desempenho e compatibilidade posteriormente. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização explícita.
