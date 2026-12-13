# ADR-035 — Monorepo e dependências

Status: aprovada pelo responsável do produto.

Adotar pnpm Workspaces e Turborepo com Node.js 24 LTS. Fixar versões do gerenciador e ferramentas, gerar lockfile real e versionado, exigir frozen lockfile nas instalações reproduzíveis. Migrar web e api gradualmente, declarar dependências explícitas, isolar cache por entradas e ambiente, não armazenar segredos em cache. Cache remoto desabilitado inicialmente. Preservar caminhos e contratos existentes durante migração. Não fabricar lockfile. Trabalhar em develop, sem executar testes ou CI, preservar main e produção.
