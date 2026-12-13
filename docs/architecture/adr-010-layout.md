# ADR-010 — Organização automática de diagramas

Status: aprovada pelo responsável do produto.

Adotar ELK.js com Web Workers para cálculo assíncrono de layouts. Preservar edição responsiva, posições bloqueadas, hierarquias, portas e conexões conforme regras do editor. Aplicar resultados atomicamente ao modelo compartilhado, com desfazer/refazer, cancelamento, limites de recursos e descarte de resultados obsoletos em caso de edição concorrente. Validar integração React Flow/PixiJS e Yjs, desempenho e acessibilidade quando autorizada a homologação. Implementação pendente. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
