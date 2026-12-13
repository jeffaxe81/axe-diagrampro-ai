# ADR-039 — Pesquisa e indexação

Status: aprovada pelo responsável do produto.

Adotar PostgreSQL Full Text Search e pg_trgm como pesquisa primária e contingência, com Meilisearch opcional como índice derivado. Atualizar índices via outbox transacional e BullMQ, com operações idempotentes, reconciliação e exclusões. Autorizar resultados no backend antes de retornar conteúdo, contagens ou sugestões; isolar organizações e impedir exposição de documentos revogados. Não indexar segredos. Definir idiomas, limites e métricas posteriormente. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
