# ADR-046 — Modelos de inteligência artificial

Status: aprovada pelo responsável do produto.

Adotar Ollama e famílias Qwen, DeepSeek, Mistral e Llama, com APIs externas opcionais via camada de provedores aprovada no ADR-012. Selecionar versões concretas após avaliação de licença, recursos, qualidade e saída estruturada; não presumir compatibilidade de todos os modelos. Validar esquema e semântica de diagramas, limitar recursos, exigir revisão humana e impedir envio externo sem autorização explícita, inclusive em fallback. Não instalar modelos nem executar inferência nesta fase. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
