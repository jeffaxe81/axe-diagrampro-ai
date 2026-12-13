# ADR-047 — Geração estruturada de diagramas

Status: aprovada pelo responsável do produto.

Adotar motor TypeScript próprio e JSON Schema versionado, com validação estrutural e semântica e adaptadores progressivos Mermaid, PlantUML e DOT. Preservar IDs, referências e propriedades editáveis; limitar tamanho e complexidade, bloquear includes, execução de código e recursos externos. Não interpretar saída de IA como instruções executáveis. Aplicar alterações somente após revisão humana, com histórico reversível. Registrar perdas de conversão e validar licenças. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
