import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  normalizeMessageContent,
} from '@whiskeysockets/baileys'
import * as B from '@whiskeysockets/baileys'
import pino from 'pino'
import webp from 'node-webpmux'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { writeFile, readFile, rm, mkdtemp, readdir, stat } from 'node:fs/promises'
import { readdirSync, mkdirSync, rmSync } from 'node:fs'
import { existsSync } from 'node:fs'
import { tmpdir, homedir, freemem, totalmem, cpus as osCpus } from 'node:os'
import { join, resolve } from 'node:path'
import { randomBytes, createCipheriv, createHash, createHmac, timingSafeEqual } from 'node:crypto'
import readline from 'node:readline/promises'
import rlSimple from 'node:readline'
import { readFileSync, writeFileSync } from 'node:fs'
import { T, R, KEYCAPS } from './texts.mjs'
import { bump, flushStats, statsToday, statsWeek } from './stats.mjs'
import { runBackup } from './backup.mjs'
import { startPanel } from './panel.mjs'
import { deviceInfo, cpuPercent } from './device.mjs'
import util from 'node:util'

const run = promisify(execFile)
const AUTHOR = 'scriptnza'
const PACK = 'scriptnza'
const MAX_STICKER_BYTES = 490_000
const STATE_FILE = './main-group.json'
const PENDING_TTL = 60 * 1000
const logger = pino({ level: 'silent' })

const noisy = /^(Closing session|Removing old closed session|Decrypted message with closed session|Closing open session|Migrating session|Session already)/
for (const m of ['info', 'warn', 'log']) {
  const orig = console[m].bind(console)
  console[m] = (...a) => (typeof a[0] === 'string' && noisy.test(a[0]) ? undefined : orig(...a))
}

const LOGBUF = []
const stripAnsi = (x) => x.replace(/\x1b\[[0-9;]*m/g, '')
for (const [m, lvl] of [['log', 'info'], ['info', 'info'], ['warn', 'warn'], ['error', 'error']]) {
  const orig = console[m].bind(console)
  console[m] = (...a) => {
    LOGBUF.push({ t: Date.now(), l: lvl, m: stripAnsi(util.format(...a)) })
    if (LOGBUF.length > 300) LOGBUF.shift()
    return orig(...a)
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toLocaleTimeString('pt-BR'), ...a)
const logErr = (...a) => console.error(new Date().toLocaleTimeString('pt-BR'), '❌', ...a)

let currentSock = null
let connState = 'idle'
let connSince = Date.now()
let lastPingOk = 0
let lastEventAt = Date.now()
let watchdogTimer = null
let wasOnlineBefore = false
let shuttingDown = false
let pairingNumber = ''
let currentPairingCode = ''
let credsState = null
let pairingResolve = null
let paused = false
let queued = 0
let schedulerTimer = null
let resWatchTimer = null
let lastOsCpu = null
const RES_LIMIT = 90
const RES_CONFIRM = { cpu: 1, ram: 12 }
const RES_COOLDOWN_MS = 30 * 60_000
const resState = { cpu: { count: 0, alertedAt: 0, active: false }, ram: { count: 0, alertedAt: 0, active: false } }

function cpuSampleNow() {
  let idle = 0
  let total = 0
  for (const c of osCpus()) {
    idle += c.times.idle
    total += c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq
  }
  const cur = { idle, total }
  if (!lastOsCpu) {
    lastOsCpu = cur
    return null
  }
  const dt = cur.total - lastOsCpu.total
  const di = cur.idle - lastOsCpu.idle
  lastOsCpu = cur
  return dt > 0 ? Math.round((1 - di / dt) * 100) : 0
}

async function recursosText() {
  const d = await deviceInfo()
  const cpu = d.cpuUsoPct === null || d.cpuUsoPct === undefined ? 'calculando' : `${d.cpuUsoPct}%`
  const parts = [`CPU ${cpu}`, `RAM ${d.ramUsoPct}% (${d.ramUsadaMB}/${d.ramTotalMB} MB)`]
  if (d.bateria && d.bateria.percent !== null) parts.push(`bateria ${d.bateria.percent}%${d.bateria.status ? ' ' + d.bateria.status : ''}`)
  if (d.bateria && d.bateria.tempC !== null && d.bateria.tempC !== undefined) parts.push(`temp ${d.bateria.tempC}°C`)
  return parts.join(' · ')
}

async function sendResourceAlert(kind, title, body) {
  if (config.hwAlerts === false) return
  if (connState === 'open') await notify(`${title}\n${body}`)
  await ntfy(title.replace(/[*_]/g, ''), body)
  log(`🚨 ${title.replace(/[*_]/g, '')} · ${body}`)
}

async function checkResources() {
  const cpu = cpuSampleNow()
  const ram = Math.round(((totalmem() - freemem()) / totalmem()) * 100)
  const values = { cpu, ram }
  const labels = { cpu: 'CPU', ram: 'Memória' }
  for (const k of ['cpu', 'ram']) {
    const v = values[k]
    if (v === null) continue
    const st = resState[k]
    if (v >= RES_LIMIT) {
      st.count++
      if (st.count >= RES_CONFIRM[k] && !st.active && Date.now() - st.alertedAt >= RES_COOLDOWN_MS) {
        st.active = true
        st.alertedAt = Date.now()
        const body = k === 'cpu'
          ? `Pode demorar um pouco para terminar o trabalho. Aviso quando normalizar.\n${await recursosText()}`
          : `Memória acima de ${RES_LIMIT}% há 2 minutos.\n${await recursosText()}`
        await sendResourceAlert(k, k === 'cpu' ? `⚠️ *Processador em alto uso (${v}%)*` : `⚠️ *Memória em alto uso (${v}%)*`, body)
      }
    } else {
      st.count = 0
      if (st.active && v < RES_LIMIT - 10) {
        st.active = false
        await sendResourceAlert(k, `✅ *${labels[k]} normalizou em ${v}%*`, await recursosText())
      }
    }
  }
}

function startResourceWatch() {
  clearInterval(resWatchTimer)
  cpuSampleNow()
  resWatchTimer = setInterval(() => checkResources().catch((e) => logErr('Monitor de recursos:', e.message)), 10_000)
}
let downSince = 0
let downAlerted = false
const DOWN_ALERT_MS = 5 * 60_000

async function ntfy(title, body) {
  if (!config.ntfyTopic) return
  try {
    await fetch(`https://ntfy.sh/${encodeURIComponent(config.ntfyTopic)}`, {
      method: 'POST',
      headers: { Title: title, Priority: 'high', Tags: 'warning' },
      body,
    })
  } catch (e) {
    logErr('Alerta (ntfy) não enviado (sem internet?):', e.message)
  }
}

function markDown() {
  if (!downSince) downSince = Date.now()
  setTimeout(() => {
    if (connState !== 'open' && downSince && !downAlerted) {
      downAlerted = true
      log('🚨 Bot fora do ar há 5 min. Enviando alerta.')
      ntfy('Darkness offline', 'O bot está sem conexão há 5 minutos.')
    }
  }, DOWN_ALERT_MS).unref()
}

async function markUp(sock) {
  if (!downSince) return
  const mins = Math.round((Date.now() - downSince) / 60_000)
  if (downAlerted) await ntfy('Darkness online', `O bot voltou depois de ${mins} min.`)
  if (mins >= 5) {
    const me = B.jidNormalizedUser(sock.user.id)
    await sock.sendMessage(me, { text: `🟢 *Darkness voltou* depois de ${mins} min fora do ar.` }).catch(() => {})
  }
  downSince = 0
  downAlerted = false
}

async function cleanupTemp() {
  const limit = Date.now() - 6 * 60 * 60_000
  let removed = 0
  for (const name of await readdir(tmpdir()).catch(() => [])) {
    if (!/^(dl|au|lg|dk)-/.test(name)) continue
    const p = join(tmpdir(), name)
    const st = await stat(p).catch(() => null)
    if (st && st.mtimeMs < limit) {
      await rm(p, { recursive: true, force: true }).catch(() => {})
      removed++
    }
  }
  if (removed) log(`🧹 Limpeza: ${removed} arquivo(s) temporário(s) antigo(s) removido(s)`)
}

function startCleanup() {
  cleanupTemp()
  pruneSounds()
  setInterval(cleanupTemp, DAY_MS).unref()
}
let backupTimer = null
let ytdlpCache = { v: null, at: 0 }
const DAY_MS_BACKUP = 24 * 60 * 60_000

function todayText() {
  const t = statsToday()
  return `${t.figurinha || 0} figurinhas · ${t.figurinha_som || 0} com som · ${t.corte || 0} cortes · ${t.audio || 0} áudios · ${t.erro || 0} erros`
}

function cachedYtdlp() {
  if (Date.now() - ytdlpCache.at > 10 * 60_000) {
    ytdlpCache.at = Date.now()
    ytdlpVersion().then((v) => { ytdlpCache.v = v || 'não instalado' })
  }
  return ytdlpCache.v || 'verificando…'
}

function backupLabel() {
  const parts = []
  if (config.backupPath) {
    const last = config.lastBackupAt ? new Date(config.lastBackupAt).toLocaleString('pt-BR') : 'nunca'
    parts.push(`${config.backupPath} (último: ${last})`)
  }
  if (config.backupZap) {
    const lastZ = config.lastZapBackupAt ? new Date(config.lastZapBackupAt).toLocaleString('pt-BR') : 'nunca'
    parts.push(`WhatsApp 1x/dia (último: ${lastZ})`)
  }
  return parts.length ? parts.join(' · ') : 'desligado'
}

async function backupNow(manual = false) {
  if (!config.backupPath) return false
  try {
    const r = await runBackup(config.backupPath)
    if (r.status === 'ok') {
      config.lastBackupAt = Date.now()
      saveConfig()
      log(`💾 Backup salvo em ${r.target}`)
      return true
    }
    if (manual) {
      log(r.status === 'sem-marcador'
        ? `💾 Pasta encontrada, mas falta o arquivo ${'.darkness-destino'} nela (crie um arquivo vazio com esse nome).`
        : `💾 Destino indisponível: ${config.backupPath}. Confira se o PC está ligado e a pasta compartilhada.`)
    }
  } catch (e) {
    logErr('Backup falhou:', e.message)
  }
  return false
}

function startBackupWatch() {
  clearInterval(backupTimer)
  const tick = () => {
    if (config.backupPath && Date.now() - (config.lastBackupAt || 0) >= DAY_MS_BACKUP) backupNow()
    if (config.backupZap && connState === 'open' && Date.now() - (config.lastZapBackupAt || 0) >= DAY_MS_BACKUP) sendBackupZap()
  }
  backupTimer = setInterval(tick, 30 * 60_000)
  tick()
}

async function makeArchive() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const name = `darkness-backup-${stamp}.tar.gz`
  const out = join(tmpdir(), `dk-${randomBytes(4).toString('hex')}.tar.gz`)
  const files = ['auth', 'config.json', 'main-group.json', 'stats.json'].filter((f) => existsSync(f))
  await run('tar', ['-czf', out, ...files], { timeout: 180_000 })
  try {
    return { name, buf: await readFile(out) }
  } finally {
    await rm(out, { force: true })
  }
}

async function sendBackupZap(manual = false) {
  if (!currentSock || connState !== 'open') {
    if (manual) log('💾 Sem conexão agora. Tente quando o bot estiver online.')
    return false
  }
  try {
    const { name, buf } = await makeArchive()
    const me = B.jidNormalizedUser(currentSock.user.id)
    await currentSock.sendMessage(me, {
      document: buf,
      mimetype: 'application/gzip',
      fileName: name,
      caption: `💾 Backup do Darkness · ${new Date().toLocaleString('pt-BR')}`,
    })
    config.lastZapBackupAt = Date.now()
    saveConfig()
    log(`💾 Backup enviado no seu WhatsApp (${(buf.length / 1048576).toFixed(2)} MB)`)
    return true
  } catch (e) {
    logErr('Backup no WhatsApp falhou:', e.stack || e.message)
    if (manual) log(`💾 Não consegui gerar/enviar o backup: ${e.message}`)
    return false
  }
}

function startPanelServer() {
  if (process.env.PANEL_OFF) return
  const host = process.env.PANEL_HOST || config.panelHost || '0.0.0.0'
  const port = Number(process.env.PANEL_PORT || config.panelPort || 8787)
  const onlyThisDevice = ['127.0.0.1', '::1', 'localhost'].includes(host)
  let token = ''
  if (!onlyThisDevice) {
    config.panelToken ||= randomBytes(4).toString('hex')
    saveConfig()
    token = config.panelToken
  }
  startPanel({
    host,
    port,
    token,
    log,
    logErr,
    getLogs: () => LOGBUF,
    getDevice: async () => {
      const d = await deviceInfo()
      d.cpuUsoPct = d.cpuUsoPct ?? cpuPercent()
      return d
    },
    getGroups: async () => {
      if (!currentSock) return []
      try {
        const map = await currentSock.groupFetchAllParticipating()
        return Object.values(map).map((g) => ({ jid: g.id, name: g.subject || g.id }))
      } catch {
        return []
      }
    },
    onAction: async (action, payload) => {
      switch (action) {
        case 'exec': return await handleConsoleCommand(payload?.value || payload?.cmd || '')
        case 'dono': return setOwner(payload?.value)
        case 'cookies': return setCookies(payload?.value)
        case 'grupo': return payload?.jid ? setMainGroupByJid(payload.jid) : setMainGroupFromLast()
        case 'numero':
        case 'pairingNumber': return await setPairingNumber(payload?.value)
        case 'pausar': return doPause()
        case 'retomar': return doResume()
        case 'reiniciar': return doRestart()
        case 'atualizar': return doUpdateCheck()
        case 'ping': return await doPing()
        case 'silencio': {
          config.silent = !!payload?.value
          saveConfig()
          log(config.silent ? '🤫 Modo silencioso ligado pelo painel' : '💬 Modo silencioso desligado pelo painel')
          return { ok: true, msg: config.silent ? 'Modo silencioso ativado' : 'Modo silencioso desativado' }
        }
        case 'fila': {
          config.persistQueue = !!payload?.value
          saveConfig()
          log(config.persistQueue ? '📋 Fila persistente ligada pelo painel' : '📋 Fila persistente desligada pelo painel')
          return { ok: true, msg: config.persistQueue ? 'Fila persistente ativada' : 'Fila persistente desativada' }
        }
        case 'avisos': {
          config.hwAlerts = !!payload?.value
          saveConfig()
          log(config.hwAlerts ? '🚨 Avisos de CPU/RAM ligados pelo painel' : '🔕 Avisos de CPU/RAM desligados pelo painel')
          return { ok: true, msg: config.hwAlerts ? 'Avisos de hardware ligados' : 'Avisos de hardware desligados' }
        }
        case 'limite': {
          config.noCutLimit = !payload?.value
          saveConfig()
          log(config.noCutLimit ? '🔓 Limite de cortes desativado pelo painel' : '🔒 Limite de cortes ativado pelo painel')
          return { ok: true, msg: config.noCutLimit ? 'Limite de cortes desativado' : 'Limite de cortes ativado' }
        }
        case 'privado': {
          config.privadoOnly = !!payload?.value
          saveConfig()
          log(config.privadoOnly ? '🔒 Modo privado ativado pelo painel' : '🔓 Modo privado desligado pelo painel')
          return { ok: true, msg: config.privadoOnly ? 'Modo privado ativado' : 'Modo privado desligado' }
        }
        case 'dailyMessage': {
          config.dailyMessage = payload?.value || ''
          saveConfig()
          log(config.dailyMessage ? '⏰ Mensagem automática diária configurada' : '⏰ Mensagem automática diária removida')
          return { ok: true, msg: config.dailyMessage ? 'Mensagem diária configurada' : 'Mensagem diária removida' }
        }
        case 'limparAuth': {
          log('🧹 Solicitação do painel web: Limpando pasta auth e reiniciando bot...')
          try {
            const authDir = './auth'
            rmSync(authDir, { recursive: true, force: true })
            mkdirSync(authDir, { recursive: true })
            pairingNumber = ''
            config.pairingNumber = ''
            currentPairingCode = ''
            saveConfig()
            log('✅ Pasta auth limpa com sucesso. Reiniciando bot em instantes...')
            setTimeout(() => {
              if (process.send) {
                process.send({ type: 'restart' })
              } else {
                try {
                  spawn(process.argv[0], process.argv.slice(1), {
                    detached: true,
                    stdio: 'inherit'
                  }).unref()
                } catch {}
                process.exit(0)
              }
            }, 600)
            return { ok: true, msg: 'Pasta auth limpa! Reiniciando bot...' }
          } catch (e) {
            logErr('Erro ao limpar pasta auth via painel:', e.message)
            return { ok: false, msg: `Erro ao limpar pasta: ${e.message}` }
          }
        }
        default: return { ok: false, msg: 'Ação desconhecida' }
      }
    },
    getStatus: async () => ({
      conn: connState,
      uptime: uptime(),
      version: VERSION,
      commit: process.env.BOT_COMMIT || 'sem git',
      ram: `${Math.round(process.memoryUsage().rss / 1048576)}MB`,
      free: `${Math.round(freemem() / 1048576)}MB`,
      queued,
      paused,
      group: mainGroup ? mainGroup.name : 'nenhum',
      ytdlp: cachedYtdlp(),
      backup: backupLabel(),
      ping: lastPingOk ? `${Math.round((Date.now() - lastPingOk) / 1000)}s atrás` : 'ainda não',
      stats: { today: statsToday(), week: statsWeek(7) },
      owner: config.owner ? `+${config.owner}` : '',
      cookies: cookiesPath() || '',
      pairingNumber: pairingNumber || config.pairingNumber || '',
      pairingCode: currentPairingCode || '',
      isRegistered: !!(credsState?.creds?.registered),
      mainGroupJid: mainGroup ? mainGroup.jid : '',
      update: await gitUpdateState(),
      config: {
        silent: !!config.silent,
        persistQueue: config.persistQueue !== false,
        hwAlerts: config.hwAlerts !== false,
        noCutLimit: !!config.noCutLimit,
        privadoOnly: !!config.privadoOnly,
        dailyMessage: config.dailyMessage || '',
      },
    }),
  })
}
const QUEUE_LIMIT = 10
const CUT_LIMIT = 3
const CUT_WINDOW_MS = 10 * 60_000
const DAY_MS = 24 * 60 * 60_000
const cutUsage = new Map()
const groupState = new Map()
const groupRetry = new Map()
const USER_COMMANDS = new Set(['!s', '!sa', '!sf', '!menu', '!re', '!corte', '!cortesa', '!audio', '!legenda', '!legendasa', '!fontes', '!pegaaudio', '!h', '!sync'])
const ALIAS = { '!av': '!avisos', '!q': '!qualidade', '!alt': '!alerta', '!bkp': '!backup', '!ck': '!cookies', '!lim': '!limite', '!sil': '!silencio' }
const ADMIN_COMMANDS = new Set(['!avisos', '!alerta', '!backup', '!cookies', '!tz', '!hora', '!atualizar', '!reiniciar', '!pausar', '!retomar', '!ping', '!status', '!grupo', '!admin', '!limite', '!silencio', '!erros', '!fila', '!qualidade'])
const ERROR_LOG = []
const QUEUE_FILE = './queue.json'
const pendingJobs = new Map()
let queueRestored = false
const JOB_MAX_AGE_S = 30 * 60

function encodeMsg(msg) {
  return JSON.stringify(msg, (k, v) => (v instanceof Uint8Array && !Buffer.isBuffer(v) ? { __u8: Buffer.from(v).toString('base64') } : v))
}
function decodeMsg(text) {
  return JSON.parse(text, (k, v) => {
    if (v && v.__u8) return Buffer.from(v.__u8, 'base64')
    if (v && v.type === 'Buffer' && Array.isArray(v.data)) return Buffer.from(v.data)
    return v
  })
}

function saveQueue() {
  if (config.persistQueue === false) return
  const jobs = [...pendingJobs.values()]
  if (!jobs.length) {
    try { rmSync(QUEUE_FILE, { force: true }) } catch {}
    return
  }
  try {
    writeFileSync(QUEUE_FILE, JSON.stringify(jobs.map((j) => ({ cmd: j.cmd, arg: j.arg, sender: j.sender, msg: j.msgText }))))
    log(`💾 ${jobs.length} pedido(s) da fila salvo(s) para depois do reinício`)
  } catch (e) {
    logErr('Não consegui salvar a fila:', e.message)
  }
}

async function restoreQueue(sock) {
  if (queueRestored) return
  queueRestored = true
  let saved = []
  try {
    saved = JSON.parse(readFileSync(QUEUE_FILE, 'utf8'))
    rmSync(QUEUE_FILE, { force: true })
  } catch {
    return
  }
  if (config.persistQueue === false || !saved.length) return
  log(`📋 Retomando ${saved.length} pedido(s) que estavam na fila`)
  for (const job of saved) {
    try {
      const msg = decodeMsg(job.msg)
      markNoticed(msg)
      const ts = Number(msg.messageTimestamp)
      if (ts && Date.now() / 1000 - ts > JOB_MAX_AGE_S) {
        log(`   descartado (muito antigo): ${job.cmd}`)
        continue
      }
      queued++
      enqueueJob(sock, msg, job.cmd, job.arg || '', job.sender)
    } catch (e) {
      logErr('Pedido da fila não pôde ser retomado:', e.message)
    }
  }
}

const VERSION = '2.11.2'
const PANEL_WIDTH = 44
const ART_TOP = [
  '█████ █████ ████  █████ ████  █████',
  '█     █     █   █   █   █   █   █  ',
  '█████ █     ████    █   ████    █  ',
  '    █ █     █  █    █   █       █  ',
  '█████ █████ █   █ █████ █       █  ',
]
const ART_BOTTOM = [
  '█   █ █████  ███ ',
  '██  █    █  █   █',
  '█ █ █   █   █████',
  '█  ██  █    █   █',
  '█   █ █████ █   █',
]

const paint = (n, t) => `\x1b[38;5;${n}m${t}\x1b[0m`
const bold = (t) => `\x1b[1m${t}\x1b[0m`
const dim = (t) => `\x1b[2m${t}\x1b[0m`
const strip = (t) => t.replace(/\x1b\[[0-9;]*m/g, '')
const clip = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t)
const edge = (l, r) => paint(240, l + '═'.repeat(PANEL_WIDTH - 2) + r)

function row(t = '', align = 'left') {
  const gap = Math.max(0, PANEL_WIDTH - 4 - strip(t).length)
  const left = align === 'center' ? Math.floor(gap / 2) : 0
  return `${paint(240, '║')} ${' '.repeat(left)}${t}${' '.repeat(gap - left)} ${paint(240, '║')}`
}

function printBanner() {
  console.clear()
  const gradTop = [51, 45, 39, 33, 27]
  const gradBottom = [213, 207, 201, 165, 129]
  const lines = [edge('╔', '╗'), row()]
  ART_TOP.forEach((l, i) => lines.push(row(paint(gradTop[i], l), 'center')))
  lines.push(row())
  ART_BOTTOM.forEach((l, i) => lines.push(row(paint(gradBottom[i], l), 'center')))
  lines.push(
    row(),
    row(dim('B O T   D E   F I G U R I N H A S'), 'center'),
    row(dim(`com áudio  •  v${VERSION}`), 'center'),
    row(),
    edge('╚', '╝')
  )
  console.log(lines.join('\n') + '\n')
}

function printStatus() {
  const number = (currentSock?.user?.id || '').split(':')[0].split('@')[0] || '?'
  const group = mainGroup ? clip(mainGroup.name, 28) : "nenhum (digite 'grupo')"
  const system = process.env.PREFIX?.includes('com.termux')
    ? 'Termux'
    : process.platform === 'win32' ? 'Windows' : process.platform
  const label = (t) => paint(244, t.padEnd(9))
  console.log([
    '',
    edge('╔', '╗'),
    row(bold(paint(46, '● ONLINE')) + dim('  conectado ao WhatsApp')),
    edge('╠', '╣'),
    row(`${label('Conta')} +${number}`),
    row(`${label('Grupo')} ${group}`),
    row(`${label('Sistema')} ${system} · Node ${process.versions.node}`),
    row(`${label('Versão')} ${process.env.BOT_COMMIT || 'sem git'}`),
    row(`${label('Dono')} ${config.owner ? '+' + config.owner : "não definido (dono <número>)"}`),
    row(`${label('Autor')} ${AUTHOR}`),
    edge('╠', '╣'),
    row(paint(244, 'No WhatsApp')),
    row('!s !sa !sf !re !corte !cortesa !menu'),
    row(paint(244, 'Admin (só o dono)')),
    row('!atualizar !reiniciar !pausar !retomar'),
    row('!ping !status !grupo !admin'),
    row(paint(244, 'No console')),
    row('grupo dono pausar retomar reiniciar'),
    row('atualizar ping status cookies menu ajuda'),
    edge('╚', '╝'),
    '',
  ].join('\n'))
}

async function checkTools() {
  let ok = true
  for (const tool of ['ffmpeg', 'ffprobe']) {
    try {
      await run(tool, ['-version'])
      console.log(`  ${paint(46, '✔')} ${tool}`)
    } catch {
      console.log(`  ${paint(196, '✘')} ${tool} não encontrado`)
      ok = false
    }
  }
  if (!ok) {
    console.log('\nInstale rodando install-termux.sh (Termux) ou install-windows.bat (Windows).')
    process.exit(1)
  }
  console.log()
}

const CONFIG_FILE = './config.json'
let config = {}
try {
  config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8'))
} catch {}
const saveConfig = () => writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2))
function cookiesPath() {
  const p = config.cookiesPath || './cookies.txt'
  return existsSync(p) ? resolve(p) : null
}

