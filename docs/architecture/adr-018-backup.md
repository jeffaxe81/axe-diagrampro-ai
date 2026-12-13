# ADR-018 — Backup e recuperação de desastres

Status: aprovada pelo responsável do produto.

Adotar pgBackRest para backups PostgreSQL e arquivamento WAL com PITR, e Restic para arquivos, configurações e snapshots consistentes dos demais componentes. Não copiar volumes de bancos ativos como substituto de backup consistente. Coordenar pontos de recuperação de PostgreSQL, SQLite, SeaweedFS e filas, com manifestos, integridade, reconciliação e restauração isolada. Prever cópia externa independente, criptografia, custódia de chaves e proteção contra exclusão. Dados IndexedDB ainda não sincronizados não são cobertos pelo backup central. Política 3-2-1-1-0, retenção, RPO e RTO permanecem propostas sujeitas a aprovação e validação. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização explícita.
