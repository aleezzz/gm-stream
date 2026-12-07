# GM Stream

Criado por Aleezzz.

> Desenvolvimento em Git Flow: `main` = versão final aprovada, `homolog` = em teste, `develop` = integração, `feature/*` = cada mudança. Veja [GITFLOW.md](GITFLOW.md).

Painel único para a live: chat da Twitch, alertas (follow, sub, bits, raid, doações Streamlabs),
resgates de pontos e song request (YouTube + Spotify). Sem abas de navegador.

## 1. Instalar o necessário (Windows)

1. **Node.js 20+** (https://nodejs.org)
2. **yt-dlp** e **mpv** (tocam o YouTube). No PowerShell:
   `winget install yt-dlp.yt-dlp mpv`
   (ou coloque `yt-dlp.exe` e `mpv.exe` na pasta `bin/`)
3. Na pasta do projeto: `npm install` e depois `npm start`

## 2. Criar os apps de acesso (uma vez só)

**Twitch** – https://dev.twitch.tv/console → *Register Your Application*
- OAuth Redirect URL: `http://localhost`
- Client Type: **Public** (importante)
- Copie o *Client ID* e cole em Configurações → Twitch → *Conectar Twitch*.
  O navegador abre uma vez para você autorizar.

**Spotify** (precisa de conta Premium) – https://developer.spotify.com/dashboard → *Create app*
- Redirect URI: `http://127.0.0.1:8888/callback`
- API usada: Web API
- Copie o *Client ID* para as Configurações → *Conectar Spotify*.
- O app Spotify (desktop ou celular) precisa estar aberto e com algum player ativo.

**Streamlabs** – streamlabs.com → Settings → API Settings → API Tokens →
copie o **Socket API Token** para as Configurações.

## 3. Song request

- Chat: `!sr nome da música` ou `!sr link` (YouTube ou Spotify). `!sr sp nome` / `!sr yt nome` força a fonte.
- `!fila`, `!musica`, `!remover` (remove o último pedido da pessoa), `!skip` (mods).
- Resgate de pontos: Configurações → *Criar recompensa "Song Request"*.
  O app precisa criar a recompensa para poder concluir/reembolsar (regra da Twitch).
  Se a música for recusada (longa, bloqueada, não achada), os pontos são devolvidos.

## 4. Gerar o .exe

`npm run dist` → instalador em `dist/`. O que estiver em `bin/` vai embutido.

## Alertas na tela da live

Este app é o painel de controle. Os alertas visuais continuam sendo a Browser Source
do Streamlabs/OBS (isso roda dentro do OBS, não em aba do navegador).

## 5. Recompensas com imagem e som no OBS

1. No GM Stream, clique em **Recompensas** e copie a URL do overlay.
2. No OBS: Fontes, botão +, **Navegador**. Cole a URL, largura 1920 e altura 1080.
3. Crie a recompensa (título, custo, imagem, som, tempo na tela) e clique em **Salvar na Twitch**.
4. Use **Testar no overlay** para ver o resultado sem gastar pontos.

O app precisa estar aberto durante a live. Recompensas criadas aqui são concluídas automaticamente.

## 6. Gerar o instalador e restaurar depois de formatar

1. Coloque `yt-dlp.exe` e `mpv.exe` (e as DLLs do mpv, se houver) na pasta `bin/`.
2. `npm run dist` gera `dist\GMStream-Setup-<versão>.exe`. Instala só para o seu usuário, sem pedir administrador.
3. Antes de formatar: Configurações, **Exportar backup** e guarde a pasta `GMStream-backup` fora do PC.
4. No PC novo: instale, abra, Configurações, **Importar backup**, depois **Conectar Twitch** e **Conectar Spotify**.

## 7. Moderação do chat

- Clique no nome de alguém no chat: timeout, ban, desbanir, apagar mensagem, avisar, shoutout, mod e VIP.
- Botão **Moderação**: modos do chat (lento, seguidores, inscritos, emotes, únicas), Shield Mode, anúncios, comercial, raid.
- Comandos no campo do chat: /ban, /unban, /timeout, /warn, /clear, /slow, /followers, /subscribers, /emoteonly, /uniquechat, /shield, /mod, /vip, /raid, /shoutout, /announce, /commercial.
- Depois da atualização, desconecte e conecte a Twitch uma vez para liberar as novas permissões.

## 8. StreamElements

Configurações, StreamElements, cole o **JWT Token** (streamelements.com, Account, Channels, Show secrets) e salve.
As doações aparecem em Alertas. Pode usar junto com o Streamlabs.

## 9. Personalização

- **Personalizar:** temas prontos, cores, fonte e tamanho do texto de cada painel.
- **Editar layout:** arraste os painéis pelo título e redimensione pelas bordas e cantos. Clique em Concluir layout para travar.
- O visual é salvo sozinho e entra no backup.

## 10. Cenas para o OBS

1. No painel **Cenas (OBS)**, clique em **Copiar link do OBS**.
2. No OBS: Fontes, **+**, **Navegador**. Cole o link, largura 1920 e altura 1080. Só uma vez.
3. **Editar cenas**: crie cenas e adicione camadas (link de widget, imagem, texto, música tocando). Arraste e redimensione no quadro.
4. Troque de cena pelo painel Cenas e o OBS muda na hora.
5. Camadas em "Todas as cenas" aparecem em todas as cenas, por cima. Os alertas das recompensas aparecem sempre por cima de tudo.
Alguns sites não permitem aparecer dentro de outra página; nesse caso, use o link como fonte Navegador separada no OBS.

## 12. Grupos, olhinhos e importação do OBS

- No painel **Cenas**, cada camada (e cada grupo) tem um quadradinho para ligar e desligar, como o olhinho do OBS.
- No editor: grupos, cadeado, **+ Vários links de uma vez** e **Importar do OBS** (lê o .json da coleção de cenas em %APPDATA%\\obs-studio\\basic\\scenes).

## 13. Clipes

Botão **Criar clipe** (só com a live no ar), atalho de teclado opcional e `!clip` para moderadores. Os clipes ficam listados em **Clipes**.
Depois de atualizar, desconecte e conecte a Twitch uma vez para liberar a permissão de criar clipes.


## 14. Chats de outras plataformas (YouTube, Kick, TikTok)

Aparecem no mesmo painel de chat da Twitch, com uma etiqueta colorida. São **somente leitura** (para responder, use cada plataforma). Moderação (ban/timeout) vale só para a Twitch. Cada plataforma tem um botão "? Como obter" em Configurações.

- **YouTube**: chave de API (YouTube Data API v3) + link da live ou @canal. Cota gratuita ≈ 5 h de chat por dia. Super Chat e novos membros viram alertas.
- **Kick**: só o nome do canal. Usa a conexão não oficial do site; se a busca automática falhar, informe o número do chatroom.
- **TikTok** (experimental): rode `npm install tiktok-live-connector` na pasta do projeto antes de gerar o instalador. Só conecta com a live no ar.

## 15. Stream Deck

Botão **Stream Deck** no topo. No programa do Stream Deck use a ação **Website** (grupo Sistema), cole o link copiado no GM Stream e marque "GET request in background". Ações: limpar chat, modos do chat (inscritos, lento, emotes, seguidores, Shield), mensagem pronta, comercial, criar clipe, música (pular, pausar/retomar, volume, limpar fila), trocar cena, mostrar/esconder camada e testar resgates. Os links têm senha própria e só funcionam neste PC; "Gerar nova senha" invalida os antigos. A senha entra no backup.

## 16. Estúdio de telas

Botão **Estúdio de telas** na barra lateral. Primeiro escolha o tema; depois veja todas as telas já nesse tema e clique na que quer editar. Cria imagens 1920x1080 para o OBS: Stream iniciando, Já volto, Encerrando, Gameplay (molduras transparentes de webcam e chat) e Só conversando (janela vazada para a webcam). Edite os textos, escolha entre 7 temas, a fonte e a cor de destaque. **Baixar PNG** salva no PC; **Adicionar à cena atual** coloca a imagem em uma cena do GM Stream. Suas escolhas ficam salvas e entram no backup.

## 17. Vídeos em loop

No Estúdio de telas, troque o formato para **Vídeo em loop**. Escolha o cenário (Relevo, Dragão, Gato, Cachorro, Ceifador), edite os textos e clique em **Gravar e adicionar à cena** (ou **Gravar e salvar vídeo**). São 8 segundos que repetem sem corte, em WebM 1920x1080. No editor de cenas também há **+ Vídeo**, para usar qualquer WebM/MP4 seu em loop (até 200 MB).

## 18. Playlists de song request e card de música
- **Playlists:** no painel de Song Request, abra "Playlists". Crie uma playlist, cole links (YouTube, Spotify faixa única, etc.) ou importe uma playlist pública/não listada do YouTube (máx. 500 músicas).
- **Músicas do chat:** na fila, use "+ Playlist" para salvar um pedido do `!sr`; ou ative "salvar pedidos automaticamente" nas opções.
- **Tocar na live:** escolha a playlist ativa. Quando a fila esvazia, ela toca (opções: autoplay, aleatório, pedidos do chat interrompem).
- **Card para o OBS:** em Editar cenas, "+ Card de música" mostra nome, quem pediu (ou "Da playlist"), tempo/barra de progresso e a próxima música. Some quando não há música tocando.
- **Link separado do card:** no Song Request, clique em **Copiar link do overlay**. No OBS: Fontes > Navegador, cole o link, largura 520 e altura 150. Assim você move e redimensiona o card direto no OBS. Opções no fim do link, por exemplo `?bg=rgba(0,0,0,.7)&accent=%23ff5577&color=white&font=Impact&next=0&by=0&bar=0&idle=1` (`idle=1` mostra o card mesmo sem música).

## 19. Ajuste ao tamanho da janela
O GM Stream ajusta o zoom sozinho conforme o tamanho da janela: janela menor encolhe tudo proporcionalmente (mínimo 60%), tela grande aumenta um pouco. A janela pode ser reduzida até 760x480.

## 20. Ícone do programa
- A janela e a barra de tarefas usam o ícone do GM Stream.
- Se você abre pela pasta (`npm start`), dê dois cliques em **Criar atalho GM Stream.vbs**: ele cria na Área de Trabalho um atalho com o ícone, que você pode fixar na barra de tarefas.
- Instalador (`npm run dist`): o ícone no `.exe` só é embutido se o Windows permitir (ative o **Modo de desenvolvedor** do Windows ou rode o terminal como administrador) e `signAndEditExecutable` for trocado para `true` no `package.json`.

## 21. Fechar e reabrir painéis
Cada painel da tela principal (Chat, Alertas, Resgates, Song request, Cenas) tem um **×** no título para fechar o que você não usa. Para trazer de volta, use o botão **Painéis** na barra lateral (um número mostra quantos estão fechados): lá cada painel tem Reabrir/Fechar e há o botão **Reabrir todos**. A escolha fica salva e entra no backup.

## 22. Painel de Playlists
Novo painel **Playlists** na tela principal: clique em **▶ Tocar** para começar uma playlist agora (ela vira a ativa e toca sozinha quando a fila esvaziar), ou abra a playlist (clique no nome) e clique numa música para tocar só ela. Opções no topo: tocar sozinha quando a fila esvaziar e ordem aleatória. **Gerenciar** abre a janela completa para criar e editar. Para quem já tinha layout salvo, o painel aparece flutuando no meio da tela: use Editar layout para arrastar até o lugar desejado, ou feche no ×.

## 23. Ímã entre painéis e Song request mais limpo
- Ao mover ou redimensionar painéis (Editar layout), as bordas **grudam** nas dos outros painéis e nas bordas da tela quando chegam perto. Segure **Alt** enquanto arrasta para soltar o ímã. Dá para desligar em Personalizar > Layout.
- O campo "Nome ou link / Adicionar" saiu do painel Song request. Para adicionar músicas use o `!sr` no chat ou Playlists > Gerenciar.

## 24. Bot do GM
Botão **Bot do GM** na barra lateral.
1. **Conta do bot:** crie uma conta nova na Twitch (ex.: GMBot). Em *Conectar conta do bot* o navegador abre: entre na conta do BOT (use janela anônima) e autorize. Depois clique em *Tornar moderador* e *Enviar mensagem de teste*. Sem a conta do bot, as mensagens saem pela sua conta.
2. **Comandos personalizados:** `!discord`, `!regras`... com resposta, quem pode usar (todos, inscritos, VIPs, moderadores, só você) e tempo de espera. Variáveis: `{user}` `{alvo}` `{musica}` `{proxima}` `{fila}` `{uptime}` `{titulo}` `{contagem}`.
3. **Controle do GM pelo chat** (moderadores ou só você): `!cena <nome>`, `!proximacena`, `!camada <nome>`, `!volume 0-100`, `!pausar`, `!retomar`, `!limparfila`, `!playlist [on|off]`, `!tocarplaylist <nome>`, `!lento [s]`, `!subs`, `!emote`, `!seguidores`, `!shield`, `!limparchat`, `!comercial [s]`. Dá para desmarcar cada um. O bot responde com o resultado.
4. **Mensagens automáticas:** a cada X minutos, só com a live no ar e só se houve um mínimo de mensagens no chat.
5. **Agradecimentos:** follow, sub, subs presenteadas, bits e raid, com texto editável (`{user}` `{detalhe}` `{mensagem}`).
6. **Discord:** cole o link de um webhook (Editar canal > Integrações > Webhooks). Quando a live começa, o GM posta o aviso (uma vez por transmissão; `@everyone` funciona).
Os comandos do song request (`!sr`, `!pular`, `!fila`...) continuam como antes e agora respondem pelo bot. Stream Deck ganhou *Definir volume* e *Tocar playlist pelo nome*.
- Cada seção do Bot do GM (conta do bot, comandos, controle, mensagens automáticas, agradecimentos e Discord) tem seu botão **? Como obter / Como usar** com passo a passo e links. A ajuda do Song request também explica playlists e o link do overlay.

## 25. Pasta dist sempre limpa
`npm run dist` agora apaga o conteúdo da pasta `dist` antes de gerar o instalador, então sobra só a versão nova. Para limpar sem gerar nada (mantendo só o instalador mais recente), dê dois cliques em **Limpar dist (manter ultima).bat** ou rode `npm run limpar-dist`.

## 26. Ícone no .exe, atalho e barra de tarefas
- O gerador (`npm run dist`) agora coloca o ícone do GM dentro do `.exe` (pacote `rcedit`, instalado com `npm install`). Isso corrige o ícone do atalho da área de trabalho e da barra de tarefas no programa instalado. Depois de gerar, desinstale o antigo e instale o novo.
- Rodando pela pasta (`npm start` ou atalho do `.vbs`) o app usa outro identificador do Windows, para não ser confundido com o programa instalado.
- Se o ícone antigo ainda aparecer depois de instalar, apague o atalho antigo da área de trabalho (o instalador cria um novo) e, se preciso, desafixe e fixe de novo na barra de tarefas.

## 27. Controle do OBS pelo GM
Painel **Controle do OBS** na tela principal (para quem já tinha layout salvo ele entra flutuando: arraste com Editar layout).
1. No OBS (28 ou mais novo): Ferramentas > Configurações do servidor WebSocket > Ativar servidor WebSocket (porta 4455) > Ativar autenticação e defina uma senha.
2. No GM: painel Controle do OBS > Configurar > marque "Controlar o OBS pelo GM Stream", cole a senha e clique em Salvar e conectar. O botão "? Como configurar o OBS" tem o passo a passo.
3. O painel mostra as cenas do OBS (clique para trocar), **Iniciar/Encerrar live** (pede confirmação ao encerrar) com contador de tempo, **Gravar/Parar** (com pausa) e os botões de **microfone** e **áudio do desktop**.
4. Stream Deck: grupo "OBS (controle direto)" com live, gravação, pausa, mutar mic/desktop, salvar replay e uma ação por cena do OBS.
5. Bot do chat: `!obscena <nome>`, `!obsmutar [mic|desktop]`, `!obsgravar` (moderadores) e `!obslive` (só o streamer).
A conexão volta sozinha se o OBS for fechado e aberto de novo.

## 28. Painéis que encolhem junto
Ao diminuir um painel (Editar layout), botões, textos e campos dele ficam menores proporcionalmente, em largura e altura, para não esconder informação. Aumentando o painel de novo, tudo volta ao tamanho normal.

## 29. Clipes: link só quando o clipe existe
O GM não inventa mais o link do clipe. Ele espera a Twitch confirmar (até ~25 s) e, se ainda estiver processando, continua conferindo em segundo plano por até 2 minutos: o link aparece sozinho na lista de Clipes, em Alertas, e só então é avisado no chat. Em Clipes, itens ainda processando têm o botão **Verificar**; se a Twitch não criar o clipe, o item mostra "A Twitch não criou este clipe". Clipes antigos que abrem "conteúdo indisponível" são esses links não confirmados: tire da lista com o ×.
- **Testar criação de clipe:** em Configurações > Diagnóstico, com a live no ar, o botão "Testar criação de clipe" cria clipes de teste e mostra o que a Twitch respondeu (permissões, tempo no ar, resposta de cada etapa). Serve para descobrir por que um clipe não aparece; o texto pode ser copiado e enviado.

## 30. Aviso de live no Discord
O aviso automático agora sai **uma vez por transmissão da Twitch** (o GM guarda o horário de início de cada live). Antes ele ignorava a live se você reiniciasse em menos de 30 min ou se o último aviso tivesse menos de 2 h, o que atrapalhava testes seguidos. Se o GM for aberto no meio de uma live ainda não avisada, ele avisa também; se o Discord recusar, tenta de novo em 5 minutos e mostra o erro. A checagem roda a cada 30 s. Em Bot do GM > Discord aparece o horário do último aviso e o botão "Enviar aviso de teste" confere o webhook.

## 31. Avisos no canto superior direito
Os avisos (pop-ups) agora aparecem no canto superior direito da janela, em vez de embaixo.

## 32. Perfis de layout
No topo da tela, ao lado dos status, fica o seletor de **perfil**. Cada perfil guarda quais painéis estão abertos e a posição e o tamanho deles (ex.: "Jogando", "Só conversando", "Edição"). Trocar de perfil reorganiza a tela na hora, e tudo o que você mexer (mover, redimensionar, fechar painéis) é salvo no perfil em uso.
- Botão **Perfis**: criar (começa com o layout atual), renomear, duplicar e apagar (até 12 perfis, sempre fica pelo menos um).
- **Stream Deck:** ação "Trocar de perfil de layout" com o nome do perfil no campo.
- Os perfis entram no backup junto com a personalização. Cores, fontes e tamanhos de texto continuam valendo para todos os perfis.

## 33. Alertas por link
Botão **Alertas** na barra lateral. Cole o link dos seus alertas (Streamlabs, StreamElements ou outro widget), dê um nome e arraste o retângulo para onde ele deve aparecer na tela; puxe o canto para mudar o tamanho. O **link do OBS** dessa aba (`/alertas`) é uma saída própria: no OBS, Fonte > Navegador, cole o link, largura 1920 e altura 1080. Fica independente das Cenas e atualiza sozinho quando você mexe.
- Até 20 alertas; o quadradinho de cada um liga e desliga sem apagar.
- Os links entram no backup. Eles são secretos: não mostre na live.
- Alguns sites recusam aparecer dentro de outra página; nesse caso use o link dele direto como fonte Navegador no OBS.
- **Ajuste fino (0.23.1):** cada retângulo tem alças em todas as bordas e cantos; setas do teclado movem (Shift = passo maior, Ctrl + setas muda o tamanho); abaixo de cada alerta dá para digitar X, Y, Largura e Altura em pixels da tela do OBS (1920 x 1080) ou clicar em "Tela toda". O botão **Abrir** testa o link no navegador: se o próprio site mostrar "Page not found", o link do widget está errado ou foi apagado; gere de novo no site.
- **0.23.2:** a saída `/alertas` carrega os links sem restrições de moldura e sem enviar a origem (`127.0.0.1`), o que resolve widgets que mostravam "Page not found" só dentro do OBS.

## 34. Alertas: ajuste do conteúdo e link de teste
- Cada alerta tem **Ajuste do conteúdo**: Zoom (%) e Mover X/Y (pixels da tela 1920 x 1080), como o recorte do OBS. Serve quando o retângulo está no canto, mas o conteúdo do widget tem margem própria e não encosta. "Zerar ajuste" volta ao normal.
- **Copiar link de teste**: use no OBS no lugar do link normal. Cada alerta aparece com um contorno rosa e um rótulo com nome, posição e tamanho, para ver exatamente onde está cada um.
- **0.24.1:** o botão **? Como usar** da aba Alertas agora traz o passo a passo completo (link, posição, medidas, OBS, ajuste do conteúdo e link de teste).

## 35. Botão Novidades
No topo, ao lado de **Perfis**, o botão **Novidades** mostra o que chegou em cada atualização (patch notes). Uma bolinha vermelha aparece nele quando há uma versão nova que você ainda não viu. Para mim (ou quem editar o programa): a lista fica em `src/renderer/novidades.js`; basta acrescentar uma entrada no começo.

## 36. Filtros do chat unificado
Acima do chat ficam botões de **Twitch, YouTube, Kick e TikTok** (os três últimos só aparecem quando configurados). Clique para esconder ou mostrar as mensagens daquela plataforma; a escolha fica salva. A bolinha mostra a conexão (verde conectado, amarelo conectando, vermelho erro; passe o mouse para ver o detalhe) e o número é a quantidade de mensagens da sessão. O campo **Buscar no chat** filtra por nome ou texto em todas as plataformas.
- **0.25.1:** Kick: o erro de conexão agora traz o código e a mensagem do Kick e o id do chatroom usado, aparece uma vez só (sem repetir a cada tentativa) e, se o Kick recusar de vez, o GM para de tentar até você clicar em "Reconectar Kick".
- **0.25.2:** Kick: o site trocou a chave do Pusher em outubro de 2026 e a conexão dava "código 4001: App key ... not in this cluster". O GM agora pergunta ao Kick a chave atual e, se não conseguir, tenta as chaves conhecidas (a nova e a antiga) em sequência. Se o Kick mudar o sistema de chat de novo, o erro continua aparecendo com código e motivo.

## 37. Painéis de link
Mostra uma página da web **dentro do GM**, em tempo real, como um painel normal. Exemplo: o widget **Lista de eventos** da Streamlabs.
1. Na Streamlabs, abra o widget (Lista de eventos, Chat box, Metas...) e copie o **Link do widget**. Esse link já traz o acesso, então não depende de login.
2. No GM: botão **Painéis** da barra lateral, seção **Painel de link**. Dê um nome, cole o link e clique em **Criar painel**.
3. Arraste e redimensione em **Editar layout**. O painel entra nos perfis de layout, fecha com o × e reabre pelo botão Painéis; **Remover** apaga de vez.
- Cada painel tem **Recarregar** e **Abrir no navegador**. Até 8 painéis.
- O GM libera a exibição desses sites dentro do app (alguns proíbem ser mostrados em moldura) e impede que eles tirem o GM do lugar ou abram janelas.
- Páginas que exigem login (como o painel completo do site) podem não manter o login dentro do painel; prefira links de widget.
- **0.26.1:** os painéis de link agora abrem a página como um site de verdade (guia própria do GM com cookies salvos). O login funciona dentro do painel, inclusive "Entrar com Twitch" (abre uma janelinha), e continua salvo ao fechar e abrir o GM. Antes, o login voltava sempre para a tela de entrada porque o site era mostrado como "de terceiros" e não gravava o acesso.
- **0.26.2:** cada painel de link tem **zoom** (− e + de 10 em 10%, de 30% a 300%; clique na porcentagem para voltar a 100%). Cada painel lembra o próprio zoom.

## 38. Atalhos de teclado (Rise Mode Controller e similares)
Na janela **Stream Deck**, seção **Atalhos de teclado**: escolha uma ação (as mesmas do Stream Deck: limpar chat, pular música, trocar cena, OBS...), clique no campo e aperte a combinação (precisa de Ctrl, Alt ou Shift, ou uma tecla F). Clique em **Adicionar atalho**. Funciona mesmo com o GM em segundo plano.
- No controle (por exemplo o Rise Mode Controller): arraste a ação **Hotkey** (Caixa de Ferramentas) para o botão e grave a mesma combinação.
- Se a combinação já for usada por outro programa, o GM avisa que não registrou: troque por outra. Até 30 atalhos; entram no backup.

## 39. Teclas de mídia e música anterior
As teclas de mídia do teclado (**anterior, pausar/continuar e próxima**) controlam o song request do GM, mesmo com o GM em segundo plano. A caixinha **Usar as teclas de mídia do teclado**, no painel Song request, liga e desliga (desligada, as teclas voltam para os outros programas, como o Spotify do navegador). Enquanto ligada, o GM fica com essas teclas.
- Novo botão **Anterior**: com mais de 5 segundos de música, volta ao começo dela; antes disso, toca a última música que passou (guarda as últimas 30). A música que estava tocando volta para o começo da fila.
- A ação **Música anterior** também está no Stream Deck (`/musica-anterior`) e na lista de atalhos de teclado.
- **0.28.1:** troca de música mais rápida. Antes, a cada música o mpv chamava o yt-dlp para descobrir o áudio, o que levava de 5 a 10 segundos. Agora o GM resolve o endereço do áudio da próxima música (da fila ou da playlist) enquanto a atual toca, e também já guarda o endereço quando o pedido é feito. Se o endereço guardado falhar ou vencer, ele volta sozinho ao jeito antigo. A primeira música depois de abrir o GM (sem nada preparado) ainda leva o tempo normal.
- **0.38.0:** versão para Linux (AppImage e .deb) e importação do backup do Windows.
- **0.38.1:** corrige a geração do .deb (faltava o campo "homepage" no package.json). Primeira versão com o executável do Linux já gerado.
- **0.39.0:** **Resumo das lives** (`summary.js`, `summary-ui.js`): relatório automático no fim de cada live, histórico, copiar texto e enviar ao Discord. Pasta do mpv e yt-dlp fora do app (`%APPDATA%\GM Stream\bin`). Instalador do Windows passa a vir pronto.
- **0.39.1:** não avisa mais o erro 404 dos emotes do canal no FFZ/BTTV (só quer dizer que o canal não tem emotes lá). Instalador: atalhos da área de trabalho e do menu Iniciar, o próprio instalador e a lista de programas usam o ícone do GM (`build/installer.nsh`, `installerIcon`/`uninstallerIcon`).
- **0.40.0:** **Painel Twitch** (`channel-ui.js`, `twitch.channel()`): anúncios com um clique, agenda e adiamento de anúncios, título/categoria/tags com modelos, marcador, modos do chat, anúncio, raid/shoutout, enquetes e palpites. Novas permissões da Twitch (refazer o login). Stream Deck: comercial de 30/90 s, adiar anúncio e marcador. Resumo das lives tolera pequenas diferenças no horário de início.
- **0.41.0:** camada **Câmera** nas cenas (`obscam.js`): o GM põe a webcam do OBS no lugar e no tamanho da camada a cada troca de cena. Telas Gameplay e Só conversando do Estúdio já entram com a câmera encaixada. "Painel do canal" passa a se chamar **Painel Twitch**.
- **0.42.0:** camada **Chat** nas cenas (Twitch + YouTube + Kick + TikTok com emotes), com janela **Personalizar aparência** e prévia ao vivo (`src/overlay/chatbox.js` + `chatbox.css`, `chatstyle-ui.js`), página só de chat em `/chat`. Menu de adicionar das cenas agrupado (Do GM, Básico, Chat do site) com Espectadores, Tela do Estúdio e chat da Twitch/Kick pelo site. Telas do Estúdio entram por baixo das outras camadas.
- **0.43.0:** grupo **Do OBS** no menu de adicionar das cenas: captura de tela, de janela e de jogo (com botão para criar no OBS e escolher monitor/janela) e qualquer outra fonte ou **cena do OBS**, com a mesma mecânica da câmera. A ordem no OBS segue a ordem das camadas no editor.
- **0.44.0:** **Som e imagem** (`obsfx.js`, `fx-ui.js`, botão no painel OBS): filtros de voz do GM no OBS (ruído, noise gate, ganho, compressor, limitador) com calibração automática de 10 s e medidor ao vivo, filtros de câmera (cor, temperatura, nitidez) com estilos prontos e prévia, e verificação das configurações da live para a Twitch. Corrige um laço ao reidentificar no OBS.
- **0.44.1:** o instalador do Windows volta a trazer a pasta `bin` com o **mpv** (e a `d3dcompiler_43.dll`), então o song request não some mais a cada atualização. Novo botão **Baixar yt-dlp** em Configurações > Backup e ferramentas, que baixa o yt-dlp do GitHub oficial para a pasta de programas do GM (aparece só quando o yt-dlp não é encontrado, com um aviso ao abrir o GM).
- **0.45.0:** **Transições entre cenas** (`src/overlay/transitions.js`, `transitions-ui.js`): 12 efeitos (corte, esmaecer, deslizar, empurrar, zoom, desfocar, círculo, cortina colorida, faixas, glitch, flash e vídeo stinger), com duração, direção, cores, transição geral e por cena e prévia ao vivo. A câmera e as capturas do OBS trocam no meio da transição.
- **0.46.0:** **Comandos de voz** offline (Vosk + modelo em português): palavra-chave + frase executam qualquer ação do Stream Deck, cenas por voz, teste livre e aviso de palavras fora do dicionário. O reconhecedor roda numa janela escondida e isolada (`src/voice`), servida pelo servidor local.
- **0.47.0:** **Efeitos da câmera** em Som e imagem: espelhar, de cabeça para baixo, formato (cantos arredondados, círculo), aproximar (enquadrar) e fundo (remover ou desfocar com IA, ou tela verde), com detecção do filtro da NVIDIA e do plugin Background Removal.
- **0.48.0:** **Alertas do GM**: alertas próprios de follow, sub, re-sub, presente, bits, raid e Super Chat, com imagem/vídeo, som, animação, fila (pausar/pular) e a mensagem lida pelas vozes do Windows com efeitos.
- **0.49.0:** **Imagens e sons prontos** nos Alertas do GM: 11 imagens animadas (SVG em loop, fundo transparente), 12 sons e 3 pacotes (Festa, Clássico, Neon).
- **0.50.0:** **Caixas temáticas** para o texto dos alertas (tático M4/AK/pistola, terror, pixel, fantasia, neon, corrida, futebol) e correção da galeria de prontos, que só aceitava a primeira escolha.
- **0.51.0:** galeria única **Caixas do texto** (Sem caixa, Fundo simples e temáticas) com prévias grandes, armas redesenhadas com mais detalhe e ajuste de tamanho das decorações.
- **0.51.1:** armas das caixas táticas no estilo ilustrado realista (contorno, aço com brilho, madeira com veios). Gerador dos desenhos em `build/armas-gerador.py`.
- **0.52.0:** chat do painel com ícone da plataforma em toda mensagem (inclusive Twitch), dois-pontos depois do nome e cor do nome ajustada para ficar legível.
- **0.53.0:** mover/redimensionar/cortar **como no OBS** no editor de Cenas, nos Alertas por link e na prévia dos Alertas do GM (encaixe, Shift, Alt para cortar, Ctrl, setas e Ctrl+R/F/S/D).
- **0.53.1:** editor de Cenas escolhe a camada pelo ponto clicado na ordem real (câmera/captura atrás embaixo), clique repetido pega a de baixo e moldura de seleção por cima de tudo.
- **0.54.0:** menu lateral com o grupo **Twitch** (Painel Twitch, Resumo das lives e Recompensas).
- **0.55.0:** menu lateral com os grupos **Adicionais**, **Alertas**, **Personalização** e **Badges da Twitch**.
- **0.56.0:** importar **playlist do Spotify** nas playlists do song request (tocando pelo YouTube ou pelo app do Spotify).
- **0.57.0:** Alertas por link com seleção igual ao editor de Cenas e **prévia ao vivo** dos alertas no quadro.
- **0.58.0:** visual novo: tema **Neon Arcade** (padrão), topo com AO VIVO + tempo de live + espectadores, chat e song request redesenhados, cabeçalhos iguais em todos os painéis.
- **0.71.1:** camada Link com `scale` + `pageW`/`pageH`: a página tem tamanho fixo e é escalada para a caixa (overlay e prévia), sem cortar ao diminuir; ligado por padrão em links novos.
- **0.71.0:** Editor de cenas com prévia ao vivo das camadas Link: página `/links-previa` (`src/overlay/linksprevia.html`) por trás das caixas, recebe as posições por `postMessage` e não recarrega os widgets ao arrastar; opção `gm.scprev` embaixo do quadro.
- **0.70.0:** GM sem Twitch: Primeiros passos perguntam onde faz live (`livePlatforms`, essenciais); chat do Kick/YouTube/TikTok passa por Ações na tela, comandos e bot, com resposta na mesma plataforma (`bot.say(texto, plataforma)`); login oficial do Kick (OAuth PKCE, `/kick-callback`) para responder; YouTube responde com a conta da Live no YouTube; ao vivo sem Twitch vem do Kick/YouTube.
- **0.69.0:** topo só com os serviços conectados; caixinha "Essencial" por serviço em Configurações (`ess_<serviço>`, Twitch já marcada): essencial aparece sempre, vermelha (`.pill.down`) quando cai; aviso ao abrir (`startupCheck`, 20 s) dos essenciais e configurados que não conectaram.
- **0.68.3:** desfeitas as mudanças de transição/câmera da 0.67.1 à 0.68.2 (`main.js`, `obscam.js`, `transitions.js`, `overlay.html`, `transitions-ui.js` iguais à 0.67.0); fica só a correção da etiqueta "sua versão" em Novidades.
- **0.68.2:** `obscam.apply` não desliga mais as fontes fora da cena: leva para fora da tela (-3x a tela) e deixa ligadas, para não demorarem a religar (webcam/captura).
- **0.68.1:** sem tela preta no fim: cena nova entra sem esmaecer, no stinger 40 ms antes do fim do vídeo; o overlay manda `trNear` ~300 ms antes do fim e o GM já pede a câmera ao OBS.
- **0.68.0:** transição com a cena nova só no fim (`late` em `transitions.js`, tipos `LATE`); o overlay avisa troca e fim (`trSwap`/`trDone`) e a câmera do OBS acompanha; Novidades marca a versão exata.
- **0.67.2:** câmera só no fim de todas as transições; no stinger o overlay avisa o fim (`/report` com `trDone`) e o GM mostra a câmera nessa hora (reserva de 8 s).
- **0.67.1:** câmera do OBS na transição: nas que não cobrem a tela ela some no começo e volta no fim (`camHideForTransition` no `main.js`); se o lugar não muda, não pisca.
- **0.67.0:** atualização pelo próprio GM: lê o `gm-versao.json` público no Drive, avisa, baixa o instalador, confere o SHA-256 e instala em silêncio.
- **0.66.1:** o OBS reconecta sozinho (vigia a cada 15 s, tempo limite de conexão e ao voltar da suspensão); correção: os segredos (logins, senha do OBS) eram lidos antes do app ficar pronto e podiam ser gravados em branco; agora só são abertos depois e nunca são apagados.
- **0.66.0:** playlists pelo celular (trocar e adicionar por link/nome) e importar link de playlist do YouTube/Spotify como playlist nova.
- **0.65.2:** câmera: move todas as cópias da fonte na cena do OBS, confere se o OBS aceitou, avisa sobre grupo/cadeado e mostra o último resultado na camada Câmera.
- **0.65.1:** trocar de cena no OBS troca a cena do GM ligada (mesmo nome ou a escolhida no editor), e a câmera vai para o lugar certo.
- **0.65.0:** controle pelo celular na rede de casa (QR code, vira app na tela inicial): cenas, camadas, ações na tela, música, chat, alertas e OBS.
- **0.64.0:** ações na tela: o público mostra camadas, troca de cena por um tempo ou solta imagem e som pelo chat (!comando) ou por resgate de pontos do canal.
- **0.63.0:** temas das cenas realistas (Dragão, Gato, Cachorro, Ceifador, Lobo) nos últimos eventos, com a foto da cena no fundo do card.
- **0.62.0:** cenários realistas no Estúdio (Dragão, Gato, Cachorro e Ceifador em vídeo com ação, Lobo novo com neve), feitos com IA e já no instalador.
- **0.61.0:** últimos eventos com uma camada por tipo nas Cenas, imagem animada própria de cada tipo e o jeito "lado a lado" que cresce conforme os tipos marcados.
- **0.60.0:** overlay de **últimos eventos** (seguidor, sub, presente, bits, raid, doação) nos temas do Estúdio, com o nome animado e ajustado à caixa; imagens prontas dos alertas e cenários animados redesenhados.
- **0.59.1:** o card da música também some quando a música está pausada.
- **0.59.0:** **card da música** novo no OBS: capa, nome, tempo e quem pediu; tamanho segue a camada; some quando não tem música.
- **0.37.0:** "Modo rápido" opcional nos pedidos de música (player mpv sempre aberto, troca de música quase sem pausa).
- **0.36.0:** guia "Primeiros passos" com prints, links e campos para preencher (abre na primeira vez).
- **0.35.1:** passo a passo para conectar o LivePix nas Configurações.
- **0.35.0:** pedido de música por doação no LivePix (API oficial, `livepix.js`): valor mínimo, modo "só por doação".
- **0.34.2:** overlay de espectadores redesenhado (cápsula com etiquetas das plataformas online, total animado). Parâmetros novos: `rotulo=0`, `ponto=0`.
- **0.34.1:** o endereço do overlay de espectadores agora fica em Configurações > Contador de espectadores (OBS).
- **0.34.0:** contador de espectadores (Twitch, YouTube, Kick): chip no GM com opção de esconder e overlay `/espectadores` para o OBS (`viewers.js`).
- **0.33.0:** aba **Live no YouTube** (`ytlive.js`, `ytlive-ui.js`): login Google por código, modelos, criação da transmissão pela API (liveBroadcasts, bind, categoria/tags, miniatura).
- **0.32.1:** corrige erro de inicialização do 0.32.0 (`handle` usado antes de existir).
- **0.32.0:** emotes da Twitch, BetterTTV e FrankerFaceZ no chat (`emotes.js`, `emotes-ui.js`); caixa "Emotes" liga/desliga.
- **0.31.2:** Configurações > "Apoie o projeto": QR code e link do LivePix (gerador de QR próprio, sem biblioteca).
- **0.31.1:** alertas do Streamlabs limpos (só eventos reais, com nome, ação e plataforma); etiqueta da plataforma também nos alertas da Twitch.
- **0.31.0:** Deezer no song request (busca pelo Deezer, áudio pelo YouTube; `dz nome` ou link de faixa) e opção "Aceitar pedidos só dessa fonte".
- **0.30.2:** Retorno do OBS também captura janelas abertas (Projetor em janela do OBS), para quando a câmera virtual não aparece.
- **0.30.1:** Retorno do OBS mostra os nomes das câmeras que enxerga e ganhou o botão Atualizar.
- **0.30.0:** painel **Retorno do OBS** (vídeo ao vivo da Câmera virtual do OBS dentro do GM; começa fechado, ligue em Painéis).
- **0.29.1:** no Sobre do canal, primeiro escolhe-se o tema e depois o modelo, com miniaturas já no tema escolhido.
- **0.29.0:** nova aba **Sobre do canal** (seção 40): editor de painéis do Sobre da Twitch com 10 modelos, temas do Estúdio, exportação em PNG.
- **0.28.2:** a primeira música da playlist ativa fica preparada logo depois de abrir o GM (e sempre que você troca de playlist ou de opções). No modo aleatório, o botão de tocar a playlist usa justamente a música já preparada.

## 40. Sobre do canal (painéis da Twitch)

Botão **Sobre do canal** na lateral. Cria banners para os painéis do Sobre da Twitch (320 px de largura; exportados em 640 px para ficar nítidos).

- 10 modelos prontos: Regras, Setup, Sobre, Discord, Donate, Redes, Comandos, Horários, Parceiros e FAQ, cada um com título e texto de exemplo editáveis.
- Usa os temas do Estúdio de telas, fonte, cor de destaque, altura (64 a 240 px) e posição do fundo.
- **Baixar PNG**, **Baixar todos os modelos** (numa pasta) e **Copiar o texto de baixo** (descrição do painel).
- Fica salvo na configuração (`about`) e entra no backup.

## 41. Live no YouTube

Botão **Live no YouTube** na lateral. Prepara e cria a transmissão sem abrir o site.

- Configuração única no Google Cloud: ativar a YouTube Data API v3 e criar um ID do cliente OAuth do tipo "TV e dispositivos de entrada limitada". O passo a passo está no "? Como usar" da aba.
- Login por código (como o da Twitch). Para o login não expirar em 7 dias, publique o app na Tela de permissão OAuth.
- Modelos salvos (`ytPresets`): título, descrição, categoria, tags, visibilidade, latência, DVR, começar/encerrar sozinha, miniatura. Título e descrição aceitam {data} e {ano}.
- Criar transmissão: cria a live, liga na primeira chave de transmissão do canal, aplica categoria/tags e envia a miniatura. Canal precisa estar habilitado para transmitir ao vivo.
- Segredo e tokens ficam criptografados na configuração.

## 42. Espectadores

Chip **Assistindo: N** no topo do GM (soma de Twitch, YouTube e Kick). Passe o mouse para ver cada plataforma; clique para esconder/mostrar (salvo em `viewersShow`).

- Twitch: a cada 30 s (API oficial). YouTube: a cada 60 s (`liveStreamingDetails.concurrentViewers`, 1 unidade da cota). Kick: a cada 60 s, API não oficial (pode ser bloqueada).
- Overlay do OBS: `/espectadores`. Parâmetros: `separar=1`, `plat=twitch,youtube`, `offline=1`, `olho=0`, `rotulo=0`, `ponto=0`, `bg`, `color`, `accent`, `font`.

## 43. Pedir música por doação (LivePix)

Em Configurações > Pedidos de música. O GM consulta `GET /v2/messages` do LivePix a cada 15 s (OAuth client credentials, escopo `messages:read`) e, para cada doação nova, adiciona a música escrita na mensagem.

- Na primeira consulta o GM só marca as doações que já existiam: doações antigas nunca viram pedido.
- A mensagem da doação tem no máximo 32 caracteres no LivePix: serve para "artista música", não para links.
- Valor mínimo em R$ (`srLivepixMin`); doações marcadas (`flagged`) ou sem texto não entram.
- `srDonationOnly`: o !sr e a recompensa de pontos passam a recusar pedidos de espectadores (a streamer continua podendo).

## 44. Primeiros passos

Pop-up com 8 etapas que abre sozinho na primeira vez (quando não há Client ID da Twitch e o guia nunca foi fechado). Reabra pelo botão "Primeiros passos" no menu da esquerda.

- Etapas: Bem-vinda, Twitch (obrigatória), OBS e overlays, pedidos de música, alertas de doação, chat de outras plataformas, menu e checklist final.
- Cada etapa traz passos, links, valores para copiar e campos que salvam direto na configuração.
- Os prints ficam em `src/renderer/img/setup-*.png`.

## 45. Modo rápido (pedidos de música)

Configurações > Pedidos de música > "Modo rápido" (desligado por padrão). O mpv fica aberto o tempo todo e o GM só manda o endereço do áudio da próxima música, que já é resolvido enquanto a atual toca. Se algo falhar, a música toca do jeito normal.

## 46. Linux

**Gerar o pacote** (em uma máquina Linux, com Node 18+ instalado). O zip do Linux traz dois atalhos: `instalar-dependencias-linux.sh` (mpv e yt-dlp) e `gerar-linux.sh` (faz o comando abaixo). Ou, na mão:

```
npm install
npm run dist:linux
```

Saem na pasta `dist/` o `GMStream-<versão>.AppImage` e o `GMStream-<versão>.deb`.

**Instalar as dependências do sistema** (o Linux não usa a pasta `bin/` do Windows):

- mpv: `sudo apt install mpv` (Ubuntu/Debian; o .deb já pede o mpv).
- yt-dlp: `sudo apt install yt-dlp` ou `pipx install yt-dlp`. Mantenha atualizado, o YouTube muda sempre.

**Abrir:**

- AppImage: `chmod +x GMStream-*.AppImage` e dê duplo clique ou rode no terminal.
- .deb: `sudo apt install ./GMStream-*.deb`.
- Ubuntu 24.04 ou mais novo pode bloquear o AppImage por causa do sandbox. Se não abrir, rode com `--no-sandbox` ou instale o .deb.

**Importar o backup do Windows:** copie a pasta `GMStream-backup` para o Linux e use Configurações > Backup > Importar. Os logins da Twitch e do Spotify precisam ser refeitos.

**Diferenças no Linux:**

- Atalhos globais (clipe, teclas de mídia) podem não funcionar no Wayland. No X11 funcionam.
- A captura de janelas para o retorno do OBS depende do PipeWire (Wayland) ou do X11.
- As senhas e tokens ficam criptografados só se houver um chaveiro (GNOME Keyring ou KWallet). Sem ele, ficam salvos sem criptografia na pasta de dados do app.
- Para a música não ir ao VOD, use o PipeWire/PulseAudio (pavucontrol) para mandar o GM a uma saída separada e capture essa saída no OBS.

## 47. Resumo das lives
Botão **Resumo das lives** na barra lateral.
- Com a Twitch conectada, o GM percebe sozinho quando a live começa e conta: tempo no ar, pico e média de espectadores (Twitch + YouTube + Kick), novos seguidores, inscrições, subs presenteados, bits, raids, doações (Streamlabs, StreamElements, LivePix e Super Chat), mensagens e pessoas no chat, músicas tocadas, clipes, resgates e ações de moderação.
- Quando a Twitch mostra a live como encerrada (duas checagens seguidas, cerca de 1 minuto), o resumo é salvo e abre sozinho (dá para desligar). **Encerrar agora** gera o resumo na hora.
- **Copiar texto** e **Enviar ao Discord** (usa o webhook do Bot do GM). Opção para mandar no Discord automaticamente no fim da live.
- Se o GM fechar no meio da live, a contagem continua quando ele abrir de novo. Guarda as últimas 60 lives em `lives.json`, na pasta de dados do GM. Alertas de teste não entram na conta; lives com menos de 3 minutos e sem nenhum evento são ignoradas.
- Valores de doação em moedas diferentes aparecem separados. Presentes do TikTok contam como doação, mas sem valor.

## 48. Pasta do mpv e do yt-dlp e instalador pronto
- Em **Configurações > Backup e ferramentas**, o botão **Pasta do mpv e yt-dlp** abre `%APPDATA%\GM Stream\bin` (no Linux, `~/.config/GM Stream/bin`). O que estiver ali tem prioridade e **continua no lugar depois de qualquer atualização**, porque fica fora da pasta do programa. A linha abaixo do botão mostra se o mpv e o yt-dlp foram encontrados.
- A partir da 0.39.0 o instalador do Windows (`GMStream-Setup-<versão>.exe`) já vem pronto em cada atualização. Desde a 0.44.1 ele traz o **mpv** na pasta `bin`. O **yt-dlp** não vai junto (ele se atualiza sozinho e muda toda semana): use o botão **Baixar yt-dlp**, que guarda ele na pasta de programas e ele continua lá nas próximas atualizações. A pasta `bin/` do projeto continua funcionando para quem gera o .exe no próprio PC.
- O `package.json` ganhou `"publish": null` (o GM não usa atualização automática pela internet), o que evita um erro no fim do `npm run dist` fora do Windows.

## 49. Painel Twitch
Botão **Painel Twitch** no menu da esquerda (logo abaixo de Criar clipe).
- **Anúncios:** botões grandes de 30 e 60 segundos (e 90, 120, 180). A linha de baixo mostra o próximo anúncio automático da Twitch com contagem regressiva, quando foi o último, quanto tempo falta sem anúncio de entrada (pre-roll) e quantos adiamentos você tem. **Adiar 5 min** empurra o próximo anúncio.
- **Título e categoria:** muda o título, busca e escolhe a categoria, edita as tags e salva na Twitch. **Salvar como modelo** guarda a combinação para trocar com um clique (entra no backup).
- **Ações rápidas:** criar clipe, **marcar momento** (marcador no VOD, com descrição opcional), modos do chat como botões que acendem quando ligados (lento 30 s, só seguidores, só inscritos, só emotes, sem repetição, Shield Mode), anúncio colorido no chat, raid, cancelar raid e shoutout. **Moderação completa** abre a janela antiga.
- **Enquete:** pergunta, 2 a 5 opções e duração. Mostra os votos ao vivo, com botões para encerrar ou encerrar e esconder.
- **Palpites:** pergunta, 2 a 10 resultados e tempo de apostas. Mostra pessoas e pontos de cada lado, **Fechar apostas**, **Este ganhou** (entrega os pontos) e **Cancelar** (devolve os pontos).
- **Permissões novas:** depois de atualizar, em Configurações clique em **Desconectar** e depois em **Conectar Twitch** (o GM avisa). Anúncios, enquetes e palpites só existem para Afiliados e Parceiros, e quase tudo precisa da live no ar.
- No **Stream Deck** e nos atalhos de teclado: Comercial de 30, 60 e 90 segundos, Adiar o próximo anúncio e Marcador na live.

## 50. Camada Câmera nas cenas
A fonte Navegador do OBS não consegue mostrar a webcam, então quem mostra a câmera é o próprio OBS, comandado pelo GM.
- No **Editor de cenas**, **+ Câmera** cria um quadro listrado. Encaixe ele onde a webcam deve aparecer e escolha a **Câmera do OBS** (ou deixe em Automático para usar a primeira câmera do OBS). **Criar câmera no OBS** cria uma fonte "Câmera (GM)" com a sua webcam, se você ainda não tiver uma.
- Ao trocar de cena no GM (painel, Stream Deck, atalhos ou bot), o GM coloca a webcam na cena do OBS que tem a fonte do GM, no lugar e no tamanho do quadro, e **esconde a câmera nas cenas do GM que não têm camada Câmera**. Mexer no quadro com a cena ativa move a câmera no OBS na hora.
- **Encaixe:** preencher o quadro (corta as sobras; no OBS 30.1 ou mais novo) ou caber inteira. **Ordem no OBS:** atrás das camadas do GM (padrão, para molduras e telas vazadas) ou na frente delas.
- No **Estúdio de telas**, as telas Gameplay (com a moldura da webcam ligada) e Só conversando já entram na cena com a camada Câmera encaixada na janela da tela.
- Precisa do OBS conectado (painel OBS). Se a cena atual do OBS não tem a fonte do GM, o GM não mexe nela.

## 51. Chat na tela e menu de adicionar das cenas
- O **Editor de cenas** tem um menu de adicionar parecido com o + de fontes do OBS:
  - **Do GM:** Chat (todas as plataformas), Câmera ou fonte do OBS, Card de música, Música tocando, Espectadores e **Tela do Estúdio** (abre o Estúdio de telas e a tela entra direto na cena que você está editando, por baixo das outras camadas).
  - **Básico:** Link (alertas, widgets), Imagem, Vídeo e Texto.
  - **Chat do site da plataforma:** o chat da Twitch ou do Kick como a própria plataforma mostra.
- **Camada Chat:** junta Twitch, YouTube, Kick e TikTok, com emotes da Twitch, BTTV e FFZ. Mensagens apagadas pela moderação somem da tela, e "Limpar chat" limpa a tela também.
- **🎨 Personalizar aparência:** estilos prontos (Bolhas, Limpo, Neon, Barra, Cartão) e ajustes de fonte, tamanho, cores, cor dos nomes (de cada pessoa, da plataforma ou uma só), nome na linha ou em cima, ícone da plataforma, tipo e cor do fundo, transparência, cantos, espaço, lado, animação, sumir depois de X segundos, máximo de mensagens, esconder comandos (!) e esconder bots. A prévia ao vivo pode ser vista sobre fundo transparente, escuro, claro ou "em cima do jogo".
- **Copiar link só do chat** dá `http://127.0.0.1:7777/chat`, para usar o chat numa fonte Navegador separada no OBS com a mesma aparência.

## 52. Capturas e cenas do OBS nas cenas do GM
- No menu de adicionar do Editor de cenas, o grupo **Do OBS** tem **Captura de tela**, **Captura de janela**, **Captura de jogo** e **Outra fonte ou cena do OBS**. Funciona como a camada Câmera: o OBS mostra a fonte, e o GM põe ela no lugar e no tamanho do quadro quando a cena entra e esconde nas cenas que não têm essa camada.
- As capturas entram ocupando a tela toda, por baixo das outras camadas e no modo "caber inteira". Dá para mudar o tamanho, o encaixe e a ordem.
- **Criar captura ... no OBS** cria a fonte se você ainda não tiver ("Captura de tela (GM)", "Captura de janela (GM)", "Captura de jogo (GM)"). A de tela já escolhe o primeiro monitor e mostra a lista para trocar; a de janela mostra as janelas abertas para escolher; a de jogo pega qualquer jogo em tela cheia (só existe no OBS do Windows).
- A lista "Captura do OBS" mostra câmeras, capturas, outras fontes e **cenas do OBS** (uma cena inteira do OBS pode entrar dentro da cena; a própria cena não pode entrar nela mesma, e o GM avisa).
- **Ordem no OBS:** as fontes "atrás" ficam abaixo da fonte do GM e as "na frente" ficam acima dela. Entre elas, vale a ordem das camadas no editor (a de cima no editor fica por cima no OBS).

## 53. Som e imagem
Botão **🎚️ Som e imagem** no painel **Controle do OBS** (precisa do OBS conectado).
- **Voz:** escolha o microfone do OBS. **🎯 Calibrar (10 s):** fale normalmente; o GM liga só a remoção de ruído, mede o barulho de fundo e o volume da sua fala pelo medidor do OBS (descontando o volume do mixer) e acerta o ganho (fala perto de -9 dB) e o noise gate. Depois dá para ajustar: remoção de ruído (Forte = RNNoise, Leve = Speex, Desligado), volume da voz, noise gate e sensibilidade, compressor (leve, médio, forte) e limitador em -1 dB. O medidor mostra o som como vai para a live, com a faixa verde de -20 a -9 dB.
- Os filtros ficam no OBS com nomes começando por **"GM ·"**, depois dos filtros que você já tinha e na ordem Ruído > Noise gate > Ganho > Compressor > Limitador. **Remover filtros do GM** apaga só esses.
- **Câmera:** escolha a câmera do OBS, use um estilo pronto (Natural, Quente, Frio, Vibrante) e ajuste brilho, contraste, saturação, temperatura e nitidez. Cada ajuste vai para o OBS na hora, e a prévia (um print da câmera pelo OBS a cada 0,4 s) mostra o resultado.
- **Verificar a live:** confere resolução de saída, FPS, taxa de bits (no modo Simples), codificador, taxa de amostragem do áudio, quadros perdidos, uso do processador e se o microfone tem os filtros do GM, com o que fazer em cada item.

## 54. Transições entre cenas
- No **Editor de cenas**, cada cena tem **Transição ao entrar nesta cena** (usar a geral ou escolher outra) e o botão **✨ Transições...**, que abre a janela com prévia ao vivo.
- **Efeitos:** Corte seco, Esmaecer, Deslizar, Empurrar, Zoom, Desfocar, Círculo, Cortina colorida, Faixas, Glitch, Flash e **Vídeo (stinger)**.
- **Ajustes:** duração (0,15 a 3 s), direção (deslizar, empurrar, cortina, faixas), duas cores (cortina, faixas, glitch). No stinger: o vídeo (WebM com fundo transparente ou MP4), o momento da troca em % e se o som do vídeo toca.
- **Geral ou por cena:** a janela edita a transição geral (todas as cenas) ou só a de entrada na cena selecionada. "Usar a geral nesta cena" desfaz a escolha própria.
- No OBS, cada cena do GM fica numa camada própria, e as camadas de "Todas as cenas" (alertas, chat fixo) ficam por cima e não piscam na troca. A câmera e as capturas do OBS trocam no meio da transição, quando a tela está coberta. Trocar de cena no meio de uma transição termina a anterior na hora.

## 55. Comandos de voz
Botão **Comandos de voz** (ícone de microfone) no menu da esquerda; o ícone fica verde enquanto o GM está ouvindo.
- **Offline:** o reconhecimento roda no seu computador com o Vosk e o modelo pequeno de português (31 MB). O áudio não vai para a internet. **Baixar modelo de voz** busca o modelo no site oficial do Vosk e guarda em `voice/model.tar.gz`, na pasta de dados do GM (também dá para usar um .zip já baixado).
- **Como falar:** a palavra-chave e o comando juntos, com voz normal: "computador, clipe", "computador, marcador", "computador, cena jogando". O GM só ouve as frases da lista (o resto da conversa é ignorado), o que deixa o reconhecimento bem mais certeiro.
- **Comandos:** cada frase executa uma ação do Stream Deck (clipe, marcador, comercial, cenas, música, OBS, modos do chat...). Os padrões: clipe, marcador, anúncio, próxima cena, pula música, pausa música, silencia microfone. Com **Cenas por voz**, "cena" + o nome de cada cena do GM já funciona.
- **Ajustes:** palavra-chave, microfone, confiança mínima (mais alta = menos disparos sem querer), bipe de confirmação.
- **Teste livre:** mostra tudo o que o GM entende, sem executar nada, para escolher palavras que ele reconhece bem. Palavras fora do dicionário do modelo aparecem em vermelho (as frases com elas não funcionam).
- **Técnico:** o Vosk precisa de `eval`, que a janela principal proíbe. Por isso ele roda numa janela escondida e isolada (`src/voice/voice.html`, servida em `127.0.0.1:porta/voz`), que só lê a configuração de voz e executa comandos de voz. O servidor entrega o `vosk-browser` com dois ajustes no worker: sem cache no IndexedDB (que falhava) e com aviso de palavra fora do vocabulário.

## 56. Efeitos da câmera
Em **Som e imagem > Câmera**, na caixa **Efeitos** (cada mudança vai para o OBS na hora):
- **Espelhar** e **De cabeça para baixo:** viram a câmera em todas as cenas do OBS onde ela aparece (como o "Espelhar" do próprio OBS). Uma câmera que o GM coloca numa cena depois já entra virada. A prévia vira junto.
- **Formato:** retangular, cantos arredondados ou círculo. O círculo corta a câmera num quadrado e aplica uma máscara redonda; as máscaras são imagens que o GM cria na pasta de mídia.
- **Aproximar (enquadrar):** corta as bordas por igual (até 40%), como um zoom.
- **Fundo:**
  - **Remover o fundo (IA, sem tela verde)** e **Desfocar o fundo (IA):** usam o filtro de remoção de fundo da NVIDIA (vem no OBS em placas RTX, com os efeitos de vídeo da NVIDIA instalados) ou o plugin gratuito **Background Removal** (qualquer placa). Se o OBS não tiver nenhum dos dois, o GM explica e dá os links para instalar.
  - **Tela verde (chroma key):** para quem tem um pano ou tela verde.
  - **Intensidade:** quanto do fundo sai ou quanto desfoca.
- Os filtros ficam no OBS como "GM · Fundo", "GM · Enquadrar" e "GM · Formato", antes da cor e da nitidez. **Remover filtros do GM** apaga todos eles.

## 57. Alertas do GM
Botão **Alertas do GM** no menu. O GM mostra os próprios alertas, sem StreamElements/Streamlabs, usando os eventos que já chegam nele (Twitch, YouTube e Kick; TikTok desligado por padrão).
- **Tipos:** follow, sub, re-sub, sub de presente, bits, raid e Super Chat (YouTube). Cada um tem texto (`{user}`, `{months}`, `{amount}`), imagem/GIF ou vídeo, som, volume, duração, animação (aparecer, subir, descer, laterais, zoom, bounce) e valor mínimo (meses, subs, bits, pessoas).
- **Aparência (vale para todos):** posição (arraste na prévia ou use os botões), fonte, tamanho, cores do texto, do nome e da mensagem, negrito, sombra e fundo.
- **Voz:** re-sub, bits e Super Chat leem a mensagem em voz alta (os outros podem ler o texto do alerta). Usa as vozes que já vêm no Windows, pelo PowerShell do próprio Windows: nada para baixar. Velocidade, tom (grave/agudo), efeitos (robô, eco, rádio, caverna), volume, atraso, máximo de letras e palavras bloqueadas. Links viram a palavra "link". Mais vozes: Configurações do Windows > Hora e idioma > Fala > Adicionar vozes. No Linux usa o espeak-ng, se estiver instalado.
- **Onde aparece:** no overlay das Cenas (padrão) ou no link `/alertas`.
- **Fila:** um alerta por vez, com intervalo ajustável. Pausar segura a fila, Pular tira o da tela. No Stream Deck: `/alerta-pular`, `/alerta-pausar`, `/alerta-limpar`.
- Começa **desligado**, para não repetir os alertas de quem já usa StreamElements/Streamlabs. Eventos que chegam pelo Streamlabs/StreamElements e doações do LivePix não geram alerta do GM.
- Vozes de pessoas famosas ou de personagens conhecidos não são oferecidas (uso de voz sem autorização).

## 58. Imagens e sons prontos (Alertas do GM)
- Em cada tipo de alerta: **Imagens prontas** (coração, estrela, coroa, presente, diamante, foguete, chuva de moedas, confete, raio neon, fogos, troféu) e **Sons prontos** (sino, ding dong, fofo, level up, fanfarra, magia, moeda, pop, whoosh, laser, tambor e prato, sirene). Clicar num som toca uma prévia e já escolhe.
- **Pacotes prontos:** Festa, Clássico e Neon trocam imagem, som e animação de todos os tipos de uma vez (pede confirmação).
- As imagens são SVG animadas em loop com fundo transparente; os sons são MP3 curtos. Foram criados pelo próprio GM (sem direitos de terceiros) e ficam em `src/overlay/presets`. Ao escolher, o arquivo é copiado para a pasta de mídias (`gm-<nome>`), então entra no backup como qualquer outro.
- "Meu arquivo", "Meu vídeo" e "Meu som" continuam para usar os seus.

## 59. Caixas temáticas dos alertas
- Alertas do GM > botão **▾ Caixas do texto** (abaixo dos Sons prontos): uma galeria só com prévia animada de cada caixa, incluindo **Sem caixa** e **Fundo simples** (cor e opacidade). Com uma caixa temática escolhida aparece **Tamanho das decorações** (50% a 250%). A caixa envolve o texto do alerta e se mexe em loop, no OBS e na prévia. Vale para todos os tipos.
- **Jogos de tiro:** Tático com fuzil M4, fuzil AK ou pistola com silenciador, desenhados do zero com detalhe a partir dos modelos reais (0.51) (a arma entra pela esquerda, dá recuo com clarão, solta cápsula; mira girando no canto; cantoneiras e varredura).
- **Terror:** correntes balançando, névoa passando, luz vermelha piscando e arranhões. **Pixel 8-bit:** borda de videogame antigo com coração, moeda e estrela pulando. **Fantasia:** moldura dourada, runas girando e gema pulsando. **Neon:** borda colorida correndo e glitch no texto. **Corrida:** faixas quadriculadas andando, linhas de velocidade e bandeira. **Futebol:** gramado listrado e bola quicando.
- Desenhos originais do GM (`src/overlay/frames.js`, estilos em `alertbox.css`), sem logos nem personagens de jogos. Com caixa, a opção "Fundo" fica desligada. O tamanho da caixa e das decorações acompanha o tamanho da letra.
- **Correção:** na galeria de imagens/sons prontos, só a primeira escolha valia (a tela trocava o objeto de configuração depois de salvar). Agora todas as mudanças valem.

## 60. Chat do painel: plataforma e leitura
- Toda mensagem mostra um ícone colorido da origem: **T** roxo (Twitch), **Y** vermelho (YouTube), **K** verde (Kick), **♪** rosa (TikTok). Passe o mouse para ver o nome da plataforma.
- O nome é separado da mensagem por **dois-pontos**.
- A cor do nome continua a da pessoa, mas se for escura demais para o fundo do painel (ou clara demais no tema claro), o GM clareia/escurece até ficar legível (contraste mínimo 3,2:1). Ao trocar de tema, o ajuste é recalculado.
- O filtro por plataforma do chat continua igual. O chat na tela (camada Chat das cenas) já tinha o ícone, na opção "Mostrar a plataforma".

## 61. Mover, redimensionar e cortar como no OBS
Vale para o **editor de Cenas**, os **Alertas por link** e a **prévia dos Alertas do GM** (lá sem corte). Código em `src/renderer/transform.js` (`GMXform`).
- **Arrastar o meio:** move. Encaixa nas bordas da tela, no centro e nas bordas/centro das outras camadas, com linha guia rosa. **Ctrl** segurado: sem encaixe. Um balão mostra X/Y em pixels de 1920x1080.
- **Cantos:** mudam o tamanho mantendo a proporção da caixa. **Shift:** livre. **Bordas:** esticam só um lado. O balão mostra largura x altura em pixels.
- **Alt + puxar borda ou canto:** corta. O conteúdo fica parado e a caixa recorta (contorno verde). Dá para "descortar" puxando de volta com Alt, ou usar **Tirar corte** nas propriedades da camada. O corte vale no overlay do OBS, no link /alertas e na câmera/capturas do OBS (vira o corte da fonte no OBS, em pixels).
- **Teclado** (clique no quadro antes): setas movem 1 px, Shift + setas 10 px. **Ctrl+R** redefine (imagem/vídeo no tamanho original, o resto na tela toda; tira o corte), **Ctrl+F** cabe na tela mantendo a proporção, **Ctrl+S** estica na tela toda, **Ctrl+D** centraliza. Nos Alertas por link, Ctrl + setas continuam mudando o tamanho.
- As camadas agora podem sair um pouco da tela (até 50% para fora), como no OBS.
- **Seleção (0.53.1):** o clique escolhe a camada de cima no ponto, na ordem real do OBS (câmera/captura que fica atrás do GM aparece no fundo; "na frente" fica por cima). Clicar de novo sem arrastar pega a de baixo. A selecionada tem uma moldura com alças por cima de tudo e pode ser arrastada mesmo coberta.

## 62. Menu lateral: grupos
- **Twitch:** Painel Twitch, Resumo das lives e Recompensas.
- **Adicionais:** Comandos de voz, Stream Deck e Bot do GM.
- **Badges da Twitch:** Estúdio de telas e Sobre do canal.
- **Personalização:** Personalizar, Editar layout e Painéis (uma bolinha no botão avisa quando há painéis fechados).
- **Alertas:** Alertas do GM e Alertas por link.
- Fora de grupos: Criar clipe, Clipes, Live no YouTube, Primeiros passos e Configurações. Abrir um grupo fecha o outro.
- Menu recolhido (só ícones): clicar abre um menu flutuante ao lado; escolher um item, clicar fora ou apertar Esc fecha.
- Menu aberto: o grupo abre embaixo do botão (com a setinha) e o GM lembra se ficou aberto.
- Para criar outros grupos: no `index.html`, um `div.nav-group` com um `button.nav.nav-head` e um `div.nav-sub` com os botões dentro. O `nav.js` cuida do resto.

## 63. Playlist do Spotify no song request
Em **Playlists do song request**, abra **🎵 Importar playlist do Spotify**:
1. Escolha **como tocar**:
   - **Pelo YouTube** (padrão, não precisa de Premium): cada música entra como "Artista - Música" e o GM procura o vídeo no YouTube na hora de tocar (e já prepara a próxima). Aparece como "Spotify → toca pelo YouTube".
   - **No app do Spotify**: toca pela sua conta (precisa de **Premium** e do Spotify aberto em algum aparelho).
2. Clique em **Mostrar minhas playlists** e em **Importar**, ou cole o link da playlist (`open.spotify.com/playlist/...`). Colar o link no campo normal de adicionar também funciona (importa pelo YouTube).
- **Regra do Spotify (desde 2026, apps em modo de desenvolvimento):** só dá para ler as músicas de playlists que **você criou ou em que colabora**. Playlists de outras pessoas e as do próprio Spotify (Top Brasil, Daily Mix...) aparecem na lista mas não importam: salve as músicas numa playlist sua e importe essa.
- **Reconectar uma vez:** o GM agora pede a permissão de ler playlists. Se o Spotify já estava conectado, clique para conectar de novo em Configurações.
- Arquivos locais e podcasts da playlist são ignorados. Até 500 músicas por playlist; repetidas não entram de novo.

## 64. Alertas por link: igual ao editor de cenas, com prévia ao vivo
- O quadro dos Alertas por link agora funciona igual ao editor de Cenas: o clique pega o alerta **de cima**, **clicar de novo** pega o de baixo, e o selecionado tem uma **moldura com alças por cima de tudo** (dá para mexer mesmo se outro alerta em tela cheia estiver na frente). Arrastar, cantos com proporção, Shift, Alt para cortar, Ctrl sem encaixe, setas e Ctrl+R/F/S/D continuam (seção 61).
- **Prévia ao vivo** (opção acima do quadro, ligada por padrão): a própria página `/alertas` do OBS aparece atrás das caixas, em escala, e acompanha na hora enquanto você arrasta, corta, muda o tamanho, o zoom ou o deslocamento. As caixas viram só um contorno para dar para ver o conteúdo.
- Alertas costumam ficar invisíveis até disparar: use o botão de teste do próprio site para ver. Se um alerta disparar, o som também toca no GM; desligue a prévia para silenciar. Os Alertas do GM (quando a saída é /alertas) não aparecem nessa prévia, para não repetir a voz.

## 65. Visual novo (Neon Arcade)
- **Tema Neon Arcade:** fundo azul-noite, destaque ciano, segundo destaque rosa (nomes e capa da música), texto Inter e títulos Space Grotesk. As duas fontes vêm dentro do programa (`src/renderer/fonts`, licença SIL OFL). É o tema padrão de instalações novas; quem já usava o GM recebe o Neon uma vez na atualização, e o tema anterior fica guardado: Personalização > Personalizar > **Voltar ao meu tema anterior**. Todos os temas prontos ganharam a cor **Destaque 2**.
- **Topo:** status com bolinha (verde = conectado, amarela = com problema, cinza = desligado). À direita, o selo **AO VIVO hh:mm:ss** (tempo desde o início da live na Twitch) e o **olho com o número de espectadores** (soma das plataformas; clique para esconder, também no overlay).
- **Painéis:** todos com o mesmo cabeçalho (ícone + título). Avisos (toasts) embaixo à direita.
- **Chat:** linhas mais espaçadas, ícone da plataforma maior, campo e botão Enviar maiores.
- **Song request:** cartão "Tocando agora" com capa, título, quem pediu e de onde toca; barra de progresso com o tempo; botões grandes de anterior, pausar/continuar e pular; **+ Playlist** guarda a música atual; o botão de corrente copia o link do overlay da música; fila numerada com quem pediu.

## 66. Card da música (novo)
Vale para a camada **Card de música** das Cenas e para o **link do overlay da música** (`/musica`). Código em `src/overlay/songcard.js` e `songcard.css` (o editor de cenas usa o mesmo, parado, como prévia).
- **Layout:** capa pequena à esquerda; ao lado, o nome da música, embaixo o tempo (atual, barra e total) e embaixo quem pediu ("Da playlist" quando veio da playlist). A próxima música é opcional (desligada no card novo).
- **Capa:** miniatura do YouTube (pelo id do vídeo) ou capa do álbum do Spotify. Se não tiver, aparece um ícone de música na cor de destaque.
- **Tamanho:** tudo acompanha a altura da camada (as letras, a capa, os cantos). Formato bom: comprido e baixo (ex.: 28% x 13% da tela, ou 520 x 150 no link separado). Nome maior que a caixa passa devagar, como letreiro.
- **Some sozinho** quando não tem música tocando (some deslizando e volta quando começa outra). Para deixar sempre aparecendo: desmarque "Sumir quando não tem música tocando" na camada, ou use `?idle=1` no link.
- **Opções da camada:** fonte, cores (texto, fundo, destaque) e mostrar capa, tempo, quem pediu e próxima. No link: `color`, `bg`, `accent`, `font`, `by=0`, `bar=0`, `next=1`, `cover=0`, `idle=1`.

## 67. Últimos eventos (novo)

Mostra no OBS o último seguidor, sub, presente, bits, raid e doação, nos mesmos 7 temas do Estúdio de telas.

- **Onde:** Estúdio de telas > formato **Overlay ao vivo**, ou Editor de cenas > **+ Últimos eventos**. Também tem um link próprio (`/ultimos`) para uma fonte Navegador separada.
- **Jeito:** só um tipo (cada tipo vira uma camada própria pelo menu Adicionar), lado a lado, um embaixo do outro, ou um de cada vez trocando. Em lado a lado e em lista a caixa acompanha quantos tipos estão marcados.
- **Temas das cenas:** além dos 7 do Estúdio, tem Cena: Dragão, Gato, Cachorro, Ceifador e Lobo, com a foto da cena (`src/overlay/cenas/`) no fundo, efeito próprio e entrada própria das letras.
- **Imagem:** cada tipo tem a sua imagem animada (as mesmas imagens prontas dos alertas) ou um ícone simples.
- **Animação:** o nome entra letra por letra, cada tema com o seu jeito, e o tamanho se ajusta sozinho para caber na caixa.
- **Guardado:** o último de cada tipo fica salvo (`ultimos-eventos.json`); os testes não ficam.

## 68. Cenários realistas (novo)

No Estúdio de telas, formato **Vídeo em loop**, os cenários Dragão, Gato, Cachorro e Ceifador são vídeos realistas (gerados com IA no ElevenLabs, ficam em `src/renderer/cenarios/`). Cada vídeo começa e termina no mesmo quadro e a emenda tem uma transição curta, então repete sem corte. Ao gravar, a duração segue a do loop do vídeo. O Lobo é uma foto com neve feita em código. Se um arquivo faltar, aparece a foto e, sem ela, o desenho antigo.

## 69. Ações na tela (novo)

Bot do GM > **Ações na tela**. Cada ação tem um comando no chat (ex.: `!qrcode`) e/ou uma recompensa de pontos do canal, e faz uma coisa por um tempo: mostrar uma camada das Cenas (escondida no editor), trocar para uma cena e voltar, ou mostrar imagem/som/texto como alerta. Tem permissão (todos, inscritos, VIPs, mods, só o streamer), espera geral e por pessoa (mods e o streamer não esperam) e resposta no chat (`{user}`, `{tempo}`). Fica em `triggers` na configuração (`src/triggers.js`, tela em `src/renderer/triggers-ui.js`). Resgate com erro devolve os pontos; recompensa criada fora do GM vai para a fila de resgates.

## 70. Controle pelo celular (novo)

Adicionais > **Controle pelo celular**. Liga um servidor só para o celular (`src/remote.js`, porta 7790 por padrão, em todas as interfaces da rede) separado do servidor do OBS. A página (`src/remote/controle.html`, com manifest e service worker para instalar como app) abre pelo QR code, que leva a senha (`#k=...`, guardada no celular). Toda chamada da API pede a senha; 10 erros bloqueiam o aparelho por 10 minutos. Só ações da lista `REMOTE_ACTIONS` do `main.js` (mais `acao` para as Ações na tela e `musica-remover`). "Trocar a senha" desconecta os celulares. No Windows, na primeira vez, é preciso permitir o GM no firewall (redes privadas).

## 71. Atualização pelo próprio GM (novo)

`src/updater.js` lê o arquivo de versão público (`gm-versao.json`) pelo link do Drive (`DEFAULT_URL` no código, ou o link colado em Novidades > Procurar atualização > Link do arquivo de versão). Procura 20 s depois de abrir e a cada 6 horas (dá para desligar). Se a versão for maior que a instalada, mostra o botão verde no topo. No Windows baixa o instalador pelo link do Drive (`drive.usercontent.google.com/download?...&confirm=t`, sem a página de aviso), confere se começa com `MZ` e se o SHA-256 bate com o do arquivo de versão, e roda `GMStream-Setup.exe /S --updated --force-run` (instala em silêncio e abre o GM de novo). No Linux abre o link do AppImage/.deb no navegador.

Para publicar uma versão: depois do build, `node tools/versao-json.js` gera `dist/gm-versao.json` (versão, notas da Novidades, SHA-256 e tamanho do instalador, links de `build/atualizacao-links.json`). Ele também copia o instalador como `dist/GMStream-Setup.exe` (nome fixo). No Drive, arraste `GMStream-Setup.exe` e `gm-versao.json` para a pasta e escolha "Substituir o arquivo existente": assim os links não mudam. Os dois precisam estar em "Qualquer pessoa com o link".

## 72. GM sem Twitch: Kick e YouTube (novo)

Os Primeiros passos começam perguntando onde a pessoa faz live (`livePlatforms`); as plataformas marcadas viram essenciais no topo (`ess_<plataforma>`) e o guia mostra só as etapas delas (`when` em `setup.js`).

Todo chat (Twitch, Kick, YouTube, TikTok) passa por `onAnyChat` no `main.js`: Ações na tela, comandos do GM (`handleCommand`) e Bot do GM. A resposta volta para a mesma plataforma: `bot.say(texto, plataforma)`. Sem plataforma (doações, clipes, mensagens automáticas), vai para a Twitch; sem Twitch, para o Kick e o YouTube.

- **Kick:** login oficial (`kick.js`: `login`/`finishLogin`, OAuth 2.1 com PKCE em `id.kick.com`, escopos `user:read chat:write`). O app é criado pela pessoa em kick.com/settings/developer, com o endereço de retorno `http://localhost:<porta do overlay>/kick-callback` (rota do servidor do overlay). Envia em `api.kick.com/public/v1/chat`. Segredos (`kickClientSecret`, `kickAccess`, `kickRefresh`) ficam no cofre.
- **YouTube:** responde com a conta Google da Live no YouTube (`ytlive`), pelo `liveChat/messages` do chat lido em `youtube.js`.
- **Ao vivo sem Twitch:** `kick.info` e `ytchat.info` (atualizados com os espectadores, de minuto em minuto) alimentam o "Ao vivo", o bot e o aviso do Discord.
- Follows do Kick ainda não chegam (a API oficial só manda por webhook público). Clipes e pontos do canal continuam só da Twitch.