const digits = (jid) => String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '')

function learnOwnerLid(msg) {
  const pairs = [[msg.key.participant, msg.key.participantAlt], [msg.key.remoteJid, msg.key.remoteJidAlt]]
  for (const [a, b] of pairs) {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (x?.endsWith('@lid') && y && !y.endsWith('@lid') && digits(y) === config.owner && config.ownerLid !== digits(x)) {
        config.ownerLid = digits(x)
        saveConfig()
      }
    }
  }
}

function isOwner(msg) {
  if (msg.key.fromMe) return true
  if (!config.owner) return false
  const ids = [msg.key.participant, msg.key.participantAlt, msg.key.remoteJid, msg.key.remoteJidAlt].filter(Boolean)
  if (ids.some((j) => digits(j) === config.owner)) {
    learnOwnerLid(msg)
    return true
  }
  return !!config.ownerLid && ids.some((j) => digits(j) === config.ownerLid)
}

function cutAllowed(sender) {
  const now = Date.now()
  const usage = cutUsage.get(sender)
  if (!usage || now - usage.start >= CUT_WINDOW_MS) {
    cutUsage.set(sender, { start: now, count: 1 })
    if (cutUsage.size > 200) {
      for (const [k, u] of cutUsage) if (now - u.start >= CUT_WINDOW_MS) cutUsage.delete(k)
    }
    return true
  }
  if (usage.count >= CUT_LIMIT) return false
  usage.count++
  return true
}

const startedAt = Date.now()
const BOOT_TS = Math.floor(startedAt / 1000)
let mainGroup = null
let lastGroup = null
try {
  mainGroup = JSON.parse(readFileSync(STATE_FILE, 'utf8'))
} catch {}

const saveMainGroup = () => writeFileSync(STATE_FILE, JSON.stringify(mainGroup))

function uptime() {
  let s = Math.floor((Date.now() - startedAt) / 1000)
  const d = Math.floor(s / 86400); s %= 86400
  const h = Math.floor(s / 3600); s %= 3600
  const m = Math.floor(s / 60)
  return [d && `${d}d`, h && `${h}h`, `${m}min`].filter(Boolean).join(' ')
}

