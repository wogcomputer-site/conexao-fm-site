# Rádio Conexão FM — v1.1.2 (homologação)

Expansão digital da Rádio Conexão FM: site institucional, player público, participação comunitária, conteúdo editorial, parceiros e loja.

## Regras de desenvolvimento
- Toda implementação desta etapa ocorre na branch v1.1.2.
- A branch v1.1.1 permanece preservada como base funcional anterior.
- A branch main representa a versão institucional aprovada e não deve receber alterações desta homologação.
- Não mesclar, fazer rebase ou promover para produção sem auditoria e aprovação explícita.
- Preservar a identidade visual azul-marinho, azul luminoso e amarelo, além dos créditos institucionais existentes.
- O player público continua consumindo o stream AzuraCast. Visitantes não recebem controles de programação ou upload de áudio.
- O site não recria o painel do AzuraCast: a administração da estação permanece na plataforma de streaming.

## Arquitetura
- Cloudflare Pages para páginas públicas e painel administrativo.
- Pages Functions para API server-side.
- Cloudflare D1 para usuários, sessões, participações, conteúdo, produtos, parceiros e auditoria.
- Cloudflare R2 armazena mídia autorizada no bucket privado `conexao-fm-media-preview`, vinculado ao ambiente Preview pelo binding `MEDIA`.
- Segredos de integração ficam exclusivamente nas variáveis protegidas do ambiente Preview.
- AzuraCast é responsável pelo AutoDJ e pela transmissão.

## Estrutura administrativa inicial
- /admin/: entrada do painel.
- /api/auth/login: autenticação administrativa.
- /api/auth/logout: encerramento da sessão.
- /api/auth/me: consulta da sessão atual.
- /api/auth/change-password: alteração de senha com validação da senha atual e invalidação das demais sessões.
- /api/admin/users: listagem e cadastro de usuários, restritos ao superadministrador.
- /api/admin/users/:id: edição de perfil, permissões, ativação e redefinição de senha, restritas ao superadministrador.
- /api/auth/bootstrap: criação única do primeiro superadministrador, protegida por BOOTSTRAP_SECRET.
- /api/admin/overview: indicadores reais consultados no D1.
- functions/_lib/: utilitários HTTP e autenticação.

A autenticação utiliza senha derivada com PBKDF2-SHA-256, cookie HttpOnly/Secure/SameSite=Strict e token de sessão armazenado no banco apenas como hash. O primeiro superadministrador só pode ser criado uma vez.

## Configuração Cloudflare — Preview
1. Vincular o banco D1 conexao-fm-db à variável DB no ambiente Preview.
2. Aplicar a migration migrations/0001_initial_schema.sql uma única vez no banco de homologação.
3. Cadastrar BOOTSTRAP_SECRET como Secret no ambiente Preview, usando uma chave aleatória forte e exclusiva.
4. Aguardar a implantação automática da branch v1.1.1.
5. Abrir /admin/, criar o superadministrador e validar login/logout.
6. Após criar o superadministrador, remover o Secret BOOTSTRAP_SECRET do Preview.

Não vincular o banco de homologação à Produção. Não aplicar migrations no banco de produção nesta etapa.

## Módulos planejados
1. Gestão de usuários e permissões: cadastro, edição, ativação/desativação e redefinição de senha, sem exclusão física.
2. Central de Operações e auditoria.
3. Programação integrada ao AzuraCast: associação de programas a playlists e agendamentos reais.
4. Moderação de pedidos de música, oração e testemunhos.
5. Conteúdo editorial, vídeos e podcasts.
6. Patrocinadores, publicidade e catálogo comercial.
7. Pedidos, pagamentos e logística.
8. Privacidade, segurança e adequação LGPD.

## Integrações ainda dependentes de validação
- Endpoint administrativo e credenciais da API AzuraCast.
- Credenciais e webhook do meio de pagamento escolhido.
- Provedor e credenciais de frete.

Nenhuma dessas integrações será declarada concluída sem teste real server-side.

## Contatos oficiais
- Rádio Conexão FM: (27) 9 9666-0570
- Instagram: https://www.instagram.com/conexaofm.ofc/
- WOG COMPUTER: https://wogcomputer.com.br/
- Desenvolvimento WOG COMPUTER: (27) 9 9758-9719

