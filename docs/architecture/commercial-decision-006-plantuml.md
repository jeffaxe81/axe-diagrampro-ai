# Decisão comercial 006 — PlantUML Apache-2.0

Aprovada pelo responsável: manter PlantUML exclusivamente na edição Apache 2.0, integrado ao Mermaid e ao motor próprio AXE, condicionado à validação de dependências e equivalência funcional. Complementa ADR-047 e ADR-051.

Fontes oficiais consultadas: https://plantuml.com/en/download e https://plantuml.com/en/faq confirmam edição Apache e diferenças de recursos (ex.: DITAA). Selecionar artefato Apache específico, verificar licença, versão, SHA-256, NOTICE, dependências Java, Graphviz e fontes; não presumir que a licença do PlantUML cubra dependências. Preservar atribuições, bloquear includes externos e acesso a arquivos/rede, limitar recursos e validar conversão para modelo editável AXE. Não distribuir edição GPL padrão. Nenhuma instalação, teste, build, CI ou deploy.

Próxima decisão: Graphviz EPL-2.0 (https://graphviz.org/license/) versus Dagre MIT (https://github.com/dagrejs/dagre/blob/master/LICENSE), ou reutilização de ELK.js já aprovado. Dagre não é substituto direto do executável Graphviz nem interpretador DOT completo; avaliar compatibilidade PlantUML e layout antes de substituir.
