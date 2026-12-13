# ADR-043 — Versionamento e histórico persistente

Status: aprovada pelo responsável do produto.

Adotar PostgreSQL para metadados e revisões, Yjs para atualizações colaborativas, jsondiffpatch para comparação de snapshots normalizados e SeaweedFS para snapshots volumosos. Revisões imutáveis, hashes de integridade, autorização por documento e organização, retenção configurável, restauração como nova revisão e reconciliação de objetos via outbox. Não tratar diffs JSON como operações CRDT. Preservar histórico local de undo/redo separado do histórico persistente. Validar licenças, formatos e recuperação posteriormente. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