## Histórico
### v1.1.1 — fundação administrativa em homologação
- Criada a base D1 inicial com oito tabelas e índices.
- Adicionada a configuração inicial do Pages/Functions.
- Implementados endpoints de autenticação, sessão e criação protegida do superadministrador.
- Criado o esqueleto visual da Central de Operações.
- Mantida a main sem alterações.
 
## Conteúdo editorial público
- `/noticias.html`: listagem pública de conteúdos publicados.
- `/noticia.html?slug=...`: leitura individual de notícia, podcast, vídeo ou evento.
- `/api/content`: consulta pública; somente conteúdos publicados ou agendados cuja data já chegou.
- A página inicial apresenta as três publicações mais recentes.
- Publicações em rascunho e arquivadas não são exibidas publicamente.

## Patrocinadores e parceiros — expansão comercial
- `/api/admin/sponsors`: cadastro, consulta e atualização restritos à permissão `sponsors`.
- `/api/sponsors`: exibe somente marcas ativas dentro da vigência contratual.
- Cotas: `gold` (Ouro), `silver` (Prata), `bronze` (Bronze) e `presenter` (Apresenta/Especial).
- Campos comerciais: valor contratado em centavos, situação, vigência, contato, entregas e observações.
- `migrations/0002_sponsor_commercial.sql`: expansão da tabela sponsors. Aplicar somente no D1 Preview/homologação após confirmar a migration 0001.
- Comando de aplicação no Preview: `npx wrangler d1 migrations apply conexao-fm-db --remote --env preview` (executar a partir da raiz do repositório, após conferir a conta e o banco selecionados).
- A migration 0002 ainda precisa ser aplicada manualmente no D1 Preview; a implantação Pages não executa migrations automaticamente.
- Não aplicar no banco de Produção nesta fase.

## Regras comerciais
- O status `active` e as datas de vigência determinam a exibição pública.
- Os valores contratuais são dados internos e não são expostos pela API pública.
- A cota define a hierarquia visual; o contrato e o plano de mídia devem definir as entregas efetivamente prometidas.


## Armazenamento de mídia R2 — Preview
- Bucket de homologação: `conexao-fm-media-preview`.
- Binding exclusivo do ambiente Preview: `MEDIA`.
- Upload autenticado: `POST /api/admin/media/upload` (multipart: campos `file` e `scope`).
- Escopos autorizados: `content`, `products` e `sponsors`; cada envio exige a permissão correspondente.
- Entrega: `GET /api/media?key=...`; o bucket permanece privado e não possui listagem pública.
- Formatos: JPG, PNG, WebP, GIF, MP3, M4A, OGG, MP4, WebM e PDF, com validação de assinatura e limites por tipo.
- A rota de entrega suporta solicitações HTTP Range para reprodução e busca em mídia compatível.
- Os formulários de conteúdo e patrocinadores podem enviar arquivos diretamente ao R2; as URLs internas são gravadas nos registros existentes.
- Binding `MEDIA` confirmado no ambiente Preview do Cloudflare Pages, apontando para o bucket privado acima. Não criar binding no Production.
- O endpoint `/api/health` informa se o binding R2 está presente, sem expor credenciais.

## Catálogo de produtos e imagens R2 — Preview
- O módulo administrativo de Produtos utiliza a tabela `products` da migration inicial 0001; não exige nova migration nesta etapa.
- API administrativa: `/api/admin/products` (GET/POST/PATCH), protegida pela permissão `products`.
- Imagens são enviadas pelo endpoint autenticado `/api/admin/media/upload`, escopo `products`, e armazenadas no bucket R2 privado pelo binding `MEDIA`.
- O formulário grava a URL interna `/api/media?key=...` no campo `image_url`; o bucket não recebe acesso público.
- Produtos sem estoque não podem ficar ativos. A ativação solicitada pelo administrador é gravada somente quando `stock > 0`.
- Cadastro e edição registram eventos em `audit_logs`.
- Esta etapa habilita cadastro e gestão administrativa do catálogo; carrinho, checkout, pagamentos e publicação comercial completa da Loja permanecem fora deste escopo.

