// Botão "Novidades" no topo: mostra o que chegou em cada atualização. Para uma versão nova, é só acrescentar uma entrada no começo da lista.
(() => {
  const CHANGELOG = [
    { v: '0.71.1', title: 'Link diminui sem cortar', items: [
      'Camadas Link (QR code, alertas, widgets) agora podem diminuir e aumentar o conteúdo junto com a caixa, sem cortar, igual à fonte Navegador do OBS.',
      'Nas propriedades do link, marque "Diminuir e aumentar o conteúdo junto com a caixa". Deixe a caixa do tamanho em que o conteúdo aparece inteiro, clique em "Usar o tamanho atual da caixa" e depois diminua à vontade. Links novos já vêm com a opção ligada.'
    ] },
    { v: '0.71.0', title: 'Prévia ao vivo dos links nas cenas', items: [
      'No Editor de cenas, as camadas Link (QR code, alertas, metas, widgets de sites) agora aparecem de verdade no quadro, como em Alertas por link. Elas acompanham enquanto você arrasta, muda o tamanho ou corta.',
      'Para desligar (por exemplo, se um alerta tocar som enquanto você edita), desmarque "Prévia ao vivo dos links" embaixo do quadro.'
    ] },
    { v: '0.70.0', title: 'GM para quem faz live no Kick ou no YouTube', items: [
      'Primeiros passos: a primeira pergunta agora é "Onde você faz live?" (Twitch, Kick, YouTube, TikTok; pode marcar mais de uma). O guia mostra só os passos dessas plataformas, e elas viram "essenciais" no topo.',
      'Comandos pelo chat do Kick, do YouTube e do TikTok: !sr, !musica, !fila, !remover, os comandos do Bot do GM e as Ações na tela (ex.: !qrcode) funcionam lá também.',
      'A resposta volta para o mesmo chat de onde veio o comando. Kick: conecte a conta em Configurações > Kick > "Bot respondendo no chat do Kick". YouTube: entre com a conta Google em Live no YouTube. O TikTok não deixa programas escreverem no chat, então lá os comandos funcionam sem resposta.',
      'Sem Twitch, o "Ao vivo" do topo, o tempo de live, as mensagens automáticas do bot e o aviso no Discord usam a live do Kick ou do YouTube.'
    ] },
    { v: '0.69.0', title: 'Topo só com o que está conectado', items: [
      'No topo, ao lado do nome GM Stream, só aparecem os serviços conectados (Streamlabs, StreamElements, Spotify, YouTube, Kick, TikTok). O que não está conectado some.',
      'Em Configurações, cada serviço tem a caixinha "Essencial: mostrar sempre no topo". Marcado, ele aparece sempre: verde quando conectado, amarelo enquanto reconecta e vermelho quando cai (clique nele vermelho para abrir as Configurações). A Twitch já vem marcada.',
      'Ao abrir o GM, depois de uns 20 segundos, aparece um aviso com o que não conectou: os essenciais e os que você configurou. O TikTok só entra no aviso se for essencial, porque ele só conecta quando você está ao vivo lá.'
    ] },
    { v: '0.68.3', title: 'Transições como eram na 0.67.0', items: [
      'As mudanças de transição e câmera feitas nas versões de teste 0.67.1 a 0.68.2 foram desfeitas. Transições, câmera e captura do OBS voltaram a funcionar exatamente como na 0.67.0.',
      'Novidades: a etiqueta "sua versão" agora fica na versão certa (antes ficava na 0.67 mesmo depois de atualizar).'
    ] },
    { v: '0.67', title: 'Atualização pelo próprio GM', items: [
      'O GM procura versão nova sozinho (ao abrir e a cada 6 horas). Quando tiver, aparece o botão verde "Atualizar para ..." no topo, ao lado de Novidades.',
      'Clique, veja o que mudou e use "Baixar e instalar". O GM baixa, confere se o arquivo é o original, fecha, instala e abre de novo sozinho. Configurações, logins, cenas e playlists continuam.',
      'Também dá para procurar na hora: Novidades > Procurar atualização. No Linux o botão abre o download no navegador.'
    ] },
    { v: '0.66.1', title: 'OBS reconecta sozinho e logins não somem mais', items: [
      'Se o OBS fechar, travar ou o PC voltar da suspensão, o GM percebe e reconecta sozinho em poucos segundos (antes podia ficar desconectado e a câmera parava de mudar de lugar entre as cenas).',
      'Desde a 0.64, ao abrir o GM com uma Ação na tela do tipo "Mostrar uma camada", os logins (Twitch, Spotify, bot...) e a senha do OBS podiam ser apagados. Sem a senha do OBS, a câmera parava de mudar de lugar entre as cenas.',
      'Isso foi corrigido. Depois de atualizar, conecte de novo o que estiver desconectado (Twitch, Spotify, bot e a senha do OBS no painel Controle do OBS). Depois disso eles não somem mais.'
    ] },
    { v: '0.66', title: 'Playlists pelo celular e por link', items: [
      'No controle pelo celular (aba Música): lista das suas playlists com o botão "Tocar" para trocar de playlist.',
      'Também no celular: cole um link do YouTube ou do Spotify (música ou playlist inteira) ou escreva o nome, e escolha se entra na fila, numa playlist sua ou numa playlist nova.',
      'No GM, em Gerenciar playlists: cole o link de uma playlist do YouTube ou do Spotify e clique em "Importar". Ela vira uma playlist nova já com o nome dela.'
    ] },
    { v: '0.65.2', title: 'Câmera voltando para o lugar certo', items: [
      'Se a câmera aparecer mais de uma vez na mesma cena do OBS, o GM agora move todas as cópias e esconde as extras. Antes uma cópia podia ficar grande na tela.',
      'O GM confere se o OBS aceitou mudar a posição e o tamanho da câmera e, se não aceitou, tenta de novo e avisa (por exemplo, quando ela está travada com cadeado ou dentro de um grupo no OBS).',
      'Nas opções da camada Câmera (Editor de cenas) aparece onde a câmera foi colocada da última vez e um botão "Recolocar câmera no OBS agora".'
    ] },
    { v: '0.65.1', title: 'Câmera certa ao trocar de cena no OBS', items: [
      'Quando você troca de cena pelo OBS, o GM agora troca junto para a cena dele com o mesmo nome. Assim a câmera vai para o lugar certo (ex.: grande na conversa, pequena no canto no jogo).',
      'Se os nomes forem diferentes, escolha no Editor de cenas, em "Cena do OBS ligada". Também dá para não ligar nenhuma.'
    ] },
    { v: '0.65', title: 'Controle pelo celular', items: [
      'Adicionais > Controle pelo celular: ligue e leia o QR code com o celular (no mesmo Wi-Fi). Dá para adicionar na tela inicial e usar como um app.',
      'Pelo celular: trocar de cena, mostrar e esconder camadas, disparar as Ações na tela, controlar a música (pausar, pular, volume, fila e playlist), ver e mandar mensagens no chat, modos do chat, pular e pausar alertas, e controlar o OBS (live, gravação, microfone, replay e cenas), além de marcador, clipe e comercial.',
      'Protegido por senha dentro do QR code. Se precisar, clique em "Trocar a senha" para desconectar os celulares.'
    ] },
    { v: '0.64', title: 'Ações na tela pelo chat e pelos pontos do canal', items: [
      'Bot do GM > Ações na tela: o público faz algo aparecer no OBS por um tempo digitando um comando (ex.: !qrcode) ou resgatando com pontos do canal da Twitch. Depois do tempo, tudo volta sozinho.',
      'Cada ação pode mostrar uma camada das Cenas (ex.: a imagem do QR code), trocar para outra cena por alguns segundos ou mostrar uma imagem com som e texto.',
      'Dá para escolher quem pode usar, o tempo de espera geral e por pessoa, e uma resposta no chat. Tem o botão "+ Exemplo: QR code" e o "Testar".',
      'Funciona mesmo com o bot desligado. Se a ação der erro num resgate, os pontos são devolvidos.'
    ] },
    { v: '0.63', title: 'Últimos eventos com as cenas realistas', items: [
      'Os últimos eventos (seguidor, sub, bits...) ganharam 5 temas novos que combinam com as cenas do Estúdio: Cena: Dragão, Gato, Cachorro, Ceifador e Lobo.',
      'Cada um tem a foto da cena no fundo do card com um zoom lento, um efeito próprio (brasas, estrelas, luz do sol, neblina, neve) e um jeito próprio do nome entrar.',
      'No Estúdio > Overlay ao vivo, se você escolheu um cenário realista no Vídeo em loop, o overlay já começa no tema da mesma cena. Também dá para escolher nas opções da camada, no Editor de cenas.'
    ] },
    { v: '0.62', title: 'Cenários realistas no Estúdio', items: [
      'Estúdio de telas > Vídeo em loop: Dragão, Gato, Cachorro e Ceifador agora são cenas realistas que se mexem de verdade. O dragão vira para a tela e solta fogo, o gato anda no telhado e olha para você, o cachorro se vira abanando o rabo e o ceifador vem para frente e crava a foice no chão.',
      'Cenário novo: Lobo uivando para a lua, com neve caindo.',
      'O vídeo gravado tem o tamanho exato do loop, então repete sem corte no OBS. Tudo já vem no instalador.'
    ] },
    { v: '0.61', title: 'Últimos eventos por tipo, nas Cenas', items: [
      'Editor de cenas > Adicionar > "Últimos eventos": agora cada tipo é uma camada própria (Último seguidor, Último sub, Último presente, Últimos bits, Última raid, Última doação) para pôr onde quiser na tela.',
      'Cada tipo tem a sua imagem animada (coração, estrela, presente, diamante, foguete, moedas). Dá para trocar por ícone simples nas opções da camada.',
      'Novo jeito "Lado a lado": todos um ao lado do outro. Marque só os que quer mostrar e a caixa cresce ou diminui sozinha.'
    ] },
    { v: '0.60', title: 'Últimos eventos e visual novo das imagens', items: [
      'Overlay novo: último seguidor, sub, presente, bits, raid e doação, nos 7 temas do Estúdio de telas. O nome entra letra por letra do jeito de cada tema (neon acende piscando, retrô digita, sakura cai como pétala...) e o tamanho se ajusta sozinho para caber na caixa.',
      'Onde: Estúdio de telas > Overlay ao vivo, ou Editor de cenas > + Últimos eventos. Dá para mostrar um de cada vez trocando, todos em lista ou só um. Tem link próprio para o OBS também.',
      'Os nomes ficam guardados mesmo fechando o GM. Os testes não ficam.',
      'Imagens prontas dos alertas redesenhadas: coração, estrela, coroa, presente, diamante, foguete, moedas, confete, raio, fogos e troféu agora têm volume, brilho e um reflexo passando.',
      'Cenários animados do Estúdio com mais detalhe: escamas com relevo e sobrancelha no Dragão, lua com crateras e cidade em camadas no Gato, cachorro redesenhado com morros, capim, pássaros e raios de sol, manto com dobras e neblina no Ceifador.'
    ] },
    { v: '0.59.1', title: 'Card da música some na pausa', items: [
      'Quando você pausa a música, o card some do OBS e volta sozinho quando você retoma.'
    ] },
    { v: '0.59', title: 'Card da música novo', items: [
      'O card da música no OBS (camada das Cenas e o link do overlay da música) agora mostra a capa pequena, o nome ao lado, o tempo embaixo do nome e quem pediu embaixo do tempo.',
      'O tamanho das letras e da capa acompanha a camada: é só redimensionar no editor de cenas. Nome comprido passa devagar, como letreiro.',
      'Some com um efeito suave quando não tem música tocando e volta quando começa outra.',
      'Capa: a miniatura do vídeo do YouTube ou a capa do álbum no Spotify. Sem capa, aparece um ícone de música.'
    ] },
    { v: '0.58', title: 'Visual novo: tema Neon Arcade', items: [
      'Tema novo Neon Arcade (azul-noite, ciano e rosa, letras Inter e Space Grotesk, que já vêm no programa). Ele entra sozinho nesta atualização; para voltar ao seu tema de antes: Personalização > Personalizar > "Voltar ao meu tema anterior".',
      'Topo: selo AO VIVO com o tempo de live correndo, e o olho com quantas pessoas estão assistindo (clique para esconder). Os status (Twitch, Spotify...) ganharam bolinha verde quando conectados.',
      'Chat: mensagens mais espaçadas, ícone da plataforma maior e botão Enviar em destaque.',
      'Song request: "Tocando agora" com capa, quem pediu, barra de progresso com o tempo, botões grandes de anterior, pausar e pular, e a fila mais limpa.',
      'Todos os painéis com o mesmo cabeçalho: ícone e título maior. Os avisos agora aparecem embaixo, à direita, sem cobrir o topo.'
    ] },
    { v: '0.57', title: 'Alertas por link com prévia ao vivo', items: [
      'O quadro dos Alertas por link agora funciona igual ao editor de Cenas: o clique pega o alerta de cima, clicar de novo pega o de baixo, e o selecionado tem uma moldura com alças por cima de tudo.',
      'Prévia ao vivo: os alertas de verdade aparecem atrás das caixas e acompanham na hora enquanto você arrasta, corta ou muda o tamanho. Dá para desligar na opção acima do quadro.'
    ] },
    { v: '0.56', title: 'Playlist do Spotify no song request', items: [
      'Playlists do song request: novo "Importar playlist do Spotify". Mostra as suas playlists do Spotify e importa com um clique (ou cole o link da playlist).',
      'Escolha como tocar: pelo YouTube (não precisa de Premium; cada música é procurada pelo nome na hora de tocar) ou no app do Spotify (Premium e Spotify aberto).',
      'Regra do Spotify: só dá para importar playlists que você criou ou em que colabora. Se o Spotify já estava conectado, reconecte uma vez em Configurações para liberar a leitura das playlists.'
    ] },
    { v: '0.55', title: 'Menu mais organizado', items: [
      'Novos grupos no menu lateral: Adicionais (Comandos de voz, Stream Deck e Bot do GM), Alertas (Alertas do GM e Alertas por link), Personalização (Personalizar, Editar layout e Painéis) e Badges da Twitch (Estúdio de telas e Sobre do canal).',
      'Quando há painéis fechados, uma bolinha aparece no botão Personalização.'
    ] },
    { v: '0.54', title: 'Menu: grupo Twitch', items: [
      'Novo botão "Twitch" no menu lateral, que junta o Painel Twitch, o Resumo das lives e as Recompensas.',
      'Com o menu recolhido, ele abre um menu flutuante ao lado. Com o menu aberto, abre embaixo do botão e lembra se ficou aberto.'
    ] },
    { v: '0.53.1', title: 'Cenas: clicar na camada certa', items: [
      'Corrigido: com uma tela ou captura ocupando o quadro inteiro, não dava para pegar o card de música (ou outra camada) que estava na frente.',
      'O clique agora pega a camada de cima naquele ponto, na mesma ordem do OBS. Clicar de novo no mesmo lugar, sem arrastar, pega a camada de baixo.',
      'A camada selecionada ganha uma moldura por cima de tudo: dá para arrastar e redimensionar mesmo se estiver atrás de outra.'
    ] },
    { v: '0.53', title: 'Mover, redimensionar e cortar como no OBS', items: [
      'Editor de Cenas, Alertas por link e prévia dos Alertas do GM agora funcionam como o OBS.',
      'Arrastar move e encaixa nas bordas, no centro e nas outras camadas, com linha guia (segure Ctrl para não encaixar). Mostra a posição e o tamanho em pixels enquanto mexe.',
      'Cantos mudam o tamanho mantendo a proporção; com Shift fica livre. As bordas esticam um lado só.',
      'Alt + puxar uma borda ou canto corta a camada (o contorno fica verde). Nas propriedades aparece "Tirar corte". Funciona também na câmera e nas capturas do OBS.',
      'Teclas: setas movem 1 px (Shift: 10 px). Ctrl+R redefine (tamanho original da imagem/vídeo), Ctrl+F cabe na tela, Ctrl+S estica, Ctrl+D centraliza.'
    ] },
    { v: '0.52', title: 'Chat do painel mais fácil de ler', items: [
      'Toda mensagem do chat do painel mostra o ícone da plataforma de onde veio: T (Twitch), Y (YouTube), K (Kick) e ♪ (TikTok), nas mesmas cores do chat na tela. Antes, a Twitch ficava sem ícone.',
      'Dois-pontos entre o nome e a mensagem, para não confundir os dois.',
      'Nomes com cor muito escura (ou muito clara, no tema claro) são ajustados automaticamente para dar para ler no fundo do painel.'
    ] },
    { v: '0.51.1', title: 'Armas com visual mais realista', items: [
      'Caixas táticas dos alertas: M4, AK-47 e pistola com supressor redesenhadas no estilo ilustrado realista, com contorno escuro, aço com brilho, madeira com veios, punho texturizado, rebites e detalhes de mira e cano.'
    ] },
    { v: '0.51', title: 'Caixas do texto numa galeria só e armas novas', items: [
      'Alertas do GM: botão "Caixas do texto", logo abaixo dos Sons prontos, junta tudo numa galeria grande com prévia animada: Sem caixa, Fundo simples (cor e transparência) e as caixas temáticas.',
      'Armas redesenhadas com muito mais detalhe, a partir dos modelos reais: M4 (alça de transporte, trilhos, quebra-chamas), AK-47 (madeira, carregador curvo, freio de boca) e pistola com supressor. Maiores e levemente inclinadas.',
      'Novo ajuste "Tamanho das decorações" (50% a 250%) para deixar armas, correntes e enfeites maiores ou menores.'
    ] },
    { v: '0.50', title: 'Caixas temáticas nos alertas', items: [
      'Alertas do GM > Aparência > "Caixa do texto": 9 caixas animadas para o texto do alerta.',
      'Jogos de tiro: fuzil M4, fuzil AK e pistola com silenciador, com recuo, clarão do tiro, cápsula voando e mira girando.',
      'Terror (correntes balançando, névoa e luz piscando), Pixel 8-bit, Fantasia com runas douradas, Neon futurista, Corrida com bandeira quadriculada e Futebol.',
      'Corrigido: na galeria de imagens e sons prontos, dá para trocar de escolha várias vezes sem fechar e abrir de novo.'
    ] },
    { v: '0.49', title: 'Imagens e sons prontos para os alertas', items: [
      'Alertas do GM: 11 imagens animadas em loop (coração, estrela, coroa, presente, diamante, foguete, moedas, confete, raio, fogos, troféu) e 12 sons (sino, ding dong, fanfarra, level up, moeda, tambor, sirene e mais).',
      'Em cada tipo de alerta, clique em "Imagens prontas" ou "Sons prontos" e escolha. Nos sons, o clique já toca para você ouvir.',
      'Pacotes prontos (Festa, Clássico, Neon) colocam imagem, som e animação em todos os tipos de uma vez.',
      'Tudo feito pelo GM: sem direitos autorais de terceiros, com fundo transparente, e já vem no instalador.'
    ] },
    { v: '0.48', title: 'Alertas do GM', items: [
      'Novo botão "Alertas do GM" no menu: alertas próprios de follow, sub, re-sub, sub de presente, bits, raid e Super Chat, sem precisar do StreamElements ou do Streamlabs.',
      'Cada tipo tem texto, imagem/GIF ou vídeo, som, duração, animação e valor mínimo. Prévia ao vivo: arraste o alerta para mudar a posição.',
      'Re-sub, bits e Super Chat leem a mensagem em voz alta com as vozes do Windows (nada para baixar), com velocidade, tom e efeitos: robô, eco, rádio e caverna.',
      'Fila com Pausar e Pular (também no Stream Deck). Links e palavras bloqueadas não são lidos. Começa desligado; as doações por Pix continuam com o LivePix.'
    ] },
    { v: '0.47', title: 'Efeitos da câmera', items: [
      'Em Som e imagem > Câmera: espelhar, virar de cabeça para baixo, cantos arredondados ou câmera em círculo, e aproximar (enquadrar).',
      'Remover ou desfocar o fundo sem tela verde (com o filtro da NVIDIA ou o plugin Background Removal no OBS), ou usar tela verde.',
      'Se o OBS não tiver o filtro de remover fundo, o GM mostra o que instalar.'
    ] },
    { v: '0.46', title: 'Comandos de voz', items: [
      'Novo botão "Comandos de voz" (microfone) no menu: fale a palavra-chave e o comando, como "computador, clipe" ou "computador, cena jogando".',
      'Funciona sem internet: o reconhecimento roda no seu PC. Baixe o modelo de voz em português (31 MB) uma vez.',
      'Cada frase executa qualquer ação do Stream Deck: clipe, marcador, anúncio, cenas, música, OBS e mais. "Cena" + o nome da cena já funciona sozinho.',
      'Teste livre para ver o que o GM entende, confiança ajustável e aviso quando uma palavra não está no dicionário.'
    ] },
    { v: '0.45', title: 'Transições entre cenas', items: [
      'Novas transições na troca de cena: Esmaecer, Deslizar, Empurrar, Zoom, Desfocar, Círculo, Cortina colorida, Faixas, Glitch, Flash e Vídeo (stinger).',
      'Escolha a duração, a direção e as cores, veja a prévia ao vivo e use uma transição geral ou uma diferente para cada cena (Editor de cenas > ✨ Transições...).',
      'Alertas e camadas de "Todas as cenas" não piscam na troca, e a câmera e as capturas do OBS trocam no meio da transição.'
    ] },
    { v: '0.44.1', title: 'mpv de volta no instalador', items: [
      'O instalador voltou a trazer o mpv: o song request não some mais a cada atualização.',
      'Novo botão "Baixar yt-dlp" (Configurações > Backup e ferramentas): baixa o yt-dlp do site oficial para a pasta de programas do GM, que continua no lugar nas próximas atualizações.'
    ] },
    { v: '0.44', title: 'Som e imagem', items: [
      'Novo botão "Som e imagem" no painel do OBS.',
      'Voz: "Calibrar" escuta você por 10 segundos e acerta sozinho o volume e o noise gate. Também tem remoção de ruído, compressor e limitador, e um medidor ao vivo com a faixa ideal.',
      'Câmera: estilos prontos (Natural, Quente, Frio, Vibrante) e ajustes de brilho, contraste, saturação, temperatura e nitidez, com prévia ao vivo.',
      'Verificar a live: confere resolução, FPS, taxa de bits, codificador, áudio e quadros perdidos com o recomendado para a Twitch.'
    ] },
    { v: '0.43', title: 'Capturas do OBS nas cenas', items: [
      'Novo grupo "Do OBS" no menu de adicionar das cenas: captura de tela, captura de janela, captura de jogo e qualquer outra fonte ou cena do OBS.',
      'Cada uma tem um botão para criar a captura no OBS e escolher o monitor ou a janela, sem sair do GM.',
      'Ao trocar de cena no GM, o OBS mostra as capturas no lugar e no tamanho certos e esconde nas cenas que não usam.',
      'A ordem no OBS agora segue a ordem das camadas no editor.'
    ] },
    { v: '0.42', title: 'Chat na tela', items: [
      'Nova camada "Chat" nas cenas: o chat da Twitch, YouTube, Kick e TikTok junto na tela da live, com emotes.',
      'Botão "Personalizar aparência" com estilos prontos (Bolhas, Limpo, Neon, Barra, Cartão), fontes, cores, fundo, animação, tempo para sumir e filtros de comandos e bots, com prévia ao vivo.',
      'Menu de adicionar das cenas parecido com o do OBS: chat, câmera, card de música, espectadores, telas do Estúdio e o chat do site da Twitch ou do Kick.',
      'As telas do Estúdio agora entram por baixo das outras camadas, para não cobrir o chat e os alertas.'
    ] },
    { v: '0.41', title: 'Câmera nas cenas', items: [
      'Nova camada "Câmera" no Editor de cenas: escolha a sua webcam do OBS e encaixe o quadro onde ela deve aparecer. A cada troca de cena, o GM põe a webcam no lugar certo no OBS e esconde ela nas cenas sem câmera.',
      'As telas Gameplay e Só conversando do Estúdio de telas já entram na cena com a câmera encaixada na janela.',
      'Botão "Criar câmera no OBS" para quem ainda não tem a webcam no OBS.',
      'O "Painel do canal" agora se chama "Painel Twitch".'
    ] },
    { v: '0.40', title: 'Painel Twitch', items: [
      'Novo botão "Painel Twitch" no menu da esquerda, com os controles da Twitch num lugar só.',
      'Anúncio de 30 ou 60 segundos com um clique, contagem para o próximo anúncio automático e botão para adiar ele 5 minutos.',
      'Troque título, categoria e tags sem abrir o site da Twitch, e salve modelos para trocar com um clique.',
      'Marcador da live (para achar o momento no VOD), modos do chat em botões, anúncio no chat, raid e shoutout.',
      'Enquetes e palpites da Twitch: crie, acompanhe os votos ao vivo, encerre e escolha o resultado.',
      'Stream Deck e atalhos ganharam comercial de 30 e 90 segundos, adiar anúncio e marcador.',
      'Importante: em Configurações, clique em Desconectar e depois em Conectar Twitch para liberar as permissões novas.'
    ] },
    { v: '0.39.1', title: 'Ícone do GM e aviso dos emotes', items: [
      'Os atalhos da área de trabalho e do menu Iniciar voltaram a mostrar o ícone do GM Stream.',
      'Sumiu o aviso "FFZ canal respondeu 404": ele só aparecia porque o canal não tem emotes no FrankerFaceZ, o que não é um problema.'
    ] },
    { v: '0.39', title: 'Resumo das lives', items: [
      'Novo botão "Resumo das lives" no menu da esquerda. Quando a live acaba, o GM mostra um relatório: tempo no ar, pico e média de espectadores, novos seguidores, inscrições, subs presenteados, bits, raids, doações, quem mais apoiou, quem mais falou no chat, músicas tocadas e clipes.',
      'Funciona sozinho com a Twitch conectada. Se o GM fechar no meio da live, a contagem continua quando ele abrir de novo.',
      'Botões para copiar o texto e enviar ao Discord, e uma opção para mandar no Discord automaticamente no fim de cada live.',
      'Nova "Pasta do mpv e yt-dlp" em Configurações > Backup e ferramentas: o que você colocar ali continua no lugar depois de qualquer atualização.',
      'O instalador do Windows agora vem pronto a cada atualização.'
    ] },
    { v: '0.38.1', title: 'Executável do Linux pronto', items: [
      'Corrigido o erro que impedia gerar o pacote .deb do Linux.',
      'A partir desta versão o Linux já vem gerado (AppImage e .deb): não precisa mais rodar o gerar-linux.sh.'
    ] },
    { v: '0.38', title: 'Versão para Linux', items: [
      'O GM Stream agora pode ser gerado para Linux (AppImage e .deb) com "npm run dist:linux", feito em uma máquina Linux.',
      'O backup feito no Windows (Configurações > Backup) pode ser importado no Linux: configurações, recompensas, cenas, mídias e fontes vêm junto. Os logins da Twitch e do Spotify precisam ser refeitos, como em qualquer computador novo.',
      'No Linux o mpv e o yt-dlp vêm do sistema (veja o README). O resto funciona igual.'
    ] },
    { v: '0.37', title: 'Modo rápido nos pedidos de música', items: [
      'Nova opção em Configurações > Pedidos de música: "Modo rápido". Com ela ligada, o player fica aberto em segundo plano e só recebe a próxima música, então a pausa entre uma e outra diminui bastante.',
      'Vem desligada. O jeito de antes continua igual para quem não ligar.',
      'Se o modo rápido falhar para uma música (por exemplo, não achar o áudio), o GM toca aquela música do jeito normal e segue a fila.'
    ] },
    { v: '0.36', title: 'Guia de primeiros passos', items: [
      'Na primeira vez que o GM abre, aparece um guia com 8 etapas: Twitch (obrigatória), OBS, pedidos de música, alertas de doação, chat de outras plataformas, menu e um checklist final.',
      'Cada etapa tem passo a passo, prints da tela do GM, botões que abrem os sites certos, valores prontos para copiar e campos para preencher ali mesmo.',
      'Dá para voltar, pular etapas ou clicar no número da etapa. Reabra quando quiser em "Primeiros passos", no menu da esquerda.',
      'O guia só abre sozinho se ainda não houver Client ID da Twitch e ele nunca tiver sido fechado.'
    ] },
    { v: '0.35', title: 'Pedir música por doação no LivePix', items: [
      'Em Configurações > Pedidos de música: quem doar no LivePix e escrever o nome da música na mensagem tem a música adicionada na fila.',
      'Você define o valor mínimo da doação. Doações abaixo disso, sem mensagem ou marcadas pela moderação do LivePix não entram.',
      '"Pedidos só por doação" bloqueia o !sr e a recompensa de pontos para os espectadores (você continua podendo pedir).',
      'Precisa criar uma vez um aplicativo no LivePix (ID e segredo). A mensagem da doação aceita até 32 caracteres: escreva o nome da música, não o link.'
    ] },
    { v: '0.34', title: 'Espectadores das 3 plataformas', items: [
      'Novo chip no topo do GM mostra quantas pessoas estão assistindo (Twitch + YouTube + Kick). Passe o mouse para ver cada plataforma.',
      'Clique no chip para esconder ou mostrar o número. A escolha fica salva e também some da pílula "AO VIVO".',
      'Novo overlay para o OBS: Configurações > Contador de espectadores (OBS). O visual é uma cápsula com uma etiqueta para cada plataforma que está ao vivo e o total ao lado. Use ?separar=1 no fim do endereço para mostrar o número de cada plataforma.',
      'O Kick usa uma consulta não oficial e pode ser bloqueado: nesse caso o chip avisa que o Kick está indisponível.'
    ] },
    { v: '0.33', title: 'Abrir live no YouTube pelo GM', items: [
      'Nova aba "Live no YouTube": título, descrição, categoria, tags, visibilidade, latência, miniatura e agendamento, tudo sem abrir o site.',
      'Salve modelos para reaproveitar. {data} no título vira a data do dia.',
      '"Criar transmissão" cria a live já ligada à sua chave de transmissão atual: é só iniciar o OBS (pode começar sozinha).',
      'Precisa criar uma vez as chaves no Google Cloud: o passo a passo está no "? Como usar" da aba.'
    ] },
    { v: '0.32', title: 'Emotes no chat', items: [
      'O chat agora mostra os emotes da Twitch, do BetterTTV e do FrankerFaceZ (globais e os do seu canal).',
      'Caixinha "Emotes" acima do chat para ligar ou desligar. A busca do chat continua achando pelo nome do emote.',
      'Os emotes do BTTV e do FFZ são carregados quando a Twitch conecta e atualizados a cada 30 minutos.'
    ] },
    { v: '0.31', title: 'Deezer no song request', items: [
      'O Deezer entrou como fonte de busca: peça com "dz nome da música" ou cole o link de uma faixa do Deezer.',
      'O Deezer não libera a música inteira para apps de fora, então o GM acha a faixa pelo Deezer e toca o áudio correspondente pelo YouTube.',
      'Em Configurações > Pedidos de música, escolha a fonte padrão (YouTube, Spotify ou Deezer) e marque "Aceitar pedidos só dessa fonte" para bloquear as outras.'
    ] },
    { v: '0.30', title: 'Retorno do OBS em tempo real', items: [
      'Novo painel "Retorno do OBS": mostra dentro do GM o que está saindo no OBS, em vídeo ao vivo.',
      'Funciona com a Câmera virtual do OBS: inicie ela no OBS, abra o painel em Painéis e clique em Ligar.',
      'O painel começa fechado e só usa o vídeo quando você liga.'
    ] },
    { v: '0.29', title: 'Painéis do Sobre da Twitch', items: [
      'Nova aba "Sobre do canal" na lateral: cria os banners dos painéis do Sobre da Twitch (Regras, Setup, Sobre, Discord, Donate, Redes, Comandos, Horários, Parceiros e FAQ).',
      'Cada modelo já vem pronto com título e texto de exemplo, e dá para editar tudo: título, subtítulo, ícone, fonte, cor e altura.',
      'Usa os mesmos temas do Estúdio de telas, então os painéis combinam com as telas do OBS.',
      'Baixa o PNG (640 px, nítido) de um modelo ou todos de uma vez, e copia o texto da descrição para colar na Twitch.'
    ] },
    { v: '0.28', title: 'Teclas de mídia do teclado', items: [
      'As teclas anterior, pausar/continuar e próxima do seu teclado agora controlam o song request do GM.',
      'Novo botão Anterior no Song request: depois de 5 segundos de música volta ao começo dela; antes disso toca a última que passou.',
      'Músicas começam bem mais rápido: enquanto uma toca, o GM já prepara a próxima (antes demorava de 5 a 10 segundos entre elas).',
      'A primeira música também começa mais rápido: o GM deixa pronta a primeira da playlist ativa logo ao abrir.',
      'Caixinha "Usar as teclas de mídia do teclado" no painel Song request para ligar e desligar.',
      'A ação "Música anterior" também está no Stream Deck e nos atalhos de teclado.'
    ] },
    { v: '0.27', title: 'Atalhos de teclado', items: [
      'Na janela Stream Deck, nova seção Atalhos de teclado: escolha uma ação do GM, aperte uma combinação (como Ctrl+Alt+1) e pronto.',
      'Serve para controles que só apertam teclas ou abrem o navegador, como o Rise Mode Controller: use a ação Hotkey com a mesma combinação.',
      'Funciona com o GM em segundo plano e mostra um aviso do que foi feito. Os atalhos entram no backup.'
    ] },
    { v: '0.26', title: 'Painéis de link', items: [
      'Crie painéis com qualquer link da web dentro do GM, em tempo real. Exemplo: o widget "Lista de eventos" da Streamlabs.',
      'Botão Painéis na barra lateral, seção "Painel de link": dê um nome, cole o link e clique em Criar painel.',
      'O painel funciona como os outros: arrastar, redimensionar, ímã, fechar e reabrir, e entra nos perfis de layout.',
      'Cada painel tem Recarregar e Abrir no navegador. Até 8 painéis de link.',
      'Zoom em cada painel de link: botões − e + (de 10 em 10%), clique na porcentagem para voltar a 100%. Fica salvo.',
      'Login funciona dentro do painel (inclusive entrar com Twitch) e fica salvo mesmo fechando o GM.'
    ] },
    { v: '0.25', title: 'Chat unificado com filtros', items: [
      'Acima do chat, um botão para cada plataforma (Twitch, YouTube, Kick, TikTok): clique para mostrar ou esconder as mensagens dela.',
      'Cada botão tem uma bolinha com o estado da conexão e o número de mensagens que chegaram nesta sessão.',
      'Campo "Buscar no chat" para achar por nome ou texto, em todas as plataformas ao mesmo tempo.',
      'Kick: o Kick trocou a chave do chat e a conexão dava erro 4001. O GM agora descobre a chave atual sozinho e tenta as conhecidas.',
      'Kick: quando recusa a conexão, o aviso agora mostra o código e o motivo, aparece uma vez só e o GM não fica tentando de novo sem parar.'
    ] },
    { v: '0.24', title: 'Alertas mais precisos', items: [
      'Ajuste do conteúdo em cada alerta (Zoom e Mover X/Y), para encostar o conteúdo no canto da tela.',
      'Link de teste com contorno rosa de cada alerta, para ver onde ele está no OBS.',
      'O botão "? Como usar" da aba Alertas ganhou o passo a passo completo.',
      'Novo botão Novidades aqui no topo, com o que chegou em cada atualização.'
    ] },
    { v: '0.23', title: 'Aba Alertas por link', items: [
      'Cole os links dos seus alertas (Streamlabs, StreamElements, Livepix...) e posicione na tela arrastando.',
      'Saída própria para o OBS: uma fonte Navegador só dos alertas, que atualiza sozinha quando você mexe.',
      'Alças em todas as bordas e cantos, setas do teclado e medidas em pixels (X, Y, Largura, Altura).',
      'Botão Abrir para conferir o link no navegador e quadradinho para ligar e desligar cada alerta.',
      'Corrigido: alertas da Streamlabs que mostravam "Page not found" dentro do OBS.'
    ] },
    { v: '0.22', title: 'Perfis de layout', items: [
      'Seletor de perfil no topo: cada perfil guarda quais painéis ficam abertos e onde ficam.',
      'Criar, renomear, duplicar e apagar perfis pelo botão Perfis.',
      'Troca de perfil pelo Stream Deck (ação "Trocar de perfil de layout").'
    ] },
    { v: '0.21', title: 'Avisos, Discord e clipes', items: [
      'Os avisos (pop-ups) agora aparecem no canto superior direito.',
      'O aviso de live no Discord sai uma vez por transmissão e mostra o horário do último aviso.',
      'Clipes: o link só aparece quando a Twitch confirma que o clipe existe, com botão Verificar e teste de diagnóstico.',
      'Painéis que encolhem junto: botões e textos ficam menores quando você diminui o painel.'
    ] },
    { v: 'Antes', title: 'O que já chegou anteriormente', items: [
      'Controle do OBS pelo GM: trocar de cena, live, gravação e áudio.',
      'Bot do GM: comandos, controle pelo chat, mensagens automáticas, boas-vindas e aviso no Discord.',
      'Painéis que fecham e reabrem, ímã entre painéis e painel de Playlists.',
      'Card da música com link próprio para o OBS, ícone do programa e ajuste ao tamanho da janela.'
    ] }
  ];
  const dlg = $('news-dlg'), dot = $('news-dot');
  let cur = '';
  const seen = { get() { try { return localStorage.getItem('gm-news-seen') || ''; } catch { return ''; } }, set(v) { try { localStorage.setItem('gm-news-seen', v); } catch {} } };
  const major = v => String(v).split('.').slice(0, 2).join('.');
  function draw() {
    const body = $('news-body'); body.replaceChildren();
    $('news-ver').textContent = cur ? 'Versão ' + cur : '';
    // "sua versão": a entrada exata (0.67.2); se não tiver, a da série (0.67)
    const mine = cur ? (CHANGELOG.find(e => e.v === cur) || CHANGELOG.find(e => e.v === major(cur))) : null;
    for (const e of CHANGELOG) {
      const box = el('div', 'news-ver' + (e === mine ? ' cur' : ''));
      const h = el('h3', '', (/^\d/.test(e.v) ? e.v + ' - ' : '') + e.title);
      if (e === mine) h.appendChild(el('span', 'tag', 'sua versão'));
      box.appendChild(h);
      const ul = el('ul'); e.items.forEach(t => ul.appendChild(el('li', '', t))); box.appendChild(ul);
      body.appendChild(box);
    }
  }
  $('open-news').onclick = () => { draw(); dlg.showModal(); dot.hidden = true; if (cur) seen.set(cur); };
  $('news-close').onclick = () => dlg.close();
  call('app:version').then(r => { if (r.ok && r.data) { cur = String(r.data); dot.hidden = seen.get() === cur; } });
})();
