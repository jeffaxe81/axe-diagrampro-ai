# ADR-038 — Padronização do código

Status: aprovada pelo responsável do produto.

Adotar Biome como formatador e linter principal, ESLint complementar para regras especializadas sem duplicação, Lefthook e Commitlint com Conventional Commits. Fixar versões, excluir artefatos gerados, preservar TypeScript strict e separar alterações de formatação das funcionais. Não ativar hooks que executem testes ou CI nesta fase. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
