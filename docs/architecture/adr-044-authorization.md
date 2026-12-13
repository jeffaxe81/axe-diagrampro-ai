# ADR-044 — Autorização granular

Status: aprovada pelo responsável do produto.

Adotar Keycloak para identidade, OpenFGA para autorização de recursos e CASL para apresentação de capacidades na interface. Backend e colaboração devem verificar autorização efetiva por organização e documento, negar por padrão, revalidar revogações e falhar de modo seguro. CASL no cliente não constitui barreira de segurança. Versionar modelos de autorização, reconciliar relacionamentos e impedir exposição durante inconsistências. Matriz de perfis e política offline pendentes de aprovação específica. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
