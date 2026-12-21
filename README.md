# Orla. — aluguel de bicicletas elétricas

Aplicação em português para uma loja em Piúma, ES. Site em `/` e administração em `/admin`. Usa Node.js 24, Express, SQLite e JavaScript nativo. Fotos ilustrativas geradas para o projeto. As fontes Anton e DM Sans são servidas localmente. A cena ilustrativa da V8 Pro tem três iluminações. O som opcional de ondas é sintetizado no navegador.

## Execução

Em um checkout novo, instale Node.js 24 e execute na raiz do projeto.

```sh
npm ci
umask 077
test -f .env || node -e "console.log('ADMIN_PASSWORD='+require('node:crypto').randomBytes(24).toString('hex'))" > .env
npm test
npm start
```

Abra http://localhost:3000 e consulte o arquivo privado `.env` para entrar em http://localhost:3000/admin. O servidor requer ADMIN_PASSWORD de pelo menos 12 caracteres. Use uma senha aleatória exclusiva. Reinicie o processo após trocar a senha para encerrar as sessões. A porta padrão é 3000.

## Operação

- Em **Frota e loja**, edite nomes, descrições e fotos dos modelos ou use **Cadastrar bike** para adicionar outro com a câmera ou a galeria. Prefira fotos em fundo branco. O navegador converte o arquivo selecionado em WebP ou JPEG e o servidor salva a imagem no SQLite. A cena de abertura é independente do catálogo. Ajuste as quantidades, preços em reais inteiros, endereço e horário diário. Estoque zero pausa o modelo. Confira as reservas existentes antes de reaproveitar uma posição do catálogo, reduzir a frota ou mudar a loja. Reservas anteriores preservam nome do modelo, preço, horário e endereço.
- As reservas são por bicicleta, em horas cheias, nos próximos 90 dias (UTC−3). A diária termina no fechamento do dia escolhido. A disponibilidade considera cada hora ocupada. A transação de confirmação verifica novamente a capacidade e o preço.
- O cliente salva o comprovante e consulta a reserva com código e telefone. Pode cancelar uma reserva sem pagamento antes do início. A equipe pode cancelar uma reserva antes de marcar a retirada.
- O pagamento ocorre presencialmente. O painel **registra** o recebimento e a devolução. Cobranças, estornos, comunicação com o cliente e verificação de identidade são manuais. Atualize o painel para obter novas reservas. O estoque é calculado pelos horários previstos. Em caso de atraso ou manutenção, ajuste o estoque para evitar novas reservas sem cobertura.
- As sessões duram até oito horas. O sistema prevê um administrador e uma única instância da aplicação. O teste de integração usa um banco em memória, sem alterar as reservas reais.

## Publicação

1. Confira modelos, fotos, especificações, roteiros sugeridos, preços, estoque, horários e endereço. Os dados iniciais são exemplos. Revise condições de aluguel, política de cancelamento, atendimento e obrigações de privacidade com o responsável pela operação. Estabeleça prazos de guarda e exclusão dos dados. O sistema não verifica a titularidade do telefone.
2. Use disco persistente com acesso restrito. O banco padrão fica em `data/orla.sqlite`. DB_PATH aceita um caminho alternativo. Faça backups consistentes com a API de backup do SQLite e teste restauração. Não publique o diretório data.
3. Sirva por HTTPS através de proxy reverso, com NODE_ENV=production e ADMIN_PASSWORD fornecida como segredo. Configure PROXY_HOPS somente se souber a quantidade fixa de proxies confiáveis até o cliente e bloquear acesso direto ao processo. O limite de requisições é por IP. Sem esta configuração, um proxy pode compartilhar o limite entre visitantes.
4. Para Docker, use um volume persistente gravável pelo usuário node, um arquivo privado de ambiente e proxy HTTPS apontando para a porta local. O cookie seguro do painel exige HTTPS em produção.

```sh
docker build -t orla .
docker run -d --name orla --restart unless-stopped --env-file .env -v orla-data:/app/data -p 127.0.0.1:3000:3000 orla
```

5. Teste reserva e cancelamento pelo domínio final. Controle os acessos administrativos e monitore tentativas de abuso.
