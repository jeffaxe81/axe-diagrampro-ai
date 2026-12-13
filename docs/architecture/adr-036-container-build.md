# ADR-036 — Construção e distribuição de containers

Status: aprovada pelo responsável do produto.

Adotar Docker BuildKit, Buildx e GHCR para imagens OCI versionadas por SemVer e SHA, com implantação por digest, builds multi-stage, segredos via mounts, execução não privilegiada e plataformas AMD64/ARM64 conforme compatibilidade comprovada. Integrar Syft, Trivy e Cosign após autorização de execução. Visibilidade privada inicialmente proposta, sujeita a confirmação. Não publicar imagens, executar builds, testes, CI ou deploy nesta fase. Trabalhar exclusivamente em develop, preservar main e produção.
