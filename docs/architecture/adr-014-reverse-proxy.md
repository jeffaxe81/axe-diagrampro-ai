# ADR-014 — Proxy reverso e balanceamento

Status: aprovada pelo responsável do produto.

Adotar Traefik Proxy para ingresso HTTPS, roteamento e balanceamento HTTP e WebSocket. Configurar TLS, renovação de certificados, health checks, limites de requisições, cabeçalhos de segurança, origens permitidas e confiança explícita em proxies. Restringir acesso à API Docker, desabilitar exposição automática de serviços e proteger painel administrativo. Manter bancos e serviços internos em redes privadas. Validar reconexão e colaboração entre réplicas Hocuspocus, consistência de sessões, timeouts e encerramento gracioso. Alta disponibilidade exige redundância do ingresso e serviços; HTTP/3 depende de configuração e infraestrutura. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
