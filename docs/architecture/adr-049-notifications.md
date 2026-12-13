# ADR-049 — Notificações e eventos

Status: aprovada pelo responsável do produto.

Adotar NestJS EventEmitter para eventos locais não duráveis, BullMQ e Valkey para processamento assíncrono, WebSocket para entrega em tempo real, Nodemailer para SMTP e Sonner para avisos visuais. Persistir notificações e outbox transacional no PostgreSQL; aplicar idempotência, retries limitados, autorização por usuário e organização, revalidação de sessões e recuperação após reconexão. Não incluir segredos ou conteúdo sensível em notificações. Configurar preferências, retenção e limites. Trabalhar exclusivamente em develop, sem testes, CI ou deploy.
