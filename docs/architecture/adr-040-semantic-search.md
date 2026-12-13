# ADR-040 — Pesquisa semântica

Status: aprovada pelo responsável do produto.

Adotar pgvector, Ollama e BGE-M3 para embeddings locais multilíngues. Versionar modelo, dimensão e normalização; manter índices derivados reconstruíveis e atualização assíncrona via outbox e BullMQ. Aplicar autorização por organização e documento antes de divulgar resultados ou contexto à IA; excluir vetores revogados, limitar recursos e preservar pesquisa textual como contingência. Não enviar conteúdo externo sem autorização. Dimensionamento, licenciamento e qualidade de recuperação pendentes de validação. Trabalhar em develop, sem testes, CI ou deploy.
