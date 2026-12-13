# ADR-048 — Localização da V1

Status: aprovada pelo responsável do produto.

Adotar exclusivamente pt-BR como idioma inicial obrigatório, com i18next, react-i18next, nestjs-i18n, Intl, ICU MessageFormat e Weblate opcional. Manter catálogos extensíveis, identificadores técnicos estáveis, mensagens parametrizadas, fallback pt-BR e conteúdo do usuário preservado. Não exigir outros idiomas para a V1. Validar compatibilidade de ICU e bibliotecas na integração. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