const DEFAULT_TZ = 'America/Sao_Paulo'
const tzName = () => config.tz || DEFAULT_TZ
function nowMinutes() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tzName(), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
  return Number(p.find((x) => x.type === 'hour').value) * 60 + Number(p.find((x) => x.type === 'minute').value)
}
function setTz(arg) {
  const z = String(arg || '').trim()
  if (!z) return `🕒 Fuso do bot: ${tzName()}. Use: !tz America/Sao_Paulo`
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: z })
  } catch {
    return `Fuso inválido: ${z}. Exemplo: America/Sao_Paulo`
  }
  config.tz = z
  saveConfig()
  return `🕒 Fuso definido: ${z}`
}
async function horaText() {
  const now = new Date()
  const local = new Intl.DateTimeFormat('pt-BR', { timeZone: tzName(), dateStyle: 'short', timeStyle: 'medium' }).format(now)
  const host = now.toLocaleString('pt-BR')
  let net = null
  try {
    const r = await fetch(`https://worldtimeapi.org/api/timezone/${tzName()}`, { signal: AbortSignal.timeout(5000) })
    net = new Date((await r.json()).datetime)
  } catch {}
  const lines = [
    '🕒 *Horário*',
    `› Fuso do bot: ${tzName()}`,
    `› Agora no bot: ${local}`,
    `› Relógio do aparelho: ${host} (${Intl.DateTimeFormat().resolvedOptions().timeZone})`,
  ]
  if (net && !isNaN(net)) {
    const diff = Math.round((now - net) / 60000)
    lines.push(Math.abs(diff) > 2
      ? `› Diferença com a internet: ${diff} min ⚠️ o relógio do aparelho está desajustado`
      : '› Relógio do aparelho certo ✅')
  } else {
    lines.push('› Não consegui checar a hora na internet.')
  }
  return lines.join('\n')
}

function menuText(owner = false) {
  return T.menu({ version: VERSION, uptime: uptime(), owner })
}

async function notify(text) {
  if (!currentSock?.user) return
  const target = mainGroup?.jid || B.jidNormalizedUser(currentSock.user.id)
  try {
    await currentSock.sendMessage(target, { text })
  } catch (e) {
    logErr('Falha ao enviar aviso no WhatsApp:', e.message)
  }
}
let lastErrNotify = 0
async function notifySelf(text) {
  if (!currentSock?.user) return
  try {
    await currentSock.sendMessage(B.jidNormalizedUser(currentSock.user.id), { text })
  } catch (e) {
    logErr('Aviso no seu chat falhou:', e.message)
  }
}

async function notifyError(cmd, e) {
  if (Date.now() - lastErrNotify < 30_000) return
  lastErrNotify = Date.now()
  const motivo = String(e?.message || e).split('\n')[0].slice(0, 100)
  await notifySelf(T.error(cmd, motivo))
}

const reactOnly = (sock, msg, emoji) =>
  sock.sendMessage(msg.key.remoteJid, { react: { text: emoji, key: msg.key } }).catch(() => {})

const SAY = {
  '⚠️': null,
  '❌': 'Não consegui fazer isso agora. Tente de novo.',
  '⛔': 'Você já tem um pedido em andamento ou atingiu um limite. Espere e tente de novo.',
  '🚫': 'A fila está cheia no momento. Tente de novo em alguns minutos.',
  '⏸️': 'O bot está pausado no momento.',
}
const react = (sock, msg, emoji, text) => {
  const body = text || SAY[emoji]
  if (!body) return Promise.resolve()
  return sock.sendMessage(msg.key.remoteJid, { text: body }, { quoted: msg }).catch(() => {})
}

const SOUND = Symbol.for('scriptnza.soundSticker')
const varint = (n) => {
  const b = []
  while (n > 127) { b.push((n & 127) | 128); n >>>= 7 }
  b.push(n)
  return Buffer.from(b)
}
const ld = (field, buf) => Buffer.concat([varint(field * 8 + 2), varint(buf.length), buf])

function buildWrapper(sticker, audio) {
  const stickerBytes = Buffer.concat([
    B.proto.Message.StickerMessage.encode(sticker).finish(),
    ld(26, B.proto.Message.AudioMessage.encode(audio).finish()),
  ])
  return ld(1, ld(26, stickerBytes))
}

function patchEncoder() {
  try {
    const M = B.proto.Message
    const orig = M.encode
    M.encode = function encode(message, writer) {
      const wrapper = message?.[SOUND]
      if (!wrapper) return orig.call(M, message, writer)
      const { stickerMessage: _x, ...rest } = message
      const out = orig.call(M, rest, writer)
      out.uint32(134 * 8 + 2).bytes(wrapper)
      return out
    }
    log('🔧 Patch do protobuf aplicado')
  } catch (e) {
    logErr('Falha ao aplicar patch do protobuf:', e.message)
  }
}

async function createStreamingSidecar(audio, mediaKey, fileEncSha256) {
  const { iv, cipherKey, macKey } = await B.getMediaKeys(Buffer.from(mediaKey), 'audio')
  if (!iv || !cipherKey || !macKey) throw new Error('Não consegui derivar as chaves do áudio')
  const cipher = createCipheriv('aes-256-cbc', cipherKey, iv)
  const enc = Buffer.concat([cipher.update(audio), cipher.final()])
  const mac = createHmac('sha256', macKey).update(iv).update(enc).digest().subarray(0, 10)
  const hash = createHash('sha256').update(enc).update(mac).digest()
  if (hash.length !== fileEncSha256.length || !timingSafeEqual(hash, Buffer.from(fileEncSha256))) {
    throw new Error('O áudio cifrado não confere com o que foi enviado')
  }
  const parts = []
  for (let start = 0; start < enc.length; start += 65536) {
    const prev = start === 0 ? iv : enc.subarray(start - 16, start)
    const chunk = enc.subarray(start, start + 65536)
    parts.push(createHmac('sha256', macKey).update(prev).update(chunk).digest().subarray(0, 10))
  }
  return Buffer.concat(parts)
}

async function audioSeconds(ogg) {
  const f = tmp('ogg')
  await writeFile(f, ogg)
  try {
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])
    return Math.max(1, Math.ceil(parseFloat(stdout) || 1))
  } catch (e) {
    logErr('ffprobe falhou, assumindo 1s:', e.message)
    return 1
  } finally {
    await rm(f, { force: true })
  }
}

const lastSound = new Map()

async function sendSoundSticker(sock, chat, webpBuf, oggBuf, isAnimated, storeOgg = oggBuf) {
  lastSound.set(chat, { webp: webpBuf, ogg: oggBuf, animated: isAnimated })
  if (lastSound.size > 30) lastSound.delete(lastSound.keys().next().value)
  if (!sock.user?.id) throw new Error('Socket ainda não autenticado')

  const opts = { upload: sock.waUploadToServer, mediaUploadTimeoutMs: 60_000, logger }
  const seconds = await audioSeconds(oggBuf)
  log(`⬆️  Subindo figurinha (${(webpBuf.length / 1024).toFixed(0)}KB) e áudio (${(oggBuf.length / 1024).toFixed(0)}KB, ${seconds}s)...`)
  const visual = await B.prepareWAMessageMedia({ sticker: webpBuf, isAnimated: true, width: 512, height: 512 }, opts)
  const sound = await B.prepareWAMessageMedia(
    { audio: oggBuf, mimetype: 'audio/ogg; codecs=opus', seconds }, opts
  )
  const audioMessage = sound.audioMessage
  if (!visual.stickerMessage?.mediaKey || !audioMessage?.mediaKey || !audioMessage.fileEncSha256) {
    throw new Error('Falha ao preparar as mídias (upload)')
  }
  audioMessage.streamingSidecar = await createStreamingSidecar(oggBuf, audioMessage.mediaKey, audioMessage.fileEncSha256)
  log(`🔐 sidecar gerado (${audioMessage.streamingSidecar.length} bytes)`)

  const message = B.generateWAMessageFromContent(chat, visual, { userJid: sock.user.id })
  const content = message.message
  if (!content?.stickerMessage || !message.key?.id) throw new Error('Falha ao montar a mensagem')
  content.stickerMessage.isAnimated = true
  content[SOUND] = buildWrapper(content.stickerMessage, audioMessage)

  log(`📤 Enviando figurinha com áudio (id ${message.key.id})`)
  await sock.relayMessage(chat, content, { messageId: message.key.id })
  saveSound(message.key.id, storeOgg, webpBuf).catch((e) => logErr('Não salvei o áudio da figurinha:', e.message))
  bump('figurinha_som')
  log('✅ Figurinha com áudio enviada')
  return message.key.id
}

const tmp = (ext) => join(tmpdir(), `${randomBytes(6).toString('hex')}.${ext}`)

const QUALITY_DEFAULT = { audio: 'auto', imagem: 'auto', duracao: 8 }
const AUDIO_BITRATE = { alto: '48k', auto: '48k', medio: '24k', low: '12k' }
const MODE_ALIAS = { normal: 'alto', baixa: 'medio', minima: 'low' }
function qualityCfg() {
  const q = { ...QUALITY_DEFAULT, ...(config.quality || {}) }
  q.audio = MODE_ALIAS[q.audio] || q.audio
  q.imagem = MODE_ALIAS[q.imagem] || q.imagem
  return q
}
const audioBitrate = () => AUDIO_BITRATE[qualityCfg().audio] || '48k'
const maxDur = () => Math.min(8, Math.max(3, Number(qualityCfg().duracao) || 8))

function pickLadder(isVideo) {
  if (!isVideo) return [{ q: 70, fps: 15, t: 0 }, { q: 40, fps: 15, t: 0 }]
  const mode = qualityCfg().imagem
  const base = mode === 'low'
    ? [
        { q: 20, fps: 10, t: 8, sz: 320 }, { q: 12, fps: 8, t: 8, sz: 256 },
        { q: 6, fps: 8, t: 6, sz: 224 }, { q: 2, fps: 6, t: 4, sz: 192 },
      ]
    : mode === 'medio'
      ? [
          { q: 35, fps: 12, t: 8 }, { q: 25, fps: 12, t: 8, sz: 384 },
          { q: 15, fps: 10, t: 8, sz: 384 }, { q: 10, fps: 8, t: 6, sz: 320 },
          { q: 5, fps: 8, t: 4, sz: 256 },
        ]
      : mode === 'alto'
        ? [
            { q: 50, fps: 12, t: 8 }, { q: 35, fps: 12, t: 8 }, { q: 25, fps: 12, t: 8 },
            { q: 20, fps: 10, t: 6 }, { q: 15, fps: 10, t: 5 }, { q: 10, fps: 8, t: 4 },
            { q: 10, fps: 8, t: 4, sz: 384 }, { q: 5, fps: 6, t: 3, sz: 320 }, { q: 5, fps: 5, t: 2, sz: 256 },
          ]
        : [
            { q: 50, fps: 12, t: 8 }, { q: 35, fps: 12, t: 8 }, { q: 25, fps: 12, t: 8 },
            { q: 20, fps: 10, t: 8, sz: 384 }, { q: 15, fps: 10, t: 8, sz: 384 }, { q: 10, fps: 8, t: 8, sz: 320 },
            { q: 6, fps: 8, t: 8, sz: 256 }, { q: 3, fps: 6, t: 8, sz: 224 }, { q: 2, fps: 6, t: 8, sz: 192 },
            { q: 2, fps: 6, t: 6, sz: 192 }, { q: 2, fps: 6, t: 4, sz: 192 },
          ]
  const cap = maxDur()
  return base.map((r) => ({ ...r, t: Math.min(r.t, cap) }))
}

async function toWebp(buffer, isVideo, overlay = '') {
  const inp = tmp(isVideo ? 'mp4' : 'jpg')
  const out = tmp('webp')
  await writeFile(inp, buffer)
  const ladder = pickLadder(isVideo)
  try {
    let result
    for (let i = 0; i < ladder.length; i++) {
      const { q, fps, t, sz = 512 } = ladder[i]
      const vf =
        `fps=${fps},scale=${sz}:${sz}:force_original_aspect_ratio=increase,` +
        `crop=${sz}:${sz},setsar=1,${overlay ? overlay + ',' : ''}format=yuva420p`
      const args = ['-y', '-i', inp, '-vf', vf, '-an', '-vcodec', 'libwebp',
        '-lossless', '0', '-q:v', String(q), '-compression_level', i >= 2 ? '6' : '4',
        '-loop', '0', '-preset', 'default']
      if (isVideo) args.push('-t', String(t))
      else args.push('-frames:v', '1')
      args.push(out)
      log(`🎞️  ffmpeg webp (q${q}, ${fps}fps${t ? `, ${t}s` : ''})...`)
      await run('ffmpeg', args)
      result = await readFile(out)
      log(`   → ${(result.length / 1024).toFixed(0)}KB`)
      if (result.length <= MAX_STICKER_BYTES) {
        result.stickerSeconds = t
        return result
      }
      if (result.length > MAX_STICKER_BYTES * 1.6 && i < ladder.length - 2) i++
    }
    throw new Error('GRANDE_DEMAIS')
  } finally {
    await rm(inp, { force: true })
    await rm(out, { force: true })
  }
}

async function volume(file) {
  try {
    const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'])
    const max = stderr.match(/max_volume:\s*(-?[\d.]+) dB/)
    const mean = stderr.match(/mean_volume:\s*(-?[\d.]+) dB/)
    return { max: max ? parseFloat(max[1]) : null, mean: mean ? parseFloat(mean[1]) : null }
  } catch {
    return { max: null, mean: null }
  }
}

async function probeAudio(file) {
  try {
    const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'a:0',
      '-show_entries', 'stream=codec_name,sample_rate,channels,start_time,duration',
      '-of', 'default=nw=1', file])
    const o = {}
    for (const line of stdout.split('\n')) {
      const [k, v] = line.split('=')
      if (k && v !== undefined) o[k.trim()] = v.trim()
    }
    return o
  } catch {
    return {}
  }
}

async function toOgg(buffer, maxSeconds) {
  const inp = tmp('bin')
  const out = tmp('ogg')
  await writeFile(inp, buffer)
  try {
    const info = await probeAudio(inp)
    log(`🔎 áudio de origem: ${info.codec_name || '?'} ${info.sample_rate || '?'}Hz ${info.channels || '?'}ch, início ${info.start_time || '?'}s, duração ${info.duration || '?'}s`)
    const srcDur = parseFloat(info.duration)
    const useDur = Math.min(maxSeconds, Number.isFinite(srcDur) && srcDur > 0 ? srcDur : maxSeconds)
    const af = `aresample=48000:async=1:first_pts=0,afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, useDur - 0.12).toFixed(2)}:d=0.12`
    log(`🎵 ffmpeg áudio → ogg/opus (${useDur.toFixed(1)}s)...`)
    await run('ffmpeg', ['-y', '-i', inp, '-vn', '-map', '0:a:0', '-t', String(maxSeconds), '-af', af,
      '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', audioBitrate(), '-f', 'ogg', out])
    const buf = await readFile(out)
    if (buf.length < 200) throw new Error('SEM_AUDIO')
    const vol = await volume(out)
    log(`   → ${(buf.length / 1024).toFixed(0)}KB, volume: pico ${vol.max} dB, média ${vol.mean} dB`)
    if (vol.max !== null && vol.max <= -70) throw new Error('AUDIO_MUDO')
    return buf
  } catch (e) {
    throw new Error('SEM_AUDIO')
  } finally {
    await rm(inp, { force: true })
    await rm(out, { force: true })
  }
}

