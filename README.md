<div align="center">

<img src="./banner.png" alt="Darkness" width="100%">

# 🌑 Darkness

**Bot de figurinhas para WhatsApp, com suporte a figurinhas com áudio.**

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![FFmpeg](https://img.shields.io/badge/FFmpeg-obrigat%C3%B3rio-007808?logo=ffmpeg&logoColor=white)
![Termux](https://img.shields.io/badge/Termux-Android-000000?logo=android&logoColor=3DDC84)
![Windows](https://img.shields.io/badge/Windows-10%2F11-0078D6?logo=windows&logoColor=white)
![Linux](https://img.shields.io/badge/Linux-Debian%20%7C%20Ubuntu%20%7C%20Fedora%20%7C%20Arch-FCC624?logo=linux&logoColor=black)

[YouTube @scriptnza](https://youtube.com/@scriptnza) • [Grupo no WhatsApp](https://chat.whatsapp.com/FNw37RmVfybAXZLgrm48zU)

</div>

---

## 📖 Sobre

**Darkness** é um bot de WhatsApp feito em **JavaScript (Node.js)** que transforma fotos, vídeos, GIFs e figurinhas em figurinhas prontas para uso, incluindo as **figurinhas com áudio**, recurso novo do WhatsApp.

Ele roda direto no celular (Termux) ou no computador (Windows e Linux), conecta à sua conta por **código de pareamento** (sem QR code, então funciona mesmo com um só aparelho) e se atualiza sozinho pelo Git.

Todas as figurinhas saem com o autor **scriptnza**.

---

## ✨ Funcionalidades

- 🖼️ **Figurinhas normais** a partir de foto ou vídeo (estáticas ou animadas)
- 🔊 **Figurinhas com áudio** a partir de um vídeo com som
- 🎵 **Montagem livre:** junta qualquer foto, vídeo, GIF ou figurinha pronta com o áudio que você escolher
- 🎬 **Extração de áudio** de um vídeo para usar em outra figurinha
- 🔁 **Reenvio** da última figurinha com áudio, caso chegue sem som
- 🖼️ **Preenchimento total do quadro:** a mídia é cortada no centro para ocupar os 512x512, sem bordas pretas
- 📦 **Ajuste automático de tamanho:** reduz qualidade, fps e duração até a figurinha caber no limite de ~500KB do WhatsApp
- 🔇 **Detecção de áudio mudo ou ausente**, com aviso claro para quem pediu
- 👥 **Funciona em conversas privadas e em grupos**
- 📋 **Menu** com os comandos e o tempo de atividade do bot
- 👋 **Boas-vindas** com o menu para quem entra no grupo principal
- 📣 **Avisos no grupo principal:** bot ativado, desativado, atualizando e erros
- 🔄 **Atualização automática** pelo Git, com reinício e **rollback** se a versão nova falhar
- 🎨 **Painel no console** com arte ASCII, status da conexão e versão

---

## 💬 Comandos no WhatsApp

| Comando | O que faz |
|---|---|
| `!s` | Foto ou vídeo vira figurinha normal |
| `!sa` | Vídeo com som vira figurinha com áudio (usa o som do próprio vídeo) |
| `!sf` | Figurinha com o áudio que você escolher (veja abaixo) |
| `!sf som` | Marque um vídeo com isso para usar **só o áudio dele** |
| `!re` | Reenvia a última figurinha com áudio da conversa |
| `!corte <link> <fim>` | Figurinha sem som do trecho que termina no tempo informado (ex.: `!corte <link> 2` = últimos 8s até 02:00) |
| `!corte <link> <início> <fim>` | Figurinha sem som de um trecho (ex.: `!corte <link> 2.05 2.25`) |
| `!cortesa` | Mesmo que `!corte`, com o som do trecho |
| `!menu` | Mostra os comandos e o tempo ativo |
| `!legenda <fonte> <top\|center\|bottom> <texto>` | Escreve um texto na figurinha (marque a foto, vídeo ou figurinha). Ex.: `!legenda 2 center aquele cara` |
| `!fontes` | Lista as fontes disponíveis na pasta `fonts/` |

Os comandos podem ir na **legenda** da mídia ou como **resposta** a ela.

### Como usar o `!sf`

1. Marque a foto, vídeo, GIF ou figurinha com `!sf`
2. Marque o áudio com `!sf` (ou um vídeo com `!sf som`)
3. A ordem tanto faz. O bot guarda a primeira parte por até 1 minuto

---

## 🔤 Legendas

Coloque seus arquivos `.ttf` ou `.otf` na pasta `fonts/` do bot (ela é criada sozinha ao ligar). Eles não vão para o Git, porque cada fonte tem sua licença.

Use `!fontes` para ver a lista numerada e `!legenda <número> <posição> <texto>` para criar a figurinha. Posições: `top` (em cima), `center` (no meio) e `bottom` (embaixo, padrão).

---

## ⌨️ Comandos no console

| Comando | O que faz |
|---|---|
| `grupo` | Define como **grupo principal** o último grupo que recebeu mensagem |
| `menu` | Mostra o menu no console |
| `atualizar` | Procura atualização agora |
| `cookies <caminho>` | Define o arquivo de cookies (opcional, para YouTube/Instagram/TikTok) |
| `cookies` / `cookies off` | Mostra ou remove o arquivo de cookies |
| `dono <número>` | Define o dono (só ele usa os comandos de admin) |
| `pausar` / `retomar` | Pausa ou volta a atender os pedidos |
| `reiniciar` | Reinicia o bot |
| `ping` / `status` | Testa a conexão / mostra conexão, memória e fila |
| `alerta <tópico>` / `alerta off` | Notificação no celular (app ntfy) quando o bot fica 5 min fora do ar |
| `limite on` / `limite off` | Liga ou desliga o limite de cortes e áudios |
| `backup <pasta>` / `backup zap on` | Backup em uma pasta ou no seu WhatsApp, 1x por dia |
| `ajuda` | Lista os comandos |

O grupo principal fica salvo em `main-group.json`.

---

## 🛡️ Comandos de admin (só o dono)

Defina o dono no console com `dono 5511999999999`. A partir daí, só esse número (ou a própria conta do bot) usa estes comandos no WhatsApp:

| Comando | O que faz |
|---|---|
| `!atualizar` | Procura atualização do bot (Git) e do yt-dlp |
| `!reiniciar` | Reinicia o bot |
| `!pausar` / `!retomar` | Pausa ou volta a atender os pedidos (quem pede recebe ⏸️) |
| `!ping` | Mostra a latência com o WhatsApp |
| `!status` | Conexão, memória, fila, versão e yt-dlp |
| `!grupo 23:00 07:00` | Fecha e abre **este grupo** todo dia (precisa ser admin do grupo) |
| `!grupo off` | Desativa o horário do grupo |
| `!admin` | Lista os comandos de admin |

O bot avisa no grupo antes de fechar e depois de abrir. O horário usa o relógio do sistema onde o bot roda.

## ⏱️ Limites

- Fila de até **10 pedidos**. A reação mostra a posição (1️⃣ a 🔟). Acima disso, 🚫.
- `!corte` e `!cortesa`: **3 por pessoa a cada 10 minutos** (o dono não tem limite).
- `!sf`: guarda a primeira parte por **1 minuto**.
- O **yt-dlp** é verificado a cada 24 horas e atualizado sozinho.

---

## 🛠️ Tecnologias

| Tecnologia | Uso |
|---|---|
| [Node.js](https://nodejs.org) 20+ | Ambiente de execução (JavaScript, ES Modules) |
| [Baileys](https://github.com/WhiskeySockets/Baileys) | Conexão com o WhatsApp (biblioteca não oficial) |
| [FFmpeg](https://ffmpeg.org) | Conversão de imagem, vídeo e áudio |
| [node-webpmux](https://github.com/ApeironTsuka/node-webpmux) | Metadados (autor) das figurinhas WebP |
| [pino](https://github.com/pinojs/pino) | Logger interno do Baileys |
| Git | Atualização automática |

---

## 📦 Instalação

### 📱 Termux (Android)

Use o Termux da **F-Droid** ou do GitHub oficial (a versão da Play Store está abandonada).

```bash
git clone https://github.com/script301/Darkness-BotFig-Whatsapp.git darkness
cd darkness
bash install-termux.sh
termux-wake-lock && npm start
```

### 🖥️ Windows

```bat
git clone https://github.com/script301/Darkness-BotFig-Whatsapp.git darkness
cd darkness
install-windows.bat
npm start
```

O instalador do Windows usa o `winget` para instalar Node.js, FFmpeg e Git quando faltam. Se ele instalar algo, feche o terminal, abra de novo e rode o arquivo mais uma vez.

### 🐧 Linux (Debian, Ubuntu, Fedora, Arch e derivados)

```bash
git clone https://github.com/script301/Darkness-BotFig-Whatsapp.git darkness
cd darkness
bash install-linux.sh
npm start
```

O instalador detecta o gerenciador de pacotes (`apt`, `dnf` ou `pacman`), instala FFmpeg, Git e Node.js 22 (pelo NodeSource, se o Node do sistema for mais antigo que o 20) e roda o `npm install`. Ele também confere se o FFmpeg tem os encoders `libwebp` e `libopus`, necessários para as figurinhas.

#### Rodando 24h no Linux

Para deixar o bot em segundo plano com acesso ao console, use o `tmux`:

```bash
tmux new -s darkness
npm start
```

Saia com `Ctrl+B` e depois `D`. Para voltar: `tmux attach -t darkness`.

Para iniciar junto com o sistema, crie `/etc/systemd/system/darkness.service`:

```ini
[Unit]
Description=Darkness - Bot de figurinhas
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=SEU_USUARIO
WorkingDirectory=/caminho/para/darkness
ExecStart=/usr/bin/node launcher.mjs
Restart=on-failure
RestartSec=10
TimeoutStopSec=30

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now darkness
journalctl -u darkness -f
```

Faça o primeiro login (código de pareamento) rodando `npm start` manualmente antes. Como o serviço não tem teclado, os comandos do console (`grupo`, `atualizar`) não funcionam nele. Para usá-los, rode pelo `tmux`.

### 🔑 Primeiro login

1. Rode `npm start`
2. Digite seu número com DDI e DDD (ex: `5511999999999`)
3. O bot mostra um **código de 8 dígitos**
4. No WhatsApp: **Aparelhos conectados → Conectar → Conectar com número de telefone** e digite o código

A sessão fica salva na pasta `auth/`.

---

## 🔄 Atualização automática

O `launcher.mjs` é quem liga o bot (`npm start`):

1. Ao iniciar, procura atualização no Git e baixa antes de ligar
2. A cada 30 minutos, checa de novo (mude com a variável `BOT_UPDATE_INTERVAL_MIN`)
3. Ao achar versão nova, avisa o grupo, desliga o bot, baixa, instala dependências (só se o `package.json` mudou) e liga de novo
4. Se a versão nova cair 3 vezes seguidas logo após atualizar, **volta sozinho para a versão anterior** e pausa as atualizações
5. Não atualiza se houver alterações locais não salvas no Git

---

## 🗂️ Estrutura

```
darkness/
├── index.mjs            # o bot
├── launcher.mjs         # inicia o bot, atualiza e reinicia
├── texts.mjs            # todas as mensagens e menus do bot
├── package.json         # dependências e scripts
├── install-termux.sh    # instalador para Termux
├── install-windows.bat  # instalador para Windows
├── install-linux.sh     # instalador para Linux
├── banner.png           # imagem de capa do README
├── .gitignore
├── auth/                # sessão do WhatsApp (gerada, não vai pro Git)
└── main-group.json      # grupo principal (gerado, não vai pro Git)
```

---

## 🖥️ Painel web

Ao ligar o bot, o painel abre na porta **8787**. O log mostra os dois endereços:

- **No celular:** `http://localhost:8787`
- **No PC (mesma rede Wi-Fi):** `http://IP-DO-APARELHO:8787/?t=TOKEN`

O acesso pela rede exige o token que aparece no link. Ele é gerado sozinho e fica salvo em `config.json`. Para mudar a porta, use `PANEL_PORT`. Para só permitir o próprio aparelho, use `PANEL_HOST=127.0.0.1`. Para desligar o painel, use `PANEL_OFF=1`.

## 🚨 Alerta de queda (opcional)

Quando a internet cai, o WhatsApp também cai, então o bot não consegue avisar por ele. Para ser avisado mesmo assim:

1. Instale o app **ntfy** no celular.
2. Escolha um nome de tópico difícil de adivinhar, por exemplo `darkness-x7k2-prive`.
3. Assine esse tópico no app e, no console do bot, digite `alerta darkness-x7k2-prive`.

Se o bot ficar 5 minutos sem conexão, você recebe a notificação. Ao voltar, chega outra notificação e uma mensagem no seu WhatsApp. Se a internet estiver fora, o aviso só sai quando ela voltar.

## 🧹 Limpeza

Uma vez por dia, o bot apaga arquivos temporários de cortes, áudios e legendas com mais de 6 horas. Nada da pasta `auth/`, da configuração ou das estatísticas é apagado.

---

## ⚠️ Avisos importantes

- **Uso não oficial.** O Baileys não é uma API oficial do WhatsApp. Contas que usam bots podem ser **limitadas ou banidas**. Se o número é importante para você, use um chip só para o bot.
- **Figurinha com áudio é experimental.** O formato foi descoberto pela comunidade (engenharia reversa) e pode mudar ou falhar em alguns aparelhos e versões do WhatsApp.
- **Proteja a pasta `auth/`.** Quem tiver acesso a ela controla sua conta do WhatsApp. Nunca suba para o Git nem compartilhe.
- **Atualização automática executa código do repositório.** Ative a verificação em duas etapas no GitHub e dê acesso de escrita só a quem você confia.
- Projeto sem vínculo com o WhatsApp ou a Meta.

---

## 🙏 Créditos

- Implementação de referência da figurinha com áudio: [coelhobugado/whatsapp-figurinhas-com-som](https://github.com/coelhobugado/whatsapp-figurinhas-com-som) (MIT)
- Conexão com o WhatsApp: [WhiskeySockets/Baileys](https://github.com/WhiskeySockets/Baileys)

---

<div align="center">

Feito por **scriptnza**

[YouTube](https://youtube.com/@scriptnza) • [Grupo do WhatsApp](https://chat.whatsapp.com/FNw37RmVfybAXZLgrm48zU)

</div>
