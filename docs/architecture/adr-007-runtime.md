# ADR-007 — Runtime

Status: aprovada pelo responsável do produto.

Adotar Node.js 24 LTS para API NestJS/Fastify, Hocuspocus, workers BullMQ e ferramentas de build. Fixar versões de patch e imagens de container na implementação, manter atualizações de segurança e validar compatibilidade das dependências. Isolar tarefas intensivas de CPU em workers/processos, usar limites de concorrência e encerramento gracioso. Não presumir ganhos de desempenho sem medição. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