async function addMeta(webpBuf) {
  const img = new webp.Image()
  await img.load(webpBuf)
  const json = Buffer.from(
    JSON.stringify({
      'sticker-pack-id': randomBytes(16).toString('hex'),
      'sticker-pack-name': PACK,
      'sticker-pack-publisher': AUTHOR,
      emojis: ['🎵'],
    }),
    'utf8'
  )
  const head = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ])
  const exif = Buffer.concat([head, json])
  exif.writeUIntLE(json.length, 14, 4)
  img.exif = exif
  return await img.save(null)
}

async function makeSticker(buffer, isVideo, overlay = '') {
  const w = await toWebp(buffer, isVideo, overlay)
  const out = await addMeta(w)
  out.stickerSeconds = w.stickerSeconds
  return out
}

function getText(m) {
  return (
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.imageMessage?.caption ||
    m?.videoMessage?.caption ||
    ''
  ).trim()
}

function findMedia(msg) {
  const m = normalizeMessageContent(msg.message)
  const kinds = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage']
  for (const k of kinds) if (m?.[k]) return { msg, kind: k, content: m[k] }
  const ctx = m?.extendedTextMessage?.contextInfo
  const q = ctx?.quotedMessage && normalizeMessageContent(ctx.quotedMessage)
  if (q) {
    for (const k of kinds) {
      if (q[k]) {
        return {
          msg: {
            key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant },
            message: ctx.quotedMessage,
          },
          kind: k,
          content: q[k],
        }
      }
    }
  }
  const stanza = ctx?.stanzaId
  if (stanza && existsSync(join(SOUND_DIR, `${stanza}.webp`))) {
    return {
      msg: { key: { remoteJid: msg.key.remoteJid, id: stanza, participant: ctx.participant }, message: null },
      kind: 'stickerMessage',
      content: { isAnimated: true },
      local: join(SOUND_DIR, `${stanza}.webp`),
    }
  }
  return null
}

async function loadMedia(sock, media) {
  if (media.local) return readFile(media.local)
  return downloadMediaMessage(media.msg, 'buffer', {}, { logger, reuploadRequest: sock.updateMediaMessage })
}

const pending = new Map()
const chatKeys = (msg) => [msg.key.remoteJid, msg.key.remoteJidAlt].filter(Boolean)

function getSlot(keys) {
  for (const k of keys) {
    const s = pending.get(k)
    if (s && Date.now() - s.ts < PENDING_TTL) return s
  }
  return { ts: Date.now() }
}
function saveSlot(keys, slot) {
  slot.ts = Date.now()
  for (const k of keys) pending.set(k, slot)
}
function clearSlot(keys) {
  for (const k of keys) pending.delete(k)
}

let chain = Promise.resolve()
const enqueue = (fn) => {
  chain = chain.then(fn).catch((e) => logErr('Fila:', e.stack || e.message))
}
const recentVideos = new Map()
const YTDLP = process.env.YTDLP_BIN || 'yt-dlp'
const MAX_CLIP = 8
const MAX_CLIP_AUDIO = 60
const SUPPORTED = /^(https?:\/\/)?((www|m|vm|vt)\.)?(youtube\.com|youtu\.be|instagram\.com|tiktok\.com)\//i

function parseTime(t) {
  if (!t) return null
  const s = t.replace(',', '.').trim()
  if (/^\d+$/.test(s)) return Number(s) * 60
  const m = s.match(/^(\d+)[.:](\d{1,2}(?:\.\d+)?)$/)
  if (m) return Number(m[1]) * 60 + Number(m[2])
  return null
}

const fmtSec = (sec) => {
  const m = Math.floor(sec / 60)
  return `${String(m).padStart(2, '0')}:${(sec - m * 60).toFixed(2).padStart(5, '0')}`
}

async function downloadSection(url, start, end) {
  const dir = await mkdtemp(join(tmpdir(), 'dl-'))
  try {
    await run(YTDLP, [
      '--no-playlist', '--no-warnings', '--no-part',
      '-f', 'bv*[height<=480]+ba/b[height<=480]/b',
      '--merge-output-format', 'mp4',
      '--download-sections', `*${start.toFixed(2)}-${end.toFixed(2)}`,
      '--force-keyframes-at-cuts',
      ...(cookiesPath() ? ['--cookies', cookiesPath()] : []),
      '-o', join(dir, 'clip.%(ext)s'),
      url,
    ], { timeout: 420_000, maxBuffer: 10 * 1024 * 1024 })
    const file = (await readdir(dir)).find((n) => n.startsWith('clip.'))
    if (!file) throw new Error('DOWNLOAD_VAZIO')
    return { buf: await readFile(join(dir, file)), dir }
  } catch (e) {
    await rm(dir, { recursive: true, force: true })
    throw e
  }
}
const busy = new Set()
const lastDailySent = new Map()
function enqueueJob(sock, msg, cmd, arg, senderOverride) {
  const sender = senderOverride || msg.key.participant || msg.key.remoteJid
  const key = `${msg.key.remoteJid}|${msg.key.id}`
  const isLocked = LOCKED_COMMANDS.has(cmd)
  if (isLocked) busy.add(sender)
  let msgText = null
  try { msgText = encodeMsg(msg) } catch {}
  if (msgText) pendingJobs.set(key, { cmd, arg, sender, msgText })
  enqueue(async () => {
    try {
      await handle(sock, msg, cmd, arg)
    } finally {
      queued--
      if (isLocked) busy.delete(sender)
      pendingJobs.delete(key)
    }
  })
}
const LOCKED_COMMANDS = new Set(['!s', '!sa', '!legenda', '!legendasa'])
const seen = new Set()
function isDuplicate(msg) {
  const id = `${msg.key.remoteJid}:${msg.key.id}`
  if (seen.has(id)) return true
  seen.add(id)
  if (seen.size > 500) seen.delete(seen.values().next().value)
  return false
}

const SOUND_DIR = './sounds'
const SOUND_KEEP_MS = 7 * DAY_MS
async function saveSound(id, ogg, webp) {
  mkdirSync(SOUND_DIR, { recursive: true })
  await writeFile(join(SOUND_DIR, `${id}.ogg`), ogg)
  if (webp) await writeFile(join(SOUND_DIR, `${id}.webp`), webp)
}
async function soundFor(id) {
  if (!id) return null
  try {
    return await readFile(join(SOUND_DIR, `${id}.ogg`))
  } catch {
    return null
  }
}
async function pruneSounds() {
  const limit = Date.now() - SOUND_KEEP_MS
  for (const name of await readdir(SOUND_DIR).catch(() => [])) {
    const p = join(SOUND_DIR, name)
    const st = await stat(p).catch(() => null)
    if (st && st.mtimeMs < limit) await rm(p, { force: true }).catch(() => {})
  }
}

const ACK = 'Beleza, tô fazendo aqui. Aguarda aí 🙂'
const noticed = new Set()
const pausedNotice = new Map()
const noticeKey = (msg) => `${msg.key.remoteJid}|${msg.key.id}`
function markNoticed(msg) {
  noticed.add(noticeKey(msg))
  if (noticed.size > 500) noticed.delete(noticed.values().next().value)
}
function ackOnce(sock, msg) {
  if (noticed.has(noticeKey(msg))) return Promise.resolve()
  markNoticed(msg)
  return react(sock, msg, '', ACK)
}
const ACK_CMDS = new Set(['!s', '!sa', '!legenda', '!legendasa'])
const SYNC_MAX_MS = 2000

const HELP = {
  '!h': 'Comando !h: explica como usar outro comando.\nEx.: !h sf\nSem nada depois, mostra a lista de comandos.',
  '!s': 'Comando !s: transforma foto ou vídeo em figurinha. Marque ou responda a mídia com !s.',
  '!sa': 'Comando !sa: transforma um vídeo com som em figurinha com o som dele. Marque o vídeo com !sa.',
  '!sf': 'Comando !sf: monta uma figurinha com o áudio que você escolher.\n1) Marque a imagem com !sf.\n2) Marque o áudio com !sf (ou um vídeo com !sf som).\nA ordem tanto faz, mas você tem 1 minuto entre as duas.',
  '!re': 'Comando !re: reenvia a última figurinha com som desta conversa, se ela chegou sem som.',
  '!corte': 'Comando !corte: figurinha sem som de um trecho de YouTube, Instagram ou TikTok.\nEx.: !corte <link> 2.05 2.25 (ou !corte <link> 2 para os 8s antes do minuto 2). Limite: 3 a cada 10 min.',
  '!cortesa': 'Comando !cortesa: igual ao !corte, mas com o som do trecho.\nEx.: !cortesa <link> 2.05 2.25. Limite: 3 a cada 10 min.',
  '!audio': 'Comando !audio: envia só o áudio de um trecho de link (até 60s) e deixa guardado para o !sf por 1 minuto.\nEx.: !audio <link> 1.10 1.25',
  '!legenda': 'Comando !legenda: escreve texto na figurinha. Marque a mídia com:\n!legenda [fonte] [top|center|bottom] [tamanho] texto\nPadrão: fonte 1, embaixo, tamanho 12. Use !fontes para ver as fontes.',
  '!legendasa': 'Comando !legendasa: igual ao !legenda, para um vídeo com som. A figurinha sai com o áudio do vídeo.',
  '!fontes': 'Comando !fontes: lista as fontes disponíveis para a legenda.',
  '!pegaaudio': 'Comando !pegaaudio: marque (responda) uma figurinha criada pelo bot com som.\nO áudio fica guardado por 1 minuto para o !sf.\nPara receber o áudio puro, use: !pegaaudio enviar',
  '!menu': 'Comando !menu: mostra a lista de comandos.',
  '!sync': 'Comando !sync: ajusta o atraso do áudio de uma figurinha criada pelo bot.\nMarque (responda) a figurinha com:\n!sync +200  (atrasa o áudio 200 ms)\n!sync -150  (adianta o áudio 150 ms)\nO valor vai de -2000 a +2000 ms. Cada ajuste parte do áudio original.',
}

const FONTS_DIR = './fonts'
const POS_MAP = { top: 'top', cima: 'top', center: 'center', centro: 'center', meio: 'center', bottom: 'bottom', baixo: 'bottom', embaixo: 'bottom' }

function listFonts() {
  try {
    return readdirSync(FONTS_DIR).filter((f) => /\.(ttf|otf)$/i.test(f)).sort()
  } catch {
    return []
  }
}

function fontsText() {
  const fonts = listFonts()
  if (!fonts.length) return '🔤 *Nenhuma fonte encontrada.*\nColoque arquivos .ttf ou .otf na pasta *fonts/* do bot.'
  return [
    '🔤 *Fontes disponíveis*',
    ...fonts.map((f, i) => `${i + 1}. ${f.replace(/\.(ttf|otf)$/i, '')}`),
    '',
    'Use: *!legenda <número> <top|center|bottom> <tamanho> <texto>*',
    '_Padrão: fonte 1 · embaixo · tamanho 12_',
  ].join('\n')
}

const ffPath = (p) => resolve(p).replace(/\\/g, '/').replace(/:/g, '\\:')

function overlayFilter(fontFile, textFile, pos, size = 12) {
  const y = pos === 'top' ? 'h*0.06' : pos === 'bottom' ? 'h-text_h-h*0.06' : '(h-text_h)/2'
  const fs = (0.09 * size / 12).toFixed(4)
  return `drawtext=fontfile='${ffPath(fontFile)}':textfile='${ffPath(textFile)}':fontsize=h*${fs}:fontcolor=white:borderw=4:bordercolor=black:line_spacing=6:x=(w-text_w)/2:y=${y}`
}

function wrapText(t, max = 16) {
  const words = t.replace(/\s+/g, ' ').trim().split(' ')
  const lines = []
  let cur = ''
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > max) {
      lines.push(cur)
      cur = w
    } else {
      cur = (cur + ' ' + w).trim()
    }
  }
  if (cur) lines.push(cur)
  return lines.join('\n')
}

function parseLegenda(raw) {
  const m = raw.match(/^!legenda(?:sa)?\s*(\d+)?\s*(top|cima|center|centro|meio|bottom|baixo|embaixo)?\s*(\d+)?\s*([\s\S]*)$/i)
  return {
    font: m && m[1] ? Number(m[1]) : 1,
    pos: POS_MAP[((m && m[2]) || 'bottom').toLowerCase()],
    size: m && m[3] ? Math.min(40, Math.max(4, Number(m[3]))) : 12,
    text: ((m && m[4]) || '').trim(),
  }
}

