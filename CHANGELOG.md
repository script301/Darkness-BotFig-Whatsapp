# Changelog

## 2.11.1
- A ajuda de um comando só aparece quando pedida (`!sa -h` ou `!h sa`). Comando sem mídia ou sem link não responde mais nada.
- Erros de verdade são explicados: vídeo sem áudio, tipo de mídia errado, fonte inexistente, link não aceito, tempo inválido e valor de `!sync` inválido.
- Corrigido o `!sf` (e `!legenda`, `!sync`) ao marcar uma figurinha criada pelo próprio bot: ela agora é reconhecida, e não gerava mais a mensagem repetida.
- "Tá na fila" e "Beleza, tô fazendo" não se repetem para o mesmo pedido, nem depois que o bot reinicia.
- Avisos de erro de figurinha vão só para o seu chat, e não mais para o grupo principal.
- Aviso de "bot pausado" no máximo uma vez a cada 5 minutos por pessoa.
- Avisos de CPU e memória saem no grupo principal. `!av on` / `!av off` liga ou desliga (também `avisos on|off` no console).

## 2.11.0
- Horário do grupo corrigido: o bot usa o fuso de São Paulo (`!tz` para mudar). Antes ele usava o relógio do aparelho, que estava em UTC, e por isso fechava e abria 3 horas antes.
- `!hora` mostra o horário do bot, o do aparelho e se o relógio do aparelho está desajustado em relação à internet.
- Qualidade: modos `auto` (padrão, mantém os 8 s e reduz a qualidade até caber), `alto`, `medio` e `low`, para imagem e áudio. Comando curto: `!q`.
- Comandos de configuração também pelo WhatsApp (dono): `!alt` (alerta), `!bkp` (backup), `!ck` (cookies) e `!tz`/`!hora`.
- Menu com seção separada de comandos do dono.
- Pedidos na fila: o bot responde com a posição (1️⃣ 2️⃣ 3️⃣…) e avisa que está na fila. Não há mais bloqueio por pessoa: vários pedidos seguidos entram na fila.
- Comando incompleto ou com erro de uso responde com o exemplo de uso.
- `!sf` confirma na hora que recebeu a parte (mesmo que esteja na fila), para você não ficar sem saber se o bot pegou o pedido.

## 2.10.1
- Menu redesenhado em seções, com espaçamento e marcadores.
- Ajuda por comando com `-h`: `!sa -h`, `!sf -h` etc. explicam como usar. `!h <comando>` também funciona, e `!h` sozinho mostra o menu.
- Comando sem o que ele precisa (sem mídia, sem link) não recebe mais resposta.
- `!sync +200` / `!sync -150`: respondendo uma figurinha criada pelo bot, reenvia com o áudio atrasado (+) ou adiantado (-) em milissegundos (até 2000). Cada ajuste parte do áudio original.
- `!qualidade` (dono): ajusta o áudio (normal, baixa, mínima), a imagem (normal, baixa, mínima) e a duração (3 a 8 s) das figurinhas. Padrão: normal, normal, 8 s. `!qualidade reset` volta ao padrão. O modo `minima` ficou ainda mais leve (áudio 12 kbps, imagem até 192 px).
- Quando o pedido começa a ser feito, o bot responde "Beleza, tô fazendo aqui. Aguarda aí".

## 2.10.0
- Reações removidas: o retorno agora é uma mensagem citada, com o motivo em linguagem simples (ex.: "Você está na posição 2 da fila", "Áudio guardado! Agora marque a figurinha com !sf").
- Ajuda por comando: digitar só o comando (ex.: `!sf`) explica para que serve e como usar.
- Menu enxuto: só a lista de comandos e a dica de ajuda.
- `!pegaaudio`: marque uma figurinha criada pelo bot com som para guardar o áudio para o `!sf`. Com `!pegaaudio enviar`, o bot envia o áudio puro.
- Alerta de processador imediato (checagem a cada 10 s, sem esperar 2 minutos). Memória continua com 2 minutos.

## 2.9.1
- Quando um comando falha, o bot responde na mensagem de quem pediu, com o motivo em linguagem simples (ex.: vídeo sem áudio, site que não liberou o vídeo, falha de conexão).
- `!silencio on` / `!silencio off` (dono, também no console): o bot só reage, sem respostas de texto de erro e de boas-vindas.
- `!erros` (dono): mostra os últimos 5 erros com hora, comando, quem pediu e motivo.
- `!status` mostra CPU, memória RAM, bateria e temperatura quando o aparelho informa.
- Alerta de recursos: aviso no seu WhatsApp (e no ntfy, se ligado) quando CPU ou memória ficarem acima de 90% por 2 minutos. Avisa de novo só depois de 30 minutos, e avisa quando normalizar.
- Fila persistente: se o bot for desligado ou atualizado, os pedidos que estavam na fila são salvos e retomados quando ele voltar. `!fila on` / `!fila off` (dono, também no console) liga ou desliga.

