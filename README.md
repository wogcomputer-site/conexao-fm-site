# Rádio Conexão FM — versão 1.0.0

Site estático responsivo para publicação gratuita no Cloudflare Pages.

## Melhorias funcionais e visuais — versão mantida em 1.0.0
- Logotipo circular transparente no menu, player e seção Sobre.
- Banner institucional completo em marca-d'água, sem cortar a frase ou o Instagram.
- Contato da rádio padronizado em (27) 9 9666-0570.
- Contato WOG COMPUTER reservado ao rodapé: (27) 9 9758-9719.
- Botão de WhatsApp sem círculo verde externo.
- Compartilhamento nativo do dispositivo, com alternativa de copiar o link.
- Player local com fila: adicionar músicas não interrompe a faixa atual; a próxima faixa começa quando a atual termina.
- Limpeza da fila futura sem interromper a faixa atual.

## Limitações técnicas importantes
1. **Músicas locais:** os arquivos selecionados ficam somente no navegador/dispositivo do operador. Os visitantes não recebem essa biblioteca. A reprodução termina se a aba/janela do player for fechada.
2. **Transmissão pública contínua:** ainda não está conectada. Requer fonte de streaming na internet e serviço de transmissão. Não simulamos uma rádio ao vivo com o player local.
3. **Player independente:** uma janela separada pode tocar enquanto o ouvinte navega no site. Se a janela ou navegador forem encerrados, a reprodução para. Pop-ups podem exigir autorização do usuário.
4. **Audiência em tempo real:** não há contador nesta versão. A contagem confiável exige backend com presença periódica, expiração de sessões e prevenção de duplicidade. O painel deve exigir autenticação; nenhum segredo deve ficar no JavaScript público.
5. **Painel administrativo:** ainda não implantado. Biblioteca centralizada, pedidos, programação, controle de transmissão e audiência precisam de backend e autenticação.
6. **Microfone ao vivo:** requer servidor/serviço de ingestão e distribuição de áudio. A alternância entre automação musical e microfone deve ocorrer na fonte de transmissão do servidor, não no navegador de um único operador.
7. **Pedidos:** o formulário abre o WhatsApp oficial e não armazena pedidos em banco de dados.
8. **Segurança:** visitantes podem visualizar o site, mas isso não lhes dá permissão para alterar o repositório ou a publicação. A edição depende das permissões da conta GitHub. Um repositório público expõe o código-fonte; nunca inclua senhas, tokens ou chaves privadas.
9. **Compartilhamento:** usa o menu nativo do sistema/navegador. Os aplicativos disponíveis dependem do dispositivo e dos aplicativos instalados.

## Publicação gratuita no Cloudflare Pages
1. Crie um repositório GitHub `conexao-fm-site`.
2. Envie todos os arquivos e pastas para a raiz do repositório.
3. Cloudflare → Workers & Pages → Create application → Pages → Connect to Git.
4. Selecione `conexao-fm-site`.
5. Framework preset: `None`.
6. Build command: vazio.
7. Build output directory: `/` (raiz).
8. Salve e aguarde a publicação. O endereço será semelhante a `https://conexao-fm-site.pages.dev`, se disponível.

## Próximas etapas
1. Publicar e validar desktop e celular.
2. Testar player local, fila e inclusão de músicas sem interrupção.
3. Escolher serviço de streaming gratuito ou dentro de limite gratuito.
4. Implementar painel privado e backend com autenticação.
5. Implementar biblioteca centralizada, pedidos e grade.
6. Integrar automação musical e entrada/saída de locução ao vivo.
7. Implementar audiência administrativa com sessões temporárias.
8. Avaliar Cloudflare R2 Free e monitorar limites e possíveis cobranças.

## Contatos
- Rádio Conexão FM: (27) 9 9666-0570
- Instagram: https://www.instagram.com/conexaofm.ofc/
- Desenvolvimento WOG COMPUTER: (27) 9 9758-9719
