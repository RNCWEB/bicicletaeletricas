# Deploy Cloudflare — Orla

O backend em `worker.js` roda em Cloudflare Workers, com banco D1 `orla-bicicletas-db` (UUID `5327b5e3-65c5-44db-a47b-4a8e9de1f5af`). O Worker publicado se chama `orla-bicicletas` e usa o subdomínio `orla-bicicletas.rncwebb.workers.dev`.

A implantação inicial foi feita pela API Cloudflare com as bindings `DB`, `ADMIN_PASSWORD` e `SESSION_SECRET`. **Não coloque senhas ou tokens no GitHub.** As sessões ficam no D1 e as imagens personalizadas também. A interface estática é buscada da pasta `public/` deste repositório público pelo Worker e mantida em cache por uma hora; mudanças no GitHub não são um deploy atômico. Para produção definitiva, substitua esse mecanismo por Workers Static Assets.

Antes de divulgar o endereço: confirme fotos, endereço, estoque, preços, horários e senha no painel `/admin`; teste reserva, consulta, cancelamento, disponibilidade concorrente, painel e atualização de fotos. As informações iniciais são demonstrações e não foram verificadas com a empresa.

A versão Node/Express (`server.js`) foi preservada para referência e não é executada na Cloudflare. Atualizações no arquivo `cloudflare/worker.js` não são publicadas automaticamente: é necessário implantar nova versão do Worker.
