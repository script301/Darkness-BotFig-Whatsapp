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
  menu: ({ version, uptime, owner = false }) =>
    [
      `✦ *DARKNESS*  ·  v${version}`,
      '',
      '*FIGURINHAS*',
      '  ▸ !s          foto ou vídeo',
      '  ▸ !sa         vídeo com som',
      '  ▸ !sf         figurinha + áudio à escolha',
      '  ▸ !re         reenvia a última com som',
      '',
      '*CORTES*',
      '  ▸ !corte      trecho sem som',
      '  ▸ !cortesa    trecho com som',
      '  ▸ !audio      só o áudio de um trecho',
      '  _YouTube, Instagram ou TikTok_',
      '',
      '*LEGENDAS*',
      '  ▸ !legenda    texto na figurinha',
      '  ▸ !legendasa  texto + som',
      '  ▸ !fontes     ver as fontes',
      '',
      '*OUTROS*',
      '  ▸ !pegaaudio  guardar o som de uma figurinha',
      '  ▸ !sync       ajustar o atraso do áudio',
      '  ▸ !h          como usar um comando',
      '  ▸ !menu       esta lista',
      '',
      ...(owner ? [
        '*DONO*',
        '  ▸ !q          qualidade (auto, alto, medio, low)',
        '  ▸ !alt        alerta de queda (ntfy)',
        '  ▸ !av         avisos de CPU/RAM no grupo on/off',
        '  ▸ !bkp        backup (pasta ou WhatsApp)',
        '  ▸ !ck         arquivo de cookies',
        '  ▸ !tz         fuso do bot',
        '  ▸ !hora       conferir o horário',
        '  ▸ !grupo      horário de fechar e abrir',
        '  ▸ !lim        limite de cortes on/off',
        '  ▸ !sil        modo silencioso on/off',
        '  ▸ !fila       fila persistente on/off',
        '  ▸ !erros      últimos erros',
        '  ▸ !pausar     pausar os pedidos',
        '  ▸ !retomar    voltar a atender',
        '  ▸ !reiniciar  reiniciar o bot',
        '  ▸ !atualizar  procurar atualização',
        '  ▸ !ping       testar conexão',
        '  ▸ !status     situação do bot',
        '  ▸ !admin      lista de admin',
        '',
      ] : []),
      '_Quer saber como usar? Digite o comando com -h, ex.: !sa -h_',
      '',
      `⏱️ Ativo há ${uptime}`,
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
    '▫️ *!av on* / *!av off* — avisos de CPU e memória no grupo principal',
    '▫️ *!qualidade* — áudio, imagem e duração das figurinhas (normal, baixa, mínima)',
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

  qualityInfo: (q) =>
    [
      '🎚️ *Qualidade das figurinhas*',
      '',
      `  ▸ Imagem    ${q.imagem}`,
      `  ▸ Áudio     ${q.audio}`,
      `  ▸ Duração   ${q.duracao}s`,
      '',
      '_auto: mantém os 8s e reduz a qualidade até caber_',
      '',
      '  !q imagem auto|alto|medio|low',
      '  !q audio auto|alto|medio|low',
      '  !q duracao 3 a 8',
      '  !q reset',
    ].join('\n'),

  qualityHelp: [
    '🎚️ *Use:*',
    '  !q imagem auto|alto|medio|low',
    '  !q audio auto|alto|medio|low',
    '  !q duracao 3 a 8',
    '  !q reset',
  ].join('\n'),
}
