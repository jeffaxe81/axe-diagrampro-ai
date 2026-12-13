# ADR-033 — Importação e interoperabilidade

Status: aprovada pelo responsável do produto.

Adotar fast-xml-parser, DOMPurify, fflate, Zod, Ajv, Web Workers, BullMQ e adaptadores TypeScript independentes por formato. Validar tamanho, profundidade, quantidade de objetos e referências; rejeitar DTD e entidades externas, bloquear recursos remotos e conteúdo ativo, limitar descompactação incremental e impedir traversal. Sanitizar SVG com política restritiva e validar novamente no backend; não confiar apenas na sanitização cliente. Converter para modelo interno versionado, apresentar perdas e exigir confirmação antes de substituir conteúdo. Compatibilidade Draw.io e VSDX progressiva, Lucidchart indireta; não prometer fidelidade integral. Implementação em develop, sem testes ou CI, preservar main e produção.
