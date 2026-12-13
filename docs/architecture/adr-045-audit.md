# ADR-045 — Auditoria e privacidade

Status: aprovada pelo responsável do produto.

Adotar Pino para logs estruturados, pgAudit para auditoria selecionada do banco, PostgreSQL append-only para eventos de negócio e SHA-256 para integridade. Restringir escrita e leitura por papéis, separar auditoria de logs operacionais, minimizar dados pessoais e excluir credenciais e conteúdo sensível. Encadear hashes com serialização canônica e ancoragem externa independente; hashes isolados não impedem adulteração privilegiada. Definir retenção, expurgo autorizado, base legal e atendimento a titulares conforme avaliação LGPD; arquitetura não equivale a conformidade jurídica. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
