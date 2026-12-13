# ADR-017 — Segurança de containers e cadeia de fornecimento

Status: aprovada pelo responsável do produto.

Adotar Trivy para análise de vulnerabilidades e configurações, Syft para SBOM, Cosign para assinatura e verificação de imagens, Gitleaks para detecção de segredos, Semgrep para análise estática e Renovate para propostas controladas de atualização de dependências. Fixar versões e digests, preservar lockfiles, proteger credenciais e verificar identidade e proveniência das assinaturas. Não habilitar merge automático. Propor gates de vulnerabilidades, exceções formais com validade e verificação de assinaturas antes da implantação; política detalhada sujeita a aprovação. Validar licenças, cobertura, falsos positivos e compatibilidade na homologação autorizada. Implementação pendente. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes, scanners ou CI até autorização explícita.