async function handleLegenda(sock, msg, chat, withSound) {
  const { font: fontNum, pos, size, text: textRaw } = parseLegenda(getText(normalizeMessageContent(msg.message)).trim())
  const media = findMedia(msg)
  const bad = !media || media.kind === 'audioMessage' || !textRaw || (withSound && media.kind !== 'videoMessage')
  if (bad) {
    log('   !legenda: falta mídia, texto ou (no !legendasa) um vídeo com som')
    await react(sock, msg, R.usage)
    return
  }
  const fonts = listFonts()
  const font = fonts[fontNum - 1]
  if (!font) {
    log(`   !legenda: fonte ${fontNum} não existe`)
    await react(sock, msg, '', `A fonte ${fontNum} não existe. Digite !fontes para ver a lista.`)
    return
  }
  await react(sock, msg, R.working)
  const dir = await mkdtemp(join(tmpdir(), 'lg-'))
  try {
    const textFile = join(dir, 'texto.txt')
    await writeFile(textFile, wrapText(textRaw), 'utf8')
    const overlay = overlayFilter(join(FONTS_DIR, font), textFile, pos, size)
    const buffer = await loadMedia(sock, media)
    const animated = media.kind === 'videoMessage' || (media.kind === 'stickerMessage' && !!media.content.isAnimated)
    const sticker = await makeSticker(buffer, animated, overlay)
    if (withSound) {
      const ogg = await toOgg(buffer, MAX_CLIP)
      await sendSoundSticker(sock, chat, sticker, ogg, true)
    } else {
      await sock.sendMessage(chat, { sticker })
      bump('figurinha')
    }
    log(`✅ Figurinha com legenda (${font}, ${pos}, tamanho ${size}${withSound ? ', com som' : ''})`)
    await react(sock, msg, R.done)
  } catch (e) {
    logErr('Erro na legenda:', e.stack || e.message)
    await replyError(sock, msg, chat, '!legenda', e, e.message === 'SEM_AUDIO' || e.message === 'AUDIO_MUDO' ? R.usage : R.error)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function handleAudio(sock, msg, chat) {
  const parts = getText(normalizeMessageContent(msg.message)).trim().split(/\s+/)
  const url = parts[1]
  let start = null
  let end = null
  if (parts.length === 2) { start = 0; end = 10 }
  else if (parts.length >= 4) { start = parseTime(parts[2]); end = parseTime(parts[3]) }
  else if (parts.length === 3) { end = parseTime(parts[2]); start = end === null ? null : Math.max(0, end - 10) }
  if (!url) return
  if (!SUPPORTED.test(url)) {
    await react(sock, msg, '', 'Esse link não é aceito. Use YouTube, Instagram ou TikTok.')
    return
  }
  if (start === null || end === null || end <= start) {
    await react(sock, msg, '', 'Tempo inválido. Exemplo: !audio <link> 1.10 1.25')
    return
  }
  if (end - start > MAX_CLIP_AUDIO) end = start + MAX_CLIP_AUDIO
  log(`🎧 !audio ${url} de ${fmtSec(start)} até ${fmtSec(end)}`)
  await ackOnce(sock, msg)
  await react(sock, msg, R.working)

  let dir = null
  try {
    dir = await mkdtemp(join(tmpdir(), 'au-'))
    await run(YTDLP, [
      '--no-playlist', '--no-warnings', '--no-part',
      '-x', '--audio-format', 'mp3', '--audio-quality', '5',
      '--download-sections', `*${start.toFixed(2)}-${end.toFixed(2)}`,
      '--force-keyframes-at-cuts',
      ...(cookiesPath() ? ['--cookies', cookiesPath()] : []),
      '-o', join(dir, 'audio.%(ext)s'),
      url,
    ], { timeout: 300_000, maxBuffer: 10 * 1024 * 1024 })
    const file = (await readdir(dir)).find((n) => n.startsWith('audio.'))
    if (!file) throw new Error('DOWNLOAD_VAZIO')
    const buf = await readFile(join(dir, file))
    await sock.sendMessage(chat, { audio: buf, mimetype: 'audio/mpeg' })
    bump('audio')
    const ogg = await toOgg(buf, 10).catch(() => null)
    if (ogg) {
      const keys = chatKeys(msg)
      const slot = getSlot(keys)
      slot.audio = { ogg }
      saveSlot(keys, slot)
      log('   áudio guardado para o !sf (1 min)')
    }
    await react(sock, msg, R.done)
  } catch (e) {
    bump('erro')
    logErr('Erro no !audio:', e.stack || e.message)
    await replyError(sock, msg, chat, '!audio', e)
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true })
  }
}

function friendlyError(e, cmd) {
  const m = String(e?.message || e || '')
  if (e?.code === 'ENOENT' && /yt-dlp/i.test(String(e?.path || e?.cmd || m))) return 'o yt-dlp não está instalado no bot (rode o instalador ou pip install -U yt-dlp).'
  if (e?.code === 'ENOENT' && /ffmpeg|ffprobe/i.test(String(e?.path || m))) return 'o FFmpeg não foi encontrado no aparelho do bot.'
  if (m === 'SEM_AUDIO') return 'esse vídeo não tem trilha de áudio.'
  if (m === 'AUDIO_MUDO') return 'o áudio desse vídeo está mudo.'
  if (m === 'GRANDE_DEMAIS') return 'a figurinha ficou pesada demais mesmo com a menor qualidade. Tente um trecho mais curto ou mais simples.'
  if (m === 'DOWNLOAD_VAZIO') return 'o link não devolveu nenhum arquivo. Confira se o vídeo está público.'
  if (/Private|unavailable|not available|Sign in|login|age/i.test(m)) return 'o site não liberou esse vídeo (privado, removido, com restrição de idade ou pedindo login).'
  if (/timed? ?out|ETIMEDOUT|ECONNRESET|ENOTFOUND|network/i.test(m)) return 'falha de conexão com a internet durante o processo. Tente de novo.'
  if (/Upload|upload/i.test(m)) return 'falha ao enviar o arquivo para o WhatsApp. Tente de novo.'
  if (/mediaKey|directPath|sidecar|cifrado/i.test(m)) return 'o áudio não pôde ser preparado para a figurinha. Tente de novo.'
  return cmd === '!corte' || cmd === '!cortesa' || cmd === '!audio' ? 'não consegui baixar esse trecho. Confira o link e o tempo.' : 'deu um erro inesperado ao criar a figurinha. Tente de novo.'
}

async function replyError(sock, msg, chat, cmd, e) {
  const why = friendlyError(e, cmd)
  const who = (msg.key.participant || msg.key.remoteJid || '').split('@')[0]
  ERROR_LOG.push({ t: Date.now(), cmd, who, why })
  if (ERROR_LOG.length > 20) ERROR_LOG.shift()
  log(`   motivo: ${why}`)
  if (config.silent) return
  await sock.sendMessage(chat, { text: `⚠️ Não consegui fazer a figurinha: ${why}` }, { quoted: msg }).catch(() => {})
}

function errorsText() {
  if (!ERROR_LOG.length) return '✅ Nenhum erro registrado desde que o bot ligou.'
  const lines = ERROR_LOG.slice(-5).reverse().map((x) =>
    `• ${new Date(x.t).toLocaleTimeString('pt-BR')} · ${x.cmd} · ${x.who}
   ${x.why}`)
  return `🧾 *Últimos erros*
${lines.join('\n')}`
}

async function shiftOgg(ogg, ms) {
  const inp = tmp('ogg')
  const out = tmp('ogg')
  await writeFile(inp, ogg)
  try {
    const af = ms >= 0 ? `adelay=${ms}|${ms}` : `atrim=start=${(-ms / 1000).toFixed(3)},asetpts=PTS-STARTPTS`
    await run('ffmpeg', ['-y', '-i', inp, '-af', af, '-c:a', 'libopus', '-b:a', '48k', '-f', 'ogg', out], { timeout: 120_000 })
    return await readFile(out)
  } finally {
    await rm(inp, { force: true })
    await rm(out, { force: true })
  }
}

async function handleSync(sock, msg, chat, arg) {
  if (!arg) return
  const m = String(arg || '').match(/^([+-]?)(\d{1,4})$/)
  if (!m || Number(m[2]) > SYNC_MAX_MS) {
    await react(sock, msg, '', 'Valor inválido. Use !sync +200 (atrasa o áudio) ou !sync -150 (adianta), de -2000 a 2000.')
    return
  }
  const ms = (m[1] === '-' ? -1 : 1) * Number(m[2])
  const media = findMedia(msg)
  if (!media || media.kind !== 'stickerMessage') return
  const ogg = await soundFor(media.msg.key.id)
  if (!ogg) {
    await sock.sendMessage(chat, { text: 'Não achei o áudio dessa figurinha. O !sync só funciona com figurinhas criadas pelo bot.' }, { quoted: msg })
    return
  }
  await ackOnce(sock, msg)
  try {
    const webp = await loadMedia(sock, media)
    const shifted = await shiftOgg(ogg, ms)
    await sendSoundSticker(sock, chat, webp, shifted, true, ogg)
    log(`🎚️  Figurinha ajustada em ${ms} ms`)
  } catch (e) {
    logErr('Erro no !sync:', e.stack || e.message)
    await replyError(sock, msg, chat, '!sync', e)
  }
}

async function handleCut(sock, msg, chat, cmd) {
  const parts = getText(normalizeMessageContent(msg.message)).trim().split(/\s+/)
  const url = parts[1]
  if (!url) return
  if (!SUPPORTED.test(url)) {
    await react(sock, msg, '', 'Esse link não é aceito. Use YouTube, Instagram ou TikTok.')
    return
  }
  let start = null
  let end = null
  if (parts.length >= 4) {
    start = parseTime(parts[2])
    end = parseTime(parts[3])
  } else if (parts.length === 3) {
    end = parseTime(parts[2])
    if (end !== null) start = Math.max(0, end - MAX_CLIP)
  }
  if (start === null || end === null || end <= start) {
    await react(sock, msg, '', 'Tempo inválido. Exemplo: !corte <link> 2.05 2.25 (ou só o fim: !corte <link> 2).')
    return
  }
  let note = ''
  if (end - start > MAX_CLIP) {
    end = start + MAX_CLIP
    note = `\n(trecho cortado para ${MAX_CLIP}s, limite da figurinha)`
  }
  log(`✂️  ${cmd} ${url} de ${fmtSec(start)} até ${fmtSec(end)}`)
  await ackOnce(sock, msg)
  await react(sock, msg, '⏳')

  let dir = null
  try {
    const dl = await downloadSection(url, start, end)
    dir = dl.dir
    const sticker = await makeSticker(dl.buf, true)
    if (cmd === '!cortesa') {
      const ogg = await toOgg(dl.buf, Math.min(MAX_CLIP, end - start))
      await sendSoundSticker(sock, chat, sticker, ogg, true)
    } else {
      await sock.sendMessage(chat, { sticker })
    }
    bump('corte')
    log('✅ Corte enviado')
    await reactOnly(sock, msg, '✅')
    if (note) log(note.trim())
  } catch (e) {
    bump('erro')
    logErr('Erro no corte:', e.stack || e.message)
    await replyError(sock, msg, chat, cmd, e)
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true })
  }
}

async function handle(sock, msg, cmd, arg = '') {
  const chat = msg.key.remoteJid
  const who = (msg.key.participant || chat).split('@')[0]
  const where = chat.endsWith('@g.us') ? 'grupo' : 'privado'
  log(`📩 ${cmd} de ${who} (${where})`)

  if (cmd === '!corte' || cmd === '!cortesa') {
    await handleCut(sock, msg, chat, cmd)
    return
  }

  if (cmd === '!audio') {
    await handleAudio(sock, msg, chat)
    return
  }

  if ((arg === '-h' || arg === '--help') && HELP[cmd]) {
    await sock.sendMessage(chat, { text: HELP[cmd] }, { quoted: msg })
    return
  }

  if (cmd === '!h') {
    const name = arg ? (arg.startsWith('!') ? arg : '!' + arg) : ''
    if (!name) {
      await sock.sendMessage(chat, { text: menuText(isOwner(msg)) }, { quoted: msg })
      return
    }
    const help = HELP[name]
    await sock.sendMessage(chat, { text: help || `Não conheço o comando ${name}. Digite !menu para ver a lista.` }, { quoted: msg })
    return
  }

  if (cmd === '!sync') {
    await handleSync(sock, msg, chat, arg)
    return
  }

  if (cmd === '!pegaaudio') {
    const media = findMedia(msg)
    if (!media) {
      return
    }
    const ogg = await soundFor(media.msg.key.id)
    if (!ogg) {
      await react(sock, msg, '', 'Não achei áudio nessa figurinha. Só consigo pegar o som de figurinhas criadas por este bot, e precisa marcar (responder) a figurinha.')
      return
    }
    if (arg.toLowerCase() === 'enviar') {
      await sock.sendMessage(chat, { audio: ogg, mimetype: 'audio/ogg; codecs=opus' }, { quoted: msg })
      return
    }
    const keys = chatKeys(msg)
    const slot = getSlot(keys)
    slot.audio = { ogg }
    saveSlot(keys, slot)
    await react(sock, msg, '', 'Áudio guardado! Agora marque a figurinha, foto ou vídeo com !sf (em até 1 minuto).')
    return
  }

  if (cmd === '!fontes') {
    await sock.sendMessage(chat, { text: fontsText() })
    return
  }

  if (cmd === '!legenda' || cmd === '!legendasa') {
    await handleLegenda(sock, msg, chat, cmd === '!legendasa')
    return
  }

  if (cmd === '!menu') {
    await sock.sendMessage(chat, { text: menuText(isOwner(msg)) })
    return
  }

  if (cmd === '!re') {
    const l = lastSound.get(chat)
    if (!l) {
      await react(sock, msg, '', 'Não tenho nenhuma figurinha com som recente nesta conversa para reenviar.')
      return
    }
    try {
      await sendSoundSticker(sock, chat, l.webp, l.ogg, l.animated)
    } catch (e) {
      logErr('Erro no !re:', e.stack || e.message)
      await replyError(sock, msg, chat, '!re', e)
    }
    return
  }

  try {
    const media = findMedia(msg)
    if (!media) {
      const own = normalizeMessageContent(msg.message) || {}
      const quoted = own.extendedTextMessage?.contextInfo?.quotedMessage
      log(`   sem mídia reconhecida (própria: ${Object.keys(own).join(',') || '-'} | citada: ${quoted ? Object.keys(normalizeMessageContent(quoted) || quoted).join(',') || 'vazia' : 'não'})`)
      return
    }
    if (ACK_CMDS.has(cmd)) await ackOnce(sock, msg)
    log(`   mídia: ${media.kind}`)
    const buffer = await loadMedia(sock, media)
    log(`   baixada: ${(buffer.length / 1024).toFixed(0)}KB`)

    const isVideo = media.kind === 'videoMessage'
    const isAudio = media.kind === 'audioMessage'
    const isSticker = media.kind === 'stickerMessage'

    if (cmd === '!s') {
      if (isAudio || isSticker) {
        await react(sock, msg, '', 'O !s precisa de uma foto ou de um vídeo.')
        return
      }
      const sticker = await makeSticker(buffer, isVideo)
      await sock.sendMessage(chat, { sticker })
      bump('figurinha')
      log('✅ Figurinha normal enviada')
      await reactOnly(sock, msg, '✅')
      return
    }

    if (cmd === '!sa') {
      if (!isVideo) {
        await react(sock, msg, '', 'O !sa precisa de um vídeo com som.')
        return
      }
      let ogg
      try {
        ogg = await toOgg(buffer, maxDur())
      } catch {
        log('   vídeo sem áudio ou mudo')
        await react(sock, msg, '', 'Esse vídeo não tem áudio (ou está mudo). Use !s para fazer a figurinha sem som.')
        return
      }
      const sticker = await makeSticker(buffer, true)
      if (sticker.stickerSeconds && sticker.stickerSeconds < 8) {
        ogg = await toOgg(buffer, sticker.stickerSeconds).catch(() => ogg)
      }
      await sendSoundSticker(sock, chat, sticker, ogg, true)
      await reactOnly(sock, msg, '✅')
      return
    }

    if (cmd === '!sf') {
      const keys = chatKeys(msg)
      const slot = getSlot(keys)
      const asAudio = isAudio || (isVideo && ['som', 'audio', 'áudio'].includes(arg))
      if (asAudio) {
        try {
          slot.audio = { ogg: await toOgg(buffer, 10), src: buffer }
        } catch {
          log('   não achei áudio nisso')
          await react(sock, msg, '', 'Não achei áudio nisso. Marque um áudio ou um vídeo com som (!sf som).')
          return
        }
      } else if (isSticker) {
        slot.visual = { sticker: buffer, isVideo: !!media.content.isAnimated }
      } else {
        slot.visual = { buffer, isVideo }
      }
      saveSlot(keys, slot)

      if (!(slot.visual && slot.audio)) {
        log(`   guardado (${asAudio ? 'áudio' : 'imagem'}), aguardando ${asAudio ? 'figurinha/foto/vídeo' : 'áudio'}`)
        await react(sock, msg, '', asAudio
          ? 'Áudio guardado! Agora marque a figurinha, foto ou vídeo com !sf (em até 1 minuto).'
          : 'Imagem guardada! Agora marque o áudio com !sf (ou um vídeo com !sf som), em até 1 minuto.')
        return
      }

      clearSlot(keys)
      await ackOnce(sock, msg)
      const v = slot.visual
      const sticker = v.sticker
        ? await addMeta(v.sticker).catch(() => v.sticker)
        : await makeSticker(v.buffer, v.isVideo)
      let ogg = slot.audio.ogg
      if (v.isVideo && sticker.stickerSeconds && sticker.stickerSeconds < 10 && slot.audio.src) {
        ogg = await toOgg(slot.audio.src, sticker.stickerSeconds).catch(() => slot.audio.ogg)
      }
      await sendSoundSticker(sock, chat, sticker, ogg, v.isVideo)
      await reactOnly(sock, msg, '✅')
    }
  } catch (e) {
    bump('erro')
    logErr('Erro ao processar comando:', e.stack || e.message)
    const heavy = e.message === 'GRANDE_DEMAIS'
    if (!heavy && chat !== mainGroup?.jid) await notifyError(cmd, e)
    await replyError(sock, msg, chat, cmd, e, heavy ? '⚠️' : '❌')
  }
}

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])

