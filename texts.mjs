export const R = {
  working: '⏳',
  done: '✅',
  error: '❌',
  usage: '⚠️',
  limit: '⛔',
  full: '🚫',
  saved: '👍',
  paused: '⏸️',
}

export const KEYCAPS = ['', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟']

export const T = {
  menu: ({ version, uptime }) =>
    [
      `🌑 *DARKNESS*  ·  v${version}`,
      '_Figurinhas com som, direto no WhatsApp._',
      '',
      '🎨 *CRIAR*',
      '▫️ *!s* — foto ou vídeo vira figurinha',
      '▫️ *!sa* — vídeo vira figurinha com o som dele',
      '▫️ *!sf* — figurinha + áudio à sua escolha',
      '      _marque a imagem e o áudio com !sf (1 min entre os dois)_',
      '▫️ *!sf som* — marque um vídeo para usar só o áudio dele',
      '▫️ *!legenda* `[fonte] [posição] [tamanho] texto` — escreve na figurinha',
      '      _ex.: !legenda 1 bottom 12 aquele cara_',
      '▫️ *!legendasa* `[fonte] [posição] [tamanho] texto` — vídeo com legenda e som',
      '      _ex.: !legendasa 1 top 16 bora_',
      '      _padrão: fonte 1 · embaixo · tamanho 12 (menor = pequeno, maior = grande)_',
      '▫️ *!fontes* — lista as fontes de texto',
      '',
      '✂️ *CORTAR DE UM LINK*',
      '▫️ *!corte* `link início fim` — sem som',
      '▫️ *!cortesa* `link início fim` — com som',
      '▫️ *!audio* `link início fim` — só o áudio (até 60s), e fica pronto pro !sf',
      '      _YouTube, Instagram ou TikTok · até 8s_',
      '      _tempo: 2 = minuto 2 · 2.05 = 2min05s_',
      '      _só o fim? !corte link 2 pega os 8s antes do minuto 2_',
      '      _limite: 3 cortes a cada 10 min por pessoa_',
      '',
      '🛠️ *EXTRAS*',
      '▫️ *!re* — reenvia a última figurinha com som',
      '▫️ *!menu* — mostra esta lista',
      '',
      '*Reações no seu pedido*',
      '⏳ fazendo  ·  2️⃣ posição na fila  ·  ✅ pronto',
      '⚠️ uso incorreto  ·  ❌ erro  ·  ⛔ limite atingido',
      '🚫 fila cheia  ·  ⏸️ bot pausado',
      '',
      `⏱️ Ativo há ${uptime}  ·  ✍️ scriptnza`,
    ].join('\n'),

  welcome: (menu) => ['👋 *Seja bem-vindo(a)!*', '_Aqui eu faço figurinhas para você. Veja como:_', '', menu].join('\n'),

  online: ({ version, updated, changes }) =>
    [
      `🟢 *Darkness online*  ·  v${version}`,
      updated ? `_atualizado (${updated})_` : null,
      'Mande *!menu* para ver os comandos.',
      changes ? `\n🆕 *Novidades*\n${changes}` : null,
    ]
      .filter((l) => l !== null)
      .join('\n'),

  offline: (uptime) => `🔴 *Darkness offline*\n_ficou no ar por ${uptime}_`,
  updating: '🔄 *Atualizando…*\n_volto já!_',
  restarting: '🔄 *Reiniciando…*\n_volto já!_',

  syncStart: '📥 *Sincronizando mensagens antigas…*\n_Pedidos de quando eu estava fora do ar serão ignorados._',
  syncDone: (n) => `✅ *Sincronizado!*\n_${n} mensagens antigas ignoradas. Pode mandar seus pedidos._`,

  error: (cmd, reason) => `⚠️ *Falha ao criar figurinha*\n› comando: ${cmd}\n› motivo: ${reason}`,
  mainGroupSet: '📌 *Grupo principal definido.*\n_Os avisos do bot aparecerão aqui._',

  groupClosing: (openAt) => `🔒 *Grupo fechado por agora.*\n_Reabrimos às ${openAt}. Até lá! 🌙_`,
  groupOpened: (closeAt) => `🔓 *Grupo aberto!*\n_Bom te ver por aqui ☀️ Fechamos às ${closeAt}._\nMande *!menu* para ver os comandos.`,

  scheduleUsage: [
    '🕒 *Horário do grupo*',
    'Use: *!grupo <fechar> <abrir>*',
    'Exemplo: *!grupo 23:00 07:00*',
    'Para desativar: *!grupo off*',
    '_O bot precisa ser admin do grupo._',
  ].join('\n'),
  scheduleInfo: (close, open) =>
    `🕒 *Horário do grupo*\n› fecha às ${close}\n› abre às ${open}\n_Mudar: !grupo <fechar> <abrir> · desligar: !grupo off_`,
  scheduleSet: (close, open) => `🕒 *Horário definido!*\n› fecha às ${close}\n› abre às ${open}\n_Todos os dias._`,
  scheduleOff: '🕒 *Horário do grupo desativado.*',

  pong: (ms) => (ms === null ? '🏓 *Pong!*\n_sem medição do servidor_' : `🏓 *Pong!*  ${ms} ms`),

  status: (d) =>
    [
      '📊 *Status do Darkness*',
      `› Conexão: ${d.conn}`,
      `› Ativo há: ${d.uptime}`,
      `› Versão: v${d.version} (${d.commit})`,
      `› RAM do bot: ${d.rss} · livre: ${d.free}`,
      `› Fila: ${d.queued} · Pausado: ${d.paused ? 'sim' : 'não'}`,
      `› Hoje: ${d.today}`,
      `› Backup: ${d.backup}`,
      `› Recursos: ${d.recursos}`,
      `› Grupo principal: ${d.group}`,
      `› yt-dlp: ${d.ytdlp}`,
    ].join('\n'),

  adminMenu: [
    '🛡️ *ADMIN* (só o dono)',
    '▫️ *!atualizar* — procura atualização do bot e do yt-dlp',
    '▫️ *!reiniciar* — reinicia o bot',
    '▫️ *!pausar* / *!retomar* — pausa ou volta os pedidos',
    '▫️ *!ping* — latência com o WhatsApp',
    '▫️ *!status* — conexão, memória e fila',
    '▫️ *!grupo 23:00 07:00* — fecha e abre este grupo todo dia',
    '▫️ *!grupo off* — desativa o horário',
    '▫️ *!limite off* / *!limite on* — desliga ou liga o limite de cortes e áudios',
    '▫️ *!silencio on* / *!silencio off* — só reações, sem respostas de texto',
    '▫️ *!erros* — mostra os últimos erros',
    '▫️ *!fila on* / *!fila off* — guarda os pedidos se o bot reiniciar',
  ].join('\n'),

  consoleHelp: [
    '',
    'Comandos do console',
    '  grupo         define o último grupo que recebeu algo como principal',
    '  dono <número> define o dono (só ele usa os comandos de admin)',
    '  pausar        pausa os pedidos',
    '  retomar       volta a atender',
    '  reiniciar     reinicia o bot',
    '  atualizar     procura atualização do bot e do yt-dlp',
    '  ping          testa a conexão com o WhatsApp',
    '  status        conexão, memória e fila',
    '  cookies       define o arquivo de cookies (cookies <caminho>)',
    '  limite on/off  liga ou desliga o limite de cortes e áudios',
    '  backup        salva cópia em pasta (backup <pasta>) ou manda no WhatsApp (backup zap on)',
    '  menu          mostra o menu',
    '',
  ].join('\n'),
}
