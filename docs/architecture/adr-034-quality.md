# ADR-034 — Qualidade e testes

Status: aprovada pelo responsável do produto.

Adotar Vitest, Testing Library, Playwright, Fastify Inject, Supertest, Testcontainers, axe-core, k6, Lighthouse, fast-check, cobertura V8 e OWASP ZAP. Separar testes unitários, integração, E2E, acessibilidade, desempenho e segurança dinâmica. Usar ambientes isolados e dados sintéticos; ZAP ativo somente em alvos autorizados. Definir metas de cobertura e desempenho separadamente. A aprovação tecnológica não autoriza execução de testes, CI ou homologação. Manter workflow_dispatch, trabalhar exclusivamente em develop e preservar main e produção.
