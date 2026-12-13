# ADR-032 — Exportação híbrida

Status: aprovada pelo responsável do produto.

Adotar SVG como representação vetorial derivada do modelo; Canvas/OffscreenCanvas para PNG/JPG local, jsPDF e svg2pdf.js para PDF local, resvg e Sharp para rasterização e conversão no servidor, PDFKit e svg-to-pdfkit para PDF no servidor, JSON e XML versionados para intercâmbio. Usar BullMQ e armazenamento de objetos já aprovados para trabalhos assíncronos. Limitar dimensões, pixels, memória, tempo e concorrência; bloquear recursos externos não autorizados, preservar fontes licenciadas e validar fidelidade, transparência e paginação. Não prometer equivalência integral entre renderizadores. Implementação exclusivamente em develop; sem testes ou CI; preservar main e produção.
