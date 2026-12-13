# ADR-008 — Acesso aos bancos de dados

Status: aprovada pelo responsável do produto.

Adotar Drizzle ORM para PostgreSQL e SQLite, com drivers compatíveis com Node.js 24 LTS, repositórios tipados, consultas parametrizadas, transações e migrações versionadas por dialeto. Preservar as garantias de integridade e autoridade de escrita do ADR-004. Drizzle não fornece replicação ou reconciliação automática entre os bancos; implementar esses mecanismos separadamente. Validar compatibilidade, migrações, desempenho e recuperação quando autorizada a homologação. Implementação pendente. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