const pingSock = (sock) =>
  withTimeout(
    sock.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', type: 'get', xmlns: 'w:p' }, content: [{ tag: 'ping', attrs: {} }] }),
    25_000
  )

async function pingServer() {
  const started = Date.now()
  try {
    await pingSock(currentSock)
    return Date.now() - started
  } catch {
    return null
  }
}

async function ytdlpVersion() {
  try {
    return (await run(YTDLP, ['--version'], { timeout: 30_000 })).stdout.trim()
  } catch {
    return null
  }
}

async function updateYtdlp() {
  const before = await ytdlpVersion()
  config.ytdlpCheckedAt = Date.now()
  saveConfig()
  if (!before) {
    log('ℹ️  yt-dlp não encontrado. Pulando a atualização dele.')
    return
  }
  log(`🔄 Verificando atualização do yt-dlp (atual ${before})...`)
  const onTermux = !!process.env.PREFIX?.includes('com.termux')
  if (onTermux) {
    await run('pkg', ['upgrade', '-y', 'yt-dlp'], { timeout: 300_000 }).catch((e) => logErr('pkg upgrade yt-dlp falhou:', e.message))
  } else try {
    await run(YTDLP, ['-U'], { timeout: 180_000 })
  } catch {
    const py = process.platform === 'win32' ? 'python' : 'python3'
    let ok = false
    for (const args of [
      ['-m', 'pip', 'install', '-U', '--break-system-packages', 'yt-dlp'],
      ['-m', 'pip', 'install', '-U', 'yt-dlp'],
    ]) {
      try {
        await run(py, args, { timeout: 300_000 })
        ok = true
        break
      } catch {}
    }
    if (!ok) {
      logErr('Não consegui atualizar o yt-dlp sozinho. Atualize manualmente (ex.: pip install -U yt-dlp).')
      return
    }
  }
  const after = await ytdlpVersion()
  log(after && after !== before ? `✅ yt-dlp atualizado: ${before} → ${after}` : `✔ yt-dlp já está na versão mais recente (${after || before})`)
}

function scheduleYtdlp() {
  const wait = Math.max(60_000, (config.ytdlpCheckedAt || 0) + DAY_MS - Date.now())
  setTimeout(() => {
    updateYtdlp()
    setInterval(updateYtdlp, DAY_MS)
  }, wait)
}

function requestUpdate() {
  updateYtdlp()
  if (process.send) {
    process.send({ type: 'check-update' })
    return true
  }
  log('Inicie com npm start para atualizar o bot automaticamente.')
  return false
}

function parseHour(t) {
  const m = String(t || '').trim().toLowerCase().match(/^(\d{1,2})(?:[:h](\d{2})?)?$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2] || 0)
  return h > 23 || min > 59 ? null : h * 60 + min
}

