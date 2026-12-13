# V1 — Plano de integração

Seleção tecnológica encerrada no ADR-050. ADRs aprovados são requisitos de arquitetura, não evidências de implementação. Preservar escopo e branch develop; não executar testes, builds, CI, migrações ou deploy sem autorização.

1. Fundação: Node 24, pnpm/Turborepo, NestJS/Fastify, React/Vite/TypeScript, Tailwind, Biome/ESLint; lockfile real pendente.
2. Persistência: PostgreSQL/Drizzle, SQLite contingencial com autoridade de escrita explícita, IndexedDB, SeaweedFS, Valkey/BullMQ/outbox.
3. Identidade e segurança: Keycloak, OpenFGA, CASL, OpenBao/SOPS/age, supply chain aprovada.
4. Editor: React Flow/PixiJS, Zustand, ELK, RBush, gl-matrix, libavoid, símbolos SVG/SVGO/Iconify, componentes Radix/shadcn, TanStack, PWA e pt-BR.
5. Colaboração e histórico: Yjs/Hocuspocus, jsondiffpatch, snapshots e revisões.
6. Importação/exportação: adaptadores e validação Zod/Ajv, formatos aprovados e workers.
7. IA e pesquisa: Vercel AI SDK/LiteLLM/Ollama, famílias aprovadas, pgvector/BGE-M3, FTS/pg_trgm/Meilisearch, geração estruturada e adaptadores Mermaid/PlantUML/DOT.
8. Auditoria e eventos: Pino/pgAudit/append-only/SHA-256, EventEmitter/WebSocket/Nodemailer/Sonner.
9. Operação: Traefik, Compose, Ansible/Bash/Drizzle Kit, BuildKit/GHCR, Restic/pgBackRest, observabilidade e documentação aprovadas.
10. Qualidade: preparar gates e evidências; execução somente com autorização explícita.

Baseline inspecionada: API NestJS Express com health PostgreSQL; frontend React Flow/Zustand; Compose com db/api/web. Implementação parcial. Cada lote deve registrar arquivos, commits, limitações e dependências. Não considerar integrado até verificação autorizada.
