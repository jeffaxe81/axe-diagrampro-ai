# ADR-003 — Backend

Status: aprovada pelo responsável do produto.

Adotar NestJS com adaptador HTTP Fastify, preservando TypeScript, modularidade e contratos existentes. Migrar do adaptador Express após revisão de compatibilidade de plugins, autenticação, validação, limites de requisição e integração com Hocuspocus (ADR-002). Não presumir ganhos de desempenho sem medição. Banco de dados e demais tecnologias dependem de aprovação individual. Esta decisão não constitui implementação ou homologação. Manter workflow_dispatch e não executar testes ou CI até autorização.
