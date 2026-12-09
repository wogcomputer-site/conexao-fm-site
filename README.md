# Rádio Conexão FM — versão 1.1.0

Projeto de expansão digital da Rádio Conexão FM: rádio web, vitrine comercial, integração comunitária e presença institucional.

## Diretrizes desta versão
- Preservar a identidade visual azul-marinho, azul luminoso e amarelo da Rádio Conexão FM.
- Manter o rodapé e a identificação da WOG COMPUTER, incluindo logo, telefone e site.
- Acrescentar assinatura institucional de Wagner Garcia sem competir visualmente com a marca desenvolvedora.
- Remover controles públicos de seleção de arquivos de áudio. A operação de programação pertence ao painel administrativo protegido.
- Corrigir o formulário de participação para direcionar ao WhatsApp oficial da Rádio: (27) 9 9666-0570.
- InfinitePay será o meio de pagamento inicial da Loja Conexão FM. A integração deverá confirmar pagamentos por notificação e verificação server-side; nunca confiar apenas no clique no botão de compra.

## Módulos previstos
1. Institucional e navegação em páginas independentes.
2. Player público conectado ao stream AzuraCast, com player compacto e janela independente.
3. Aplicativo Desktop Windows com janela própria, controles de reprodução e minimização para a bandeja do sistema (área próxima ao relógio).
4. Painel administrativo privado e integração com AzuraCast.
5. Loja Conexão FM com categorias, produtos, estoque, clientes, pedidos e checkout InfinitePay.
6. Comunidade Conexão para eventos, igrejas, festas e publicações com até três fotos.
7. Patrocinadores com logos, chamadas, links e rotação automática.
8. Conteúdo editorial, vídeos e podcasts.
9. Privacidade, segurança e controles LGPD.

## Arquitetura planejada
- Cloudflare Pages para o site público.
- Cloudflare Workers para APIs e operações server-side.
- Cloudflare D1 para cadastros e registros transacionais.
- Cloudflare R2 para imagens e arquivos públicos autorizados.
- Secrets/variáveis protegidas para credenciais de serviços externos.
- AzuraCast como plataforma de automação e streaming; o site não recria a administração da estação.

## Limites e integrações pendentes
- A URL pública do stream e o endpoint de metadados AzuraCast precisam ser confirmados antes de ativar o player.
- A URL administrativa do AzuraCast precisa ser confirmada antes de publicar o atalho no painel.
- InfinitePay requer credenciais e configuração de webhook no backend. As chaves não podem ser inseridas no JavaScript público.
- O checkout só deve marcar pedidos como pagos após validação server-side do evento com a API de verificação de pagamento.
- O cálculo de frete dependerá da definição de transportadora/provedor e credenciais correspondentes.
- Recursos administrativos não devem ser simulados com armazenamento local no navegador.

## Publicação e validação
A branch de trabalho definida para esta implantação é `main`, no repositório `wogcomputer-site/conexao-fm-site`, integrado ao Cloudflare Pages `conexao-fm-site`.

Cada etapa deve ser testada em desktop e dispositivos móveis. Registrar nos commits o escopo real da alteração e não declarar integração concluída antes de testes funcionais.

## Contatos oficiais
- Rádio Conexão FM: (27) 9 9666-0570
- Instagram: https://www.instagram.com/conexaofm.ofc/
- WOG COMPUTER: https://wogcomputer.com.br/
- Desenvolvimento WOG COMPUTER: (27) 9 9758-9719

## Histórico
### v1.1.0 — fundação da expansão digital
- Atualização da apresentação institucional e dos créditos profissionais.
- Remoção dos controles de áudio local expostos ao público.
- Correção do destino do formulário de participação para o WhatsApp oficial da Rádio.
- Registro da arquitetura e dos módulos previstos para a expansão.
