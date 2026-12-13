# Decisão comercial 011 — Semgrep CE interno

Aprovada pelo responsável: manter Semgrep Community Edition exclusivamente para segurança interna AXE, com regras proprietárias complementares e exclusão da distribuição comercial. Complementa ADR-017 e ADR-051.

Fontes consultadas: https://semgrep.dev/blog/2024/important-updates-to-semgrep-oss/ e https://semgrep.dev/legal/rules-license/. Motor LGPL-2.1; regras mantidas pelo fornecedor sob Semgrep Rules License v1.0, somente uso empresarial interno, sem redistribuição ou oferta como serviço. Manter regras próprias independentes, sem copiar regras restritas; verificar licença individual, versão, proveniência e avisos. Excluir motor, regras e imagens dos pacotes comerciais; não contratar Pro nem enviar código a serviços externos sem aprovação. Nenhuma instalação, execução de scanner, teste, build, CI ou deploy.

Próxima decisão: Renovate AGPL-3.0-only, conforme https://docs.renovatebot.com/; alternativa Dependabot core MIT conforme https://docs.renovatebot.com/bot-comparison/. Recomendar Renovate interno auto-hospedado, sujeito à auditoria de versão, permissões e dependências, sem ativação automática nem automerge. Termos de serviços hospedados separados.
