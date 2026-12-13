# ADR-050 — Instalação e distribuição

Status: aprovada pelo responsável do produto.

Adotar Docker Compose V2, Ansible Core, Bash e Drizzle Kit, com imagens OCI versionadas e verificadas por digest e assinatura. Instalação idempotente, preflight, segredos protegidos, backup consistente antes de migrações, compatibilidade de esquema e recuperação explícita. Rollback de imagem não implica rollback de dados. Não executar instalação, migração, testes, builds, CI ou deploy sem autorização. Trabalhar exclusivamente em develop.
