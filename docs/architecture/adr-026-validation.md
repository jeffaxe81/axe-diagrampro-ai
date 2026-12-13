# ADR-026 — Validação de dados e contratos

Status: aprovada pelo responsável do produto.

Adotar Zod 4 como referência dos contratos compartilhados e Ajv para validação compilada de JSON Schema onde apropriado, incluindo integração Fastify. Gerar esquemas compatíveis sem duplicação manual; validar equivalência, dialetos, transformações e regras não representáveis separadamente. Não compilar esquemas arbitrários fornecidos por usuários. Validar entradas, importações e respostas de IA, com limites de tamanho, profundidade e complexidade, referências e regras semânticas. Validação estrutural não substitui autorização nem regras de negócio no backend. Versionar contratos e preservar compatibilidade. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização explícita.
