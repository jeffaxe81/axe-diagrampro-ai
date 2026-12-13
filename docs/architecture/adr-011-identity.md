# ADR-011 — Identidade e autenticação

Status: aprovada pelo responsável do produto.

Adotar Keycloak como provedor de identidade, com OpenID Connect, Authorization Code + PKCE, MFA e suporte a federação corporativa. Validar tokens, emissor, audiência, expiração e autorização por organização e documento na API e no Hocuspocus. Definir revogação de sessões, política offline limitada, proteção de credenciais, TLS, auditoria e isolamento de tenants. Não permitir bypass de autenticação em contingência. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
