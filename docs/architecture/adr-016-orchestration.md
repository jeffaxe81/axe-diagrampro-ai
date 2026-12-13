# ADR-016 — Infraestrutura e orquestração

Status: aprovada pelo responsável do produto.

Adotar Docker Compose como arquitetura de implantação da V1. Não adotar K3s, Kubernetes, Helm ou Swarm nesta decisão. Utilizar imagens OCI versionadas, redes privadas, volumes persistentes, health checks, limites de recursos, execução sem privilégios quando suportada, segredos protegidos e políticas de reinício. Separar ambientes e perfis opcionais de IA e observabilidade conforme dimensionamento. Documentar instalação, atualização, rollback e recuperação. Compose não oferece alta disponibilidade multinó nem escalabilidade automática nativa; não presumir essas garantias. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
