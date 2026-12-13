# ADR-019 — Gerenciamento de segredos e chaves criptográficas

Status: aprovada pelo responsável do produto.

Adotar OpenBao para gerenciamento centralizado de segredos e chaves, com SOPS + age para proteção de configurações de bootstrap e recuperação. Utilizar TLS, identidades por serviço, privilégio mínimo, auditoria protegida, segregação de ambientes e rotação conforme compatibilidade de cada integração. Não armazenar segredos em texto claro no GitHub, imagens ou logs. Proteger chaves age e material de desbloqueio em custódia independente, evitar dependência circular na recuperação, documentar inicialização, desbloqueio, backup e restauração do OpenBao. Definir comportamento seguro em indisponibilidade, sem bypass de autorização. Políticas detalhadas de rotação e custódia sujeitas a aprovação. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização explícita.