## Link externo de pagamento por produto — Preview
- A migration `0003_product_payment_url.sql` adiciona `products.payment_url`; aplicar exclusivamente no D1 do ambiente Preview antes de testar o cadastro.
- O painel administrativo permite cadastrar e editar um endereço HTTPS de pagamento por produto.
- A Loja pública consulta `GET /api/products` e mostra produtos ativos, além de itens sem estoque para comunicar indisponibilidade.
- Estoque maior ou igual a 1: o botão COMPRAR abre o link HTTPS cadastrado em nova aba.
- Estoque igual a 0: o botão COMPRAR informa que o produto está indisponível e não abre link de pagamento.
- Produto com estoque, mas sem link de pagamento cadastrado: o cliente recebe aviso de que a compra ainda não foi configurada.
- O fluxo usa link externo de pagamento; não cria pedido, reserva estoque nem confirma pagamento no D1.

## Galeria e visualização detalhada de produtos — Preview
- A migration `0004_product_gallery.sql` adiciona `products.images_json` para armazenar até cinco imagens por produto; aplicar exclusivamente no D1 Preview após confirmar as migrations anteriores.
- No painel administrativo, o cadastro/edição permite enviar de três a cinco imagens por produto ao R2; a primeira imagem é utilizada como capa do cartão.
- Na Loja pública, clicar no cartão abre uma visualização detalhada com descrição, preço, estoque e galeria; as miniaturas permitem alternar entre as imagens.
- O botão COMPRAR permanece dentro dos detalhes e mantém a regra de estoque e link externo HTTPS já implementada.
- O bucket R2 continua privado; as imagens são entregues pela rota autenticada/pública de mídia já existente, sem expor listagem do bucket.


## v1.1.2 — Programação integrada ao AzuraCast

### Objetivo
Conectar a grade institucional cadastrada no painel ao mecanismo real de playlists e agendamentos do AzuraCast, mantendo uma única fonte de execução musical.

### Comportamento esperado
- A grade do site continua sendo a informação pública sobre programas, apresentadores e horários.
- Cada programa poderá ser associado a uma playlist existente na estação AzuraCast.
- O painel deverá consultar e apresentar playlists disponíveis, sem duplicar a biblioteca de áudio.
- O administrador poderá habilitar/desabilitar a associação e revisar os horários antes de sincronizar.
- A execução musical continuará sob responsabilidade do AutoDJ/Liquidsoap do AzuraCast.
- Alterações na grade institucional não deverão modificar a programação musical até que o administrador confirme a sincronização.
- O painel deverá mostrar o estado da integração e o resultado da última sincronização.
- O site público deverá apresentar o programa atual e o próximo programa, sem substituir os metadados reais de faixa fornecidos pelo Now Playing.

### Segurança da integração
- A API key do AzuraCast será armazenada somente como Secret no ambiente Preview.
- A chave nunca será enviada ao navegador, ao HTML, ao JavaScript público, ao D1 ou aos logs.
- As chamadas autenticadas ao AzuraCast serão feitas exclusivamente por Pages Functions server-side.
- As rotas administrativas exigirão sessão válida e permissão `streaming`.
- A primeira etapa da integração será somente leitura (consulta de estação e playlists).
- Escritas de agendamento serão implementadas somente após validar os endpoints da instalação AzuraCast 0.24.1 e com confirmação explícita do administrador.
- Nenhuma alteração automática será feita na programação musical existente durante a homologação.

### Configuração pendente para Preview
Criar como Secrets/variáveis protegidas do ambiente Preview, após validar a URL e os endpoints da instalação:
- `AZURACAST_BASE_URL`
- `AZURACAST_API_KEY`
- `AZURACAST_STATION_ID`

Não registrar valores desses segredos no repositório, no D1, em capturas de tela ou em mensagens.

### Dependência de validação
A documentação da API da própria instalação AzuraCast deve ser consultada em `/api` (ou na documentação OpenAPI exibida pela instalação), pois os endpoints e recursos disponíveis devem corresponder à versão instalada. Não presumir que os endpoints da documentação da versão mais recente sejam idênticos ao AzuraCast 0.24.1.

### Critérios de aceite
1. O painel consulta playlists reais do AzuraCast sem expor a API key.
2. O administrador consegue associar uma playlist existente a um programa.
3. O painel apresenta claramente a diferença entre grade pública e execução real.
4. A sincronização exige confirmação explícita e registra auditoria.
5. Uma alteração de grade sem sincronização não afeta o AutoDJ.
6. O site exibe programa atual/próximo com base na grade publicada.
7. O player continua tocando durante a navegação interna.
8. A homologação não altera o ambiente de produção nem a branch main.