## 2.9.0
- `!legendasa`: figurinha com legenda e o som do vídeo (`!legendasa 1 top 16 bora`).
- Tamanho da legenda: `!legenda <fonte> <posição> <tamanho> texto`. Padrão 12; menor fica pequeno, maior fica grande (4 a 40).
- Painel redesenhado: menu lateral roxo, cards, gráficos e versão responsiva para celular.
- Página **Dispositivo** no painel: nome e sistema, processador (uso e livre), RAM (em uso e livre), armazenamento, bateria, temperatura e consumo quando o aparelho informa.

## 2.8.0
- Figurinha com legenda: `!legenda <fonte> <top|center|bottom> texto`, com as fontes da pasta `fonts/` listadas por `!fontes`. Funciona em foto, vídeo, GIF e figurinha animada (que mantém a animação).
- Alerta de queda: `alerta <tópico>` no console manda uma notificação (ntfy) quando o bot fica 5 min fora do ar, e avisa no seu WhatsApp quando volta.
- Limpeza automática de arquivos temporários antigos, uma vez por dia.

## 2.7.0
- Painel com botões: pausar, retomar, ping, reiniciar e atualizar, com aviso de atualização disponível ou pendente.
- Painel com configurações: dono, cookies e grupo principal (escolhido numa lista dos grupos do bot).
- Painel abre na rede por padrão (`0.0.0.0`), com token. O log mostra o link para o PC e para o celular.
- `!limite on` / `!limite off` (dono) liga ou desliga o limite de cortes e áudios. Também funciona no console.

## 2.6.0
- Estatísticas do dia e da semana (figurinhas, cortes, áudios e erros), no `!status` e no painel.
- Painel web local: `http://localhost:8787`, mostra status, gráfico da semana e logs.
- Backup automático para uma pasta do seu PC (ou de rede), quando ela estiver disponível. Console: `backup <pasta>`.
- Backup pelo WhatsApp: `backup zap on` envia um arquivo `.tar.gz` com a sessão e os dados para o seu próprio chat, 1x por dia.
- Painel corrigido: não trava mais e mostra o erro quando o status demora.

## 2.5.1
- Instaladores (Termux, Linux e Windows) passam a instalar o yt-dlp e conferem as ferramentas no final.
- No Termux, o yt-dlp é atualizado pelo `pkg`.

## 2.5.0
- Novo comando `!audio <link> [início] [fim]`: envia só o áudio do trecho (até 60s) e deixa pronto para o `!sf` por 1 minuto.

## 2.4.2
- Cortes baixam em até 480p, e a figurinha ganha níveis menores antes de desistir (menos erro de "pesado demais").

## 2.4.1
- Corrigido o reconhecimento do dono quando o WhatsApp mostra o ID interno (LID) em vez do telefone.

## 2.4.0
- Menus e mensagens refeitos, agora num arquivo só (`texts.mjs`).
- Fila de pedidos: a reação mostra a posição (2️⃣, 3️⃣...) e a fila aceita até 10.
- Limite de 3 cortes por pessoa a cada 10 minutos.
- Comandos de admin só para o dono: `!atualizar`, `!reiniciar`, `!pausar`, `!retomar`, `!ping`, `!status`.
- `!grupo` abre e fecha o grupo todo dia, no horário que você definir.
- O yt-dlp se atualiza sozinho a cada 24 horas.
- O `!sf` guarda a primeira parte por 1 minuto.

## 2.3.3
- Vigia da conexão: reinicia sozinho se ela travar ou parar de responder.
- Novo comando `status` no console (conexão, ping e memória).
- Limite de memória do bot, pensado em celulares fracos.

## 2.3.2
- Corrigido o aviso de sincronização que se repetia no grupo.
- Comandos recebidos enquanto o bot estava desligado são ignorados.

## 2.3.1
- O bot mostra o que mudou na atualização logo ao ligar.

## 2.3.0
- Respostas de erro e uso incorreto agora são reações, sem poluir o chat.
- Menu com a legenda das reações.
- Comandos `!corte` e `!cortesa` para cortar trechos de YouTube, Instagram e TikTok.
- Comando `cookies` no console para configurar o arquivo de cookies.
- Sincronização: o grupo é avisado quando o bot recebe mensagens antigas, e os comandos de quando estava desligado são ignorados.

## 2.2.0
- Ignora cópias HD e vídeos reenviados em sequência.
- Figurinha com áudio mais estável.
