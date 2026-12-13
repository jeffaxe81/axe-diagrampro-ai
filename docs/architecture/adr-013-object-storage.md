# ADR-013 — Armazenamento de objetos

Status: aprovada pelo responsável do produto.

Adotar SeaweedFS com interface compatível com S3, encapsulada por adaptador de armazenamento. PostgreSQL mantém metadados, referências e permissões. Validar compatibilidade das operações S3 necessárias, uploads multipart, URLs assinadas, integridade SHA-256, limites, isolamento por organização, TLS, criptografia em repouso e gestão de credenciais. Prever reconciliação de objetos órfãos, quarentena de anexos, backup independente e restauração consistente com metadados. Não presumir alta disponibilidade em instalação de nó único. Implementação, dimensionamento e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
