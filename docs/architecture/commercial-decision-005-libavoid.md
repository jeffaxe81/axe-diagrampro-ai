# Decisão comercial 005 — libavoid/WASM + TypeScript

Aprovada pelo responsável: arquitetura híbrida com libavoid/WASM independente e motor básico próprio TypeScript, condicionada à conformidade LGPL e preservação do código proprietário. Complementa ADR-042 e ADR-051.

O wrapper candidato publica LGPL 2.1: https://github.com/Aksem/libavoid-js/blob/master/LICENSE. Documentação de carregamento WASM separado: https://github.com/Aksem/libavoid-js/blob/master/README.md. Antes da distribuição, verificar versão exata, upstream C++, dependências, artefato WASM, avisos, fonte correspondente e scripts de compilação, mecanismo efetivo de substituição/religação e permissões contratuais de engenharia reversa para depuração de modificações conforme seção 6. Aplicável também ao WASM entregue ao navegador em SaaS. Separação por worker não garante conformidade. Motor próprio independente com RBush e gl-matrix, sem copiar implementação LGPL. Bloquear distribuição do componente até revisão jurídica e técnica. Nenhuma instalação, teste, build, CI ou deploy.

Próxima decisão: PlantUML. Upstream oferece edições MIT e Apache-2.0 além da GPL padrão: https://github.com/plantuml/plantuml/blob/master/LICENSES.md. Avaliar edição permissiva e dependências antes de integração; não presumir paridade funcional.
