# ADR-012 — Inteligência artificial

Status: aprovada pelo responsável do produto.

Adotar Vercel AI SDK, LiteLLM como gateway e Ollama para inferência local, com integração assíncrona via BullMQ. Validar compatibilidade das versões e modelos, respostas estruturadas, limites de recursos e custos. Validar JSON Schema e regras semânticas antes de aplicar alterações ao documento; preservar revisão humana e desfazer. Proteger credenciais, isolamento de tenants e dados confidenciais; não encaminhar dados a provedores externos sem autorização, inclusive em failover. Modelos e fornecedores específicos dependem de configuração autorizada. Ollama depende de capacidade de hardware. Implementação e homologação pendentes. Preservar main, trabalhar em develop, manter workflow_dispatch e não executar testes ou CI até autorização.