const fmtHour = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`

function isClosedNow(close, open) {
  const now = nowMinutes()
  return close < open ? now >= close && now < open : now >= close || now < open
}

async function checkSchedules() {
  const sock = currentSock
  if (!sock || connState !== 'open') return
  for (const [jid, sch] of Object.entries(config.schedules || {})) {
    if (Date.now() < (groupRetry.get(jid) || 0)) continue
    const want = isClosedNow(parseHour(sch.close), parseHour(sch.open)) ? 'closed' : 'open'
    try {
      let state = groupState.get(jid)
      if (!state) {
        const meta = await sock.groupMetadata(jid)
        state = meta.announce ? 'closed' : 'open'
        groupState.set(jid, state)
      }
      if (state === want) continue
      if (want === 'closed') {
        await sock.sendMessage(jid, { text: T.groupClosing(sch.open) })
        await sock.groupSettingUpdate(jid, 'announcement')
      } else {
        await sock.groupSettingUpdate(jid, 'not_announcement')
        await sock.sendMessage(jid, { text: T.groupOpened(sch.close) })
      }
      groupState.set(jid, want)
      log(`${want === 'closed' ? '🔒 Grupo fechado' : '🔓 Grupo aberto'}: ${jid}`)
    } catch (e) {
      logErr(`Falha ao ${want === 'closed' ? 'fechar' : 'abrir'} o grupo ${jid} (o bot precisa ser admin): ${e.message}`)
      groupRetry.set(jid, Date.now() + 10 * 60_000)
    }
  }
}

function startScheduler() {
  if (Intl.DateTimeFormat().resolvedOptions().timeZone !== tzName()) log(`🕒 O aparelho está em ${Intl.DateTimeFormat().resolvedOptions().timeZone}; os horários do grupo usam ${tzName()}.`)
  clearInterval(schedulerTimer)
  schedulerTimer = setInterval(checkSchedules, 60_000)
  checkSchedules()
}

async function handleGroupSchedule(sock, msg, chat, args) {
  if (!chat.endsWith('@g.us')) {
    await react(sock, msg, R.usage)
    return
  }
  config.schedules ||= {}
  if (!args.length) {
    const sch = config.schedules[chat]
    await sock.sendMessage(chat, { text: sch ? T.scheduleInfo(sch.close, sch.open) : T.scheduleUsage })
    return
  }
  if (['off', 'desligar', 'remover'].includes(args[0])) {
    delete config.schedules[chat]
    groupState.delete(chat)
    saveConfig()
    await sock.sendMessage(chat, { text: T.scheduleOff })
    return
  }
  const close = parseHour(args[0])
  const open = parseHour(args[1])
  if (close === null || open === null || close === open) {
    await sock.sendMessage(chat, { text: T.scheduleUsage })
    return
  }
  config.schedules[chat] = { close: fmtHour(close), open: fmtHour(open) }
  groupState.delete(chat)
  groupRetry.delete(chat)
  saveConfig()
  await sock.sendMessage(chat, { text: T.scheduleSet(fmtHour(close), fmtHour(open)) })
  checkSchedules()
}

function setAlerta(arg) {
  const a = String(arg || '').trim()
  if (!a) return config.ntfyTopic ? `🚨 Alerta ligado (tópico: ${config.ntfyTopic})` : '🚨 Alerta desligado. Use: !alt <tópico-do-ntfy>'
  if (a.toLowerCase() === 'off') {
    delete config.ntfyTopic
    saveConfig()
    return '🚨 Alerta desligado'
  }
  config.ntfyTopic = a
  saveConfig()
  return `🚨 Alerta ligado. Assine o tópico "${a}" no app ntfy.`
}

async function backupCommand(arg) {
  const a = String(arg || '').trim().replace(/^["']|["']$/g, '')
  const low = a.toLowerCase()
  if (low.startsWith('zap')) {
    const opt = low.slice(3).trim()
    if (opt === 'off') {
      config.backupZap = false
      saveConfig()
      return '💾 Backup pelo WhatsApp desligado'
    }
    if (opt === 'on') {
      config.backupZap = true
      saveConfig()
    }
    const ok = await sendBackupZap(true)
    return ok ? '💾 Backup enviado no seu WhatsApp.' : '💾 Não consegui enviar o backup agora.'
  }
  if (low === 'off') {
    delete config.backupPath
    saveConfig()
    return '💾 Backup em pasta desligado'
  }
  if (a) {
    config.backupPath = resolve(a.replace(/^~(?=$|[\\/])/, homedir()))
    saveConfig()
  }
  if (!config.backupPath) return '💾 Sem destino. Use: !bkp <pasta> ou !bkp zap on'
  await backupNow(true)
  return `💾 Backup em pasta: ${config.backupPath} (confira o resultado no console).`
}

async function handleAdmin(sock, msg, cmd, text) {
  const chat = msg.key.remoteJid
  const args = text.split(/\s+/).slice(1)
  const rawArgs = getText(normalizeMessageContent(msg.message)).trim().split(/\s+/).slice(1)
  if (cmd === '!ping') {
    await sock.sendMessage(chat, { text: T.pong(await pingServer()) })
  } else if (cmd === '!status') {
    const mb = (n) => `${Math.round(n / 1048576)}MB`
    await sock.sendMessage(chat, {
      text: T.status({
        conn: connState,
        uptime: uptime(),
        version: VERSION,
        commit: process.env.BOT_COMMIT || 'sem git',
        rss: mb(process.memoryUsage().rss),
        free: mb(freemem()),
        queued,
        paused,
        group: mainGroup ? mainGroup.name : 'nenhum',
        ytdlp: (await ytdlpVersion()) || 'não instalado',
        today: todayText(),
        backup: backupLabel(),
        recursos: await recursosText(),
      }),
    })
  } else if (cmd === '!pausar') {
    paused = true
    log('⏸️  Bot pausado pelo dono')
    await react(sock, msg, '', 'Feito ✅')
  } else if (cmd === '!retomar') {
    paused = false
    log('▶️  Bot retomado pelo dono')
    await react(sock, msg, '', 'Feito ✅')
  } else if (cmd === '!atualizar') {
    await react(sock, msg, requestUpdate() ? R.done : R.usage)
  } else if (cmd === '!reiniciar') {
    if (!process.send) {
      log('Inicie com npm start para poder reiniciar sozinho.')
      await react(sock, msg, R.usage)
      return
    }
    await react(sock, msg, '', 'Feito ✅')
    process.send({ type: 'restart' })
  } else if (cmd === '!admin') {
    await sock.sendMessage(chat, { text: T.adminMenu })
  } else if (cmd === '!fila') {
    const opt = (args[0] || '').toLowerCase()
    if (opt === 'on' || opt === 'off') {
      config.persistQueue = opt === 'on'
      saveConfig()
      log(config.persistQueue ? '📋 Fila persistente ligada' : '📋 Fila persistente desligada')
      await react(sock, msg, '', 'Feito ✅')
    } else {
      await react(sock, msg, R.usage)
    }
  } else if (cmd === '!qualidade') {
    const parts = args.map((x) => x.toLowerCase())
    const [what, value] = parts
    const q = qualityCfg()
    const modes = { audio: ['alto', 'medio', 'low', 'auto'], imagem: ['alto', 'medio', 'low', 'auto'] }
    if (!what) {
      await sock.sendMessage(chat, { text: T.qualityInfo(q) }, { quoted: msg })
    } else if (what === 'reset') {
      delete config.quality
      saveConfig()
      await sock.sendMessage(chat, { text: T.qualityInfo(qualityCfg()) }, { quoted: msg })
    } else if ((what === 'audio' || what === 'imagem') && modes[what].includes(value)) {
      config.quality = { ...qualityCfg(), [what]: value }
      saveConfig()
      await sock.sendMessage(chat, { text: T.qualityInfo(qualityCfg()) }, { quoted: msg })
    } else if (what === 'duracao' && Number(value) >= 3 && Number(value) <= 8) {
      config.quality = { ...qualityCfg(), duracao: Number(value) }
      saveConfig()
      await sock.sendMessage(chat, { text: T.qualityInfo(qualityCfg()) }, { quoted: msg })
    } else {
      await sock.sendMessage(chat, { text: T.qualityHelp }, { quoted: msg })
    }
  } else if (cmd === '!avisos') {
    const opt = (args[0] || '').toLowerCase()
    if (opt === 'on' || opt === 'off') {
      config.hwAlerts = opt === 'on'
      saveConfig()
      log(config.hwAlerts ? '🚨 Avisos de CPU/RAM ligados' : '🔕 Avisos de CPU/RAM desligados')
    }
    await sock.sendMessage(chat, { text: `🚨 Avisos de CPU e memória: *${config.hwAlerts === false ? 'desligados' : 'ligados'}*.\nEles saem no grupo principal. Use !av on ou !av off.` }, { quoted: msg })
  } else if (cmd === '!cookies') {
    await sock.sendMessage(chat, { text: setCookies(rawArgs.join(' ')).msg }, { quoted: msg })
  } else if (cmd === '!alerta') {
    await sock.sendMessage(chat, { text: setAlerta(rawArgs.join(' ')) }, { quoted: msg })
  } else if (cmd === '!backup') {
    await sock.sendMessage(chat, { text: await backupCommand(rawArgs.join(' ')) }, { quoted: msg })
  } else if (cmd === '!tz') {
    await sock.sendMessage(chat, { text: setTz(rawArgs.join(' ')) }, { quoted: msg })
  } else if (cmd === '!hora') {
    await sock.sendMessage(chat, { text: await horaText() }, { quoted: msg })
  } else if (cmd === '!erros') {
    await sock.sendMessage(chat, { text: errorsText() })
  } else if (cmd === '!silencio') {
    const opt = (args[0] || '').toLowerCase()
    if (opt === 'on' || opt === 'off') {
      config.silent = opt === 'on'
      saveConfig()
      log(config.silent ? '🤫 Modo silencioso ligado (só reações)' : '💬 Modo silencioso desligado')
      await react(sock, msg, '', 'Feito ✅')
    } else {
      await react(sock, msg, R.usage)
    }
  } else if (cmd === '!limite') {
    const opt = (args[0] || '').toLowerCase()
    if (opt === 'off' || opt === 'on') {
      config.noCutLimit = opt === 'off'
      saveConfig()
      log(config.noCutLimit ? '🔓 Limite de cortes/áudios desativado' : '🔒 Limite de cortes/áudios ativado (3 a cada 10 min)')
      await react(sock, msg, '', 'Feito ✅')
    } else {
      await react(sock, msg, R.usage)
    }
  } else if (cmd === '!grupo') {
    await handleGroupSchedule(sock, msg, chat, args)
  }
}

function startWatchdog() {
  clearInterval(watchdogTimer)
  let failures = 0
  let ticks = 0
  let pingSupported
  watchdogTimer = setInterval(async () => {
    const sock = currentSock
    if (!sock || shuttingDown) return
    ticks++
    if (connState === 'connecting' && Date.now() - connSince > 90_000) {
      logErr('Conexão travada em "connecting" há mais de 90s. Reiniciando a conexão...')
      sock.end(new Error('watchdog: connecting travado'))
      return
    }
    if (connState !== 'open') return
    if (sock.ws?.isOpen === false) {
      logErr('O socket está fechado mas a conexão consta como aberta. Reiniciando a conexão...')
      sock.end(new Error('watchdog: socket fechado'))
      return
    }
    if (pingSupported === false) return
    try {
      await pingSock(sock)
      lastPingOk = Date.now()
      failures = 0
      pingSupported = true
    } catch (e) {
      if (pingSupported === undefined) {
        pingSupported = false
        log('ℹ️  Ping de verificação indisponível nesta versão. Vigiando só o estado da conexão.')
        return
      }
      failures++
      logErr(`Ping falhou (${failures}/2): ${e.message}`)
      if (failures >= 2) {
        failures = 0
        logErr('A conexão parece morta. Reiniciando a conexão...')
        sock.end(new Error('watchdog: ping sem resposta'))
      }
    }
    if (ticks % 30 === 0) log(`💓 Bot online · RAM livre ${Math.round(freemem() / 1048576)}MB`)
  }, 60_000)
}

function printHealth() {
  const mb = (n) => `${Math.round(n / 1048576)}MB`
  const ago = (t) => (t ? `${Math.round((Date.now() - t) / 1000)}s atrás` : 'nunca')
  console.log([
    '',
    `  Conexão       ${connState} (há ${Math.round((Date.now() - connSince) / 1000)}s)`,
    `  Último ping   ${ago(lastPingOk)}`,
    `  Último evento ${ago(lastEventAt)}`,
    `  Ativo há      ${uptime()}`,
    `  Fila          ${queued} · pausado: ${paused ? 'sim' : 'não'}`,
    `  RAM do bot    ${mb(process.memoryUsage().rss)} · livre no sistema ${mb(freemem())}`,
    '',
  ].join('\n'))
}

async function resolveVersion() {
  if (typeof B.fetchLatestWaWebVersion === 'function') {
    try {
      const r = await B.fetchLatestWaWebVersion({})
      if (r?.version && r.isLatest !== false) {
        log(`Versão do WhatsApp Web (ao vivo): ${r.version.join('.')}`)
        return r.version
      }
    } catch (e) {
      logErr('Não consegui buscar a versão ao vivo:', e.message)
    }
  }
  try {
    const r = await fetchLatestBaileysVersion()
    log(`Versão do WhatsApp Web (Baileys): ${r.version.join('.')}`)
    return r.version
  } catch (e) {
    logErr('Não consegui buscar a versão, usando a padrão:', e.message)
    return undefined
  }
}

async function start() {
  // Clean auth folder if it has 0 or 1 files (stale state from failed pairing)
  const authDir = './auth'
  let authFiles = []
  try {
    authFiles = await readdir(authDir).catch(() => [])
  } catch {
    // Directory doesn't exist yet, that's fine
  }

  if (authFiles.length <= 1) {
    log('🧹 Pasta auth com estado incompleto detectada. Limpando e reiniciando pareamento...')
    try {
      rmSync(authDir, { recursive: true, force: true })
      mkdirSync(authDir, { recursive: true })
    } catch (e) {
      logErr('Erro ao limpar pasta auth:', e.message)
    }
  }

  const { state, saveCreds } = await useMultiFileAuthState('./auth')
  credsState = state
  pairingNumber ||= config.pairingNumber || ''

  if (!state.creds.registered && !pairingNumber) {
    log('📱 WhatsApp aguardando pareamento! Configure seu número no console ou no Painel Web.')
    pairingNumber = await new Promise((resolve) => {
      pairingResolve = resolve
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
      rl.question('Seu número com DDI+DDD (ex: 5511999999999) [ou configure no Painel Web]: ').then((ans) => {
        rl.close()
        const n = (ans || '').replace(/\D/g, '')
        if (n) {
          setPairingNumber(n)
          resolve(n)
        }
      }).catch(() => {})
    })
  }

  const version = await resolveVersion()
  const sock = makeWASocket({
    ...(version ? { version } : {}),
    logger,
    auth: state,
    printQRInTerminal: false,
    browser: ['Ubuntu', 'Chrome', '22.04.4'],
  })
  currentSock = sock

  if (!state.creds.registered) {
    let requested = false
    sock.ev.on('connection.update', async ({ qr }) => {
      if (!qr || requested) return
      requested = true
      if (pairingNumber) {
        await requestPairingCodeForSock(sock, pairingNumber)
      }
    })
  }

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection) {
      connState = connection
      connSince = Date.now()
      log(`📶 Conexão: ${connection}`)
    }
    if (connection === 'open') {
      currentPairingCode = ''
      log('✅ Bot online!')
      markUp(sock)
      restoreQueue(sock)
      startWatchdog()
      await sleep(1500)
      if (!wasOnlineBefore) {
        wasOnlineBefore = true
        await notify(T.online({ version: VERSION, updated: process.env.BOT_UPDATED, changes: process.env.BOT_CHANGES }))
        printStatus()
        startConsole()
        startScheduler()
        scheduleYtdlp()
        startBackupWatch()
        startCleanup()
        startResourceWatch()
      }
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      logErr(`Conexão fechada (código ${code}): ${lastDisconnect?.error?.message}`)
      if (!shuttingDown) markDown()
      if (shuttingDown) return
      if (code === DisconnectReason.loggedOut) {
        log('Deslogado. Apague a pasta ./auth e rode de novo.')
      } else {
        log('🔄 Reconectando...')
        await sleep(2000)
        start()
      }
    }
  })

  let welcomeTimer = null
  sock.ev.on('group-participants.update', ({ id, participants, action }) => {
    try {
      if (action !== 'add' || !mainGroup || id !== mainGroup.jid) return
      const me = [sock.user?.id, sock.user?.lid].filter(Boolean).map((j) => B.jidNormalizedUser(j))
      const ids = (participants || []).map((p) => B.jidNormalizedUser(typeof p === 'string' ? p : p.id))
      if (ids.some((j) => me.includes(j))) return
      log(`👋 Novo membro em ${mainGroup.name}`)
      clearTimeout(welcomeTimer)
      welcomeTimer = setTimeout(() => {
        if (!config.silent) sock.sendMessage(id, { text: T.welcome(menuText()) }).catch((e) => logErr('Boas-vindas:', e.message))
      }, 3000)
    } catch (e) {
      logErr('Erro nas boas-vindas:', e.message)
    }
  })

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    lastEventAt = Date.now()
    if (type === 'append') {
      const old = messages.filter((m) => {
        const t = Number(m.messageTimestamp)
        return t && Date.now() / 1000 - t > 60
      })
      if (old.length) markSyncing(old.length)
    }
    for (const msg of messages) {
      try {
        if (!msg.message || !msg.key?.remoteJid) continue
        if (msg.key.remoteJid === 'status@broadcast') continue
        const ts = Number(msg.messageTimestamp)
        if (ts && (ts < BOOT_TS - 5 || Date.now() / 1000 - ts > 120)) continue
        if (msg.key.remoteJid.endsWith('@g.us')) {
          if (!mainGroup) lastGroup = { jid: msg.key.remoteJid }
        }
        const text = getText(normalizeMessageContent(msg.message)).toLowerCase()
        const cmd = ALIAS[text.split(/\s+/)[0]] || text.split(/\s+/)[0]
        const isAdminCmd = ADMIN_COMMANDS.has(cmd)
        if (!USER_COMMANDS.has(cmd) && !isAdminCmd) continue
        if (isDuplicate(msg)) continue
        const sender = msg.key.participant || msg.key.remoteJid
        const owner = isOwner(msg)
        const isPrivateChat = !msg.key.remoteJid.endsWith('@g.us')
        if (isPrivateChat && !owner && config.privadoOnly) {
          if (config.dailyMessage) {
            const todayStart = new Date()
            todayStart.setHours(0, 0, 0, 0)
            const todayKey = todayStart.getTime()
            const jid = msg.key.remoteJid
            const last = lastDailySent.get(jid)
            if (!last || last < todayKey) {
              lastDailySent.set(jid, todayKey)
              sock.sendMessage(jid, { text: config.dailyMessage }).then(() => {
                log(`⏰ mensagem diária enviada para ${jid.split('@')[0]}`)
              }).catch((e) => logErr('Erro ao enviar mensagem diária:', e.message))
              // descarta entradas de dias anteriores
              for (const [k, v] of lastDailySent) if (v < todayKey) lastDailySent.delete(k)
            }
          }
          log(`🔒 mensagem de ${sender.split('@')[0]} ignorada: privado só para o dono`)
          continue
        }
        if (isAdminCmd) {
          if (!owner) {
            log(`🔒 ${cmd} de ${sender.split('@')[0]} ignorado: não é o dono`)
            continue
          }
          log(`🛡️  ${cmd} (dono)`)
          handleAdmin(sock, msg, cmd, text).catch((e) => logErr('Erro no comando de admin:', e.stack || e.message))
          continue
        }
        const arg = text.split(/\s+/)[1] || ''
        const media = findMedia(msg)
        const direct = media?.msg === msg
        const raw = msg.message
        const assoc = raw.messageContextInfo?.messageAssociation
        const upgrade = !!(raw.associatedChildMessage || raw.editedMessage || assoc?.parentMessageKey)
        const details = media
          ? `${media.kind} ${media.content.seconds ?? '-'}s ${media.content.width ?? '?'}x${media.content.height ?? '?'}${direct ? '' : ' citada'}`
          : 'sem mídia'
        log(`📥 ${cmd} de ${sender.split('@')[0]} (id ${String(msg.key.id).slice(0, 8)}, ${type}, ${details}${assoc ? `, assoc=${assoc.associationType}` : ''}${raw.editedMessage ? ', editada' : ''})`)
        if (upgrade) {
          log('   ⏭️  ignorado: versão alternativa (HD) ou edição de outra mensagem')
          continue
        }
        if (direct && media.kind === 'videoMessage' && media.content.seconds && LOCKED_COMMANDS.has(cmd)) {
          const key = `${msg.key.remoteJid}|${sender}|${cmd}|${media.content.seconds}`
          const last = recentVideos.get(key)
          if (last && Date.now() - last < 60_000) {
            log('   ⏭️  ignorado: mesmo vídeo enviado de novo (provável versão HD)')
            continue
          }
          recentVideos.set(key, Date.now())
          if (recentVideos.size > 100) {
            for (const [k, t] of recentVideos) if (Date.now() - t > 300_000) recentVideos.delete(k)
          }
        }
        if (paused && !owner) {
          log('   ⏸️  ignorado: bot pausado')
          if (Date.now() - (pausedNotice.get(sender) || 0) > 5 * 60_000) {
            pausedNotice.set(sender, Date.now())
            react(sock, msg, R.paused)
          }
          continue
        }
        if (cmd === '!menu') {
          sock.sendMessage(msg.key.remoteJid, { text: menuText(owner) }).catch((e) => logErr('Menu:', e.message))
          continue
        }
        const locked = LOCKED_COMMANDS.has(cmd)
        const isCut = cmd === '!corte' || cmd === '!cortesa' || cmd === '!audio'
        if (isCut && !owner && !config.noCutLimit && !cutAllowed(sender)) {
          log(`   ⛔ limite de ${CUT_LIMIT} cortes a cada 10 min atingido por ${sender.split('@')[0]}`)
          react(sock, msg, R.limit, `Você usou os ${CUT_LIMIT} cortes deste período (10 min). Tente de novo mais tarde.`)
          continue
        }
        if (queued >= QUEUE_LIMIT) {
          log(`   🚫 fila cheia (${queued}/${QUEUE_LIMIT})`)
          react(sock, msg, R.full)
          continue
        }
        const valid = (media && (
          (cmd === '!s' && ['imageMessage', 'videoMessage'].includes(media.kind)) ||
          (cmd === '!sa' && media.kind === 'videoMessage') ||
          cmd === '!sf' ||
          cmd === '!legenda' || cmd === '!legendasa'
        )) || (isCut && SUPPORTED.test(text.split(/\s+/)[1] || ''))
        queued++
        const position = queued
        if (locked) busy.add(sender)
        if (position > 1) {
          markNoticed(msg)
          reactOnly(sock, msg, KEYCAPS[position] || '🔢')
          react(sock, msg, '', `Tá na fila (posição ${position}). Aguarde um pouco, já já sai.`)
        }
        enqueueJob(sock, msg, cmd, arg, sender)
      } catch (e) {
        logErr('Erro ao receber mensagem:', e.stack || e.message)
      }
    }
  })
}

let consoleStarted = false

function setOwner(numRaw) {
  const num = String(numRaw || '').replace(/\D/g, '')
  if (num.length < 10 || num.length > 15) return { ok: false, msg: 'Número inválido. Use DDI+DDD+número, ex.: 5511999999999' }
  config.owner = num
  delete config.ownerLid
  saveConfig()
  log(`👑 Dono definido: +${num}`)
  return { ok: true, msg: `Dono definido: +${num}` }
}

async function setPairingNumber(numRaw) {
  const num = String(numRaw || '').replace(/\D/g, '')
  if (num.length < 10 || num.length > 15) return { ok: false, msg: 'Número inválido. Use DDI+DDD+número, ex.: 5511999999999' }
  pairingNumber = num
  config.pairingNumber = num
  saveConfig()
  log(`📱 Número de pareamento WhatsApp configurado: +${num}`)
  if (pairingResolve) {
    pairingResolve(num)
    pairingResolve = null
  }
  let code = null
  if (currentSock && !credsState?.creds?.registered) {
    code = await requestPairingCodeForSock(currentSock, num).catch((e) => {
      logErr('Erro ao pedir código de pareamento:', e.message)
      return null
    })
  }
  return { ok: true, msg: `Número definido: +${num}. Solicitando código...`, code: code || currentPairingCode || '' }
}

async function requestPairingCodeForSock(sock, num) {
  if (!sock || !num) return false
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const code = await sock.requestPairingCode(num)
      currentPairingCode = code
      log(`\n🔑 CÓDIGO DE PAREAMENTO: ${code}\n`)
      log('WhatsApp > Aparelhos conectados > Conectar > "Conectar com número de telefone" e digite o código.\n')
      return code
    } catch (e) {
      logErr(`Falha ao pedir o código (tentativa ${attempt}/3): ${e.message}`)
      await sleep(2000)
    }
  }
  return null
}

function setCookies(argRaw) {
  const arg = String(argRaw || '').trim().replace(/^["']|["']$/g, '')
  if (!arg) return { ok: true, msg: cookiesPath() ? `Cookies: ${cookiesPath()}` : 'Nenhum cookies configurado.' }
  if (['off', 'desligar', 'remover'].includes(arg.toLowerCase())) {
    delete config.cookiesPath
    saveConfig()
    log('🍪 Cookies removidos')
    return { ok: true, msg: 'Cookies removidos' }
  }
  const p = resolve(arg.replace(/^~(?=$|[\\/])/, homedir()))
  if (!existsSync(p)) return { ok: false, msg: `Arquivo não encontrado: ${p}` }
  config.cookiesPath = p
  saveConfig()
  log(`🍪 Cookies definidos: ${p}`)
  return { ok: true, msg: `Cookies definidos: ${p}` }
}

async function setMainGroupByJid(jid) {
  if (!currentSock) return { ok: false, msg: 'Bot ainda não conectou.' }
  let name = jid
  try {
    name = (await currentSock.groupMetadata(jid)).subject || name
  } catch (e) {
    return { ok: false, msg: `Não consegui ler esse grupo: ${e.message}` }
  }
  mainGroup = { jid, name }
  saveMainGroup()
  log(`⭐ Grupo principal definido: ${name}`)
  await currentSock.sendMessage(jid, { text: T.mainGroupSet }).catch(() => {})
  return { ok: true, msg: `Grupo principal definido: ${name}` }
}

async function setMainGroupFromLast() {
  if (!lastGroup) return { ok: false, msg: 'Nenhum grupo recebeu mensagem ainda. Mande algo no grupo e tente de novo.' }
  return setMainGroupByJid(lastGroup.jid)
}

function doPause() {
  paused = true
  log('⏸️  Bot pausado')
  return { ok: true, msg: 'Bot pausado' }
}
function doResume() {
  paused = false
  log('▶️  Bot retomado')
  return { ok: true, msg: 'Bot retomado' }
}
function doRestart() {
  if (!process.send) return { ok: false, msg: 'Inicie com npm start para poder reiniciar sozinho.' }
  log('🔄 Reiniciando...')
  process.send({ type: 'restart' })
  return { ok: true, msg: 'Reiniciando...' }
}
function doUpdateCheck() {
  const ok = requestUpdate()
  return { ok, msg: ok ? 'Procurando atualização...' : 'Inicie com npm start para atualizar sozinho.' }
}
async function doPing() {
  const ms = await pingServer()
  return { ok: ms !== null, msg: ms === null ? 'Sem resposta do servidor' : `${ms} ms` }
}

async function gitUpdateState() {
  if (!process.env.BOT_COMMIT) return { state: 'sem-git' }
  try {
    await run('git', ['rev-parse', '--is-inside-work-tree'], { timeout: 10_000 })
  } catch {
    return { state: 'sem-git' }
  }
  try {
    await run('git', ['fetch', '--quiet'], { timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  } catch {
    return { state: 'offline' }
  }
  const head = (r) => r.stdout.trim()
  const local = head(await run('git', ['rev-parse', 'HEAD'], { timeout: 10_000 }))
  let remote
  try {
    remote = head(await run('git', ['rev-parse', '@{u}'], { timeout: 10_000 }))
  } catch {
    return { state: 'sem-upstream' }
  }
  if (local === remote) return { state: 'atualizado' }
  const dirty = head(await run('git', ['status', '--porcelain', '--untracked-files=no'], { timeout: 10_000 }))
  if (dirty) return { state: 'pendente-local', local: local.slice(0, 7), remote: remote.slice(0, 7) }
  try {
    await run('git', ['merge-base', '--is-ancestor', local, remote], { timeout: 10_000 })
  } catch {
    return { state: 'divergente' }
  }
  return { state: 'disponivel', local: local.slice(0, 7), remote: remote.slice(0, 7) }
}

function emitToStdin(line) {
  try {
    process.stdin.emit('data', Buffer.from(line + '\n', 'utf8'))
  } catch {}
}

async function handleConsoleCommand(line) {
  const raw = String(line || '').trim()
  if (!raw) return { ok: false, msg: 'Comando vazio' }
  log(`💻 Console: ${raw}`)
  emitToStdin(raw)
  const low = raw.toLowerCase()

  if (low.startsWith('cookies')) {
    const r = setCookies(raw.slice(7))
    log(r.msg)
    return r
  }
  if (low === 'backup' || low.startsWith('backup ')) {
    const arg = raw.slice(6).trim().replace(/["']/g, '')
    if (arg.toLowerCase().startsWith('zap')) {
      const opt = arg.slice(3).trim().toLowerCase()
      if (opt === 'off') {
        config.backupZap = false
        saveConfig()
        log('💾 Backup por WhatsApp desligado')
        return { ok: true, msg: 'Backup por WhatsApp desligado' }
      }
      if (opt === 'on') {
        config.backupZap = true
        saveConfig()
        log('💾 Backup por WhatsApp ligado (1x por dia)')
      }
      await sendBackupZap(true)
      return { ok: true, msg: 'Backup por WhatsApp solicitado' }
    }
    if (arg === 'off') {
      delete config.backupPath
      saveConfig()
      log('💾 Backup desligado')
      return { ok: true, msg: 'Backup desligado' }
    }
    if (arg) {
      config.backupPath = resolve(arg.replace(/^~(?=$|[\\/])/, homedir()))
      saveConfig()
      log(`💾 Destino do backup: ${config.backupPath}`)
    }
    if (!config.backupPath) {
      log('💾 Sem destino. Use: backup <pasta>  (ex.: backup /mnt/pc/darkness)')
      return { ok: false, msg: 'Sem destino. Use: backup <pasta>' }
    }
    log('💾 Fazendo backup agora...')
    await backupNow(true)
    return { ok: true, msg: 'Backup iniciado' }
  }
  if (low.startsWith('alerta')) {
    const arg = raw.slice(7).trim()
    if (!arg) {
      const msg = config.ntfyTopic ? `🚨 Alerta ligado (tópico: ${config.ntfyTopic})` : '🚨 Alerta desligado. Use: alerta <tópico-do-ntfy>'
      log(msg)
      return { ok: true, msg }
    }
    if (arg.toLowerCase() === 'off') {
      delete config.ntfyTopic
      saveConfig()
      log('🚨 Alerta desligado')
      return { ok: true, msg: 'Alerta desligado' }
    }
    config.ntfyTopic = arg
    saveConfig()
    const msg = `🚨 Alerta ligado. Assine o tópico "${arg}" no app ntfy do seu celular.`
    log(msg)
    return { ok: true, msg }
  }
  if (low.startsWith('dono')) {
    const r = setOwner(raw.slice(4))
    log(r.msg)
    return r
  }
  if (low.startsWith('numero') || low.startsWith('parear')) {
    const r = setPairingNumber(raw.replace(/^(numero|parear)/i, ''))
    return r
  }
  if (low.startsWith('exec')) {
    return await handleConsoleCommand(raw.slice(4))
  }
  if (low === 'grupo') {
    const r = await setMainGroupFromLast()
    log(r.msg)
    return r
  }
  if (low === 'limite on' || low === 'limite off') {
    config.noCutLimit = low === 'limite off'
    saveConfig()
    const msg = config.noCutLimit ? '🔓 Limite de cortes/áudios desativado' : '🔒 Limite de cortes/áudios ativado (3 a cada 10 min)'
    log(msg)
    return { ok: true, msg }
  }
  if (low === 'silencio on' || low === 'silencio off') {
    config.silent = low === 'silencio on'
    saveConfig()
    const msg = config.silent ? '🤫 Modo silencioso ligado (só reações)' : '💬 Modo silencioso desligado'
    log(msg)
    return { ok: true, msg }
  }
  if (low === 'fila on' || low === 'fila off') {
    config.persistQueue = low === 'fila on'
    saveConfig()
    const msg = config.persistQueue ? '📋 Fila persistente ligada' : '📋 Fila persistente desligada'
    log(msg)
    return { ok: true, msg }
  }
  if (low === 'erros') {
    const txt = errorsText().replace(/[*_]/g, '')
    console.log(txt)
    log(txt)
    return { ok: true, msg: txt }
  }
  if (low === 'avisos on' || low === 'avisos off') {
    config.hwAlerts = low === 'avisos on'
    saveConfig()
    const msg = config.hwAlerts ? '🚨 Avisos de CPU/RAM ligados' : '🔕 Avisos de CPU/RAM desligados'
    log(msg)
    return { ok: true, msg }
  }
  if (low === 'pausar') {
    doPause()
    return { ok: true, msg: 'Bot pausado' }
  }
  if (low === 'retomar') {
    doResume()
    return { ok: true, msg: 'Bot retomado' }
  }
  if (low === 'reiniciar') {
    const r = doRestart()
    log(r.msg)
    return r
  }
  if (low === 'ping') {
    const r = await doPing()
    log(r.msg)
    return r
  }
  if (low === 'menu') {
    const txt = '\n' + menuText().replace(/[*_]/g, '') + '\n'
    console.log(txt)
    log(txt)
    return { ok: true, msg: 'Menu exibido no console' }
  }
  if (low === 'status') {
    printHealth()
    return { ok: true, msg: 'Status exibido no console' }
  }
  if (low === 'atualizar') {
    const r = doUpdateCheck()
    log(r.msg)
    return r
  }
  if (low === 'ajuda' || low === 'help') {
    console.log(T.consoleHelp)
    log(T.consoleHelp)
    log(`Grupo principal atual: ${mainGroup ? mainGroup.name : 'nenhum'}`)
    return { ok: true, msg: 'Comandos de ajuda exibidos no console' }
  }
  log(`Comando desconhecido: "${raw}". Digite 'ajuda'.`)
  return { ok: false, msg: `Comando desconhecido: "${raw}". Digite 'ajuda'.` }
}

function startConsole() {
  if (consoleStarted) return
  consoleStarted = true
  const rl = rlSimple.createInterface({ input: process.stdin })
  rl.on('line', (line) => handleConsoleCommand(line))
}

let syncing = false
let syncTimer = null
let syncCount = 0
let syncAnnounced = false
let lastSyncNotice = 0
function markSyncing(count = 1) {
  syncCount += count
  if (!syncing) {
    syncing = true
    syncAnnounced = Date.now() - lastSyncNotice > 10 * 60_000
    log('🔄 Sincronizando mensagens antigas do WhatsApp... (comandos de quando o bot estava desligado serão ignorados)')
    if (syncAnnounced) {
      lastSyncNotice = Date.now()
      notify(T.syncStart)
    }
  }
  clearTimeout(syncTimer)
  syncTimer = setTimeout(() => {
    syncing = false
    log(`✅ Sincronização concluída (${syncCount} mensagens antigas ignoradas)`)
    if (syncAnnounced) notify(T.syncDone(syncCount))
    syncCount = 0
  }, 8000)
}

async function shutdown(sig) {
  if (shuttingDown) return
  shuttingDown = true
  flushStats()
  saveQueue()
  log(`🔴 Desligando (${sig})...`)
  const text = sig === 'update' ? T.updating : sig === 'restart' ? T.restarting : T.offline(uptime())
  await Promise.race([notify(text), sleep(4000)])
  await sleep(800)
  process.exit(0)
}
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('message', (m) => {
  if (m?.type === 'shutdown') shutdown(m.reason === 'update' || m.reason === 'restart' ? m.reason : 'launcher')
})
process.on('unhandledRejection', (e) => logErr('unhandledRejection:', e?.stack || e))
process.on('uncaughtException', (e) => logErr('uncaughtException:', e?.stack || e))

printBanner()
await checkTools()
mkdirSync(FONTS_DIR, { recursive: true })
mkdirSync(SOUND_DIR, { recursive: true })
patchEncoder()
startPanelServer()
start()
