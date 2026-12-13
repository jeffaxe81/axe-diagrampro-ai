# ADR-041 — Biblioteca de símbolos técnicos

Status: aprovada pelo responsável do produto.

Adotar motor próprio SVG, SVGO, Iconify e catálogos JSON versionados. Manter identificadores estáveis, metadados técnicos, pontos de conexão e licenças por coleção. Sanitizar SVG antes e após transformações, bloquear scripts e referências externas, limitar complexidade e preservar viewBox e geometria. Distribuir coleções autorizadas localmente para uso offline, sem consultas externas automáticas. Validar padrões técnicos e licenças antes de declarar conformidade. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
