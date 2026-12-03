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
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { writeFile, readFile, rm, mkdtemp, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir, homedir, freemem } from 'node:os'
import { join, resolve } from 'node:path'
import { randomBytes, createCipheriv, createHash, createHmac, timingSafeEqual } from 'node:crypto'
import readline from 'node:readline/promises'
import rlSimple from 'node:readline'
import { readFileSync, writeFileSync } from 'node:fs'
import { T, R, KEYCAPS } from './texts.mjs'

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
let paused = false
let queued = 0
let schedulerTimer = null
const QUEUE_LIMIT = 10
const CUT_LIMIT = 3
const CUT_WINDOW_MS = 10 * 60_000
const DAY_MS = 24 * 60 * 60_000
const cutUsage = new Map()
const groupState = new Map()
const groupRetry = new Map()
const USER_COMMANDS = new Set(['!s', '!sa', '!sf', '!menu', '!re', '!corte', '!cortesa'])
const ADMIN_COMMANDS = new Set(['!atualizar', '!reiniciar', '!pausar', '!retomar', '!ping', '!status', '!grupo', '!admin'])

<<<<<<< HEAD
const VERSION = '2.4.0'
=======
const VERSION = '2.3.3'
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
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

<<<<<<< HEAD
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
  if (ids.some((j) => !j.endsWith('@lid') && digits(j) === config.owner)) {
    learnOwnerLid(msg)
    return true
  }
  return !!config.ownerLid && ids.some((j) => j.endsWith('@lid') && digits(j) === config.ownerLid)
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

=======
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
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

function menuText() {
<<<<<<< HEAD
  return T.menu({ version: VERSION, uptime: uptime() })
=======
  return [
    '📋 *MENU — Bot de Figurinhas*',
    '',
    '*!s* → foto/vídeo vira figurinha',
    '*!sa* → vídeo vira figurinha com o som dele',
    '*!sf* → figurinha + áudio à sua escolha',
    '      _marque a imagem e o áudio com !sf (ordem livre)_',
    '*!sf som* → marque um vídeo pra usar só o áudio dele',
    '*!re* → reenvia a última figurinha com áudio (se chegou sem som)',
    '*!corte <link> [início] <fim>* → trecho de YouTube/Instagram/TikTok',
    '*!menu* → mostra este menu',
    '',
    '_Reações: ⏳ processando · ✅ pronto · ❌ erro · ⚠️ uso incorreto · ⛔ já há um pedido seu_',
    `⏱️ Ativo há ${uptime()}`,
    '✍️ by scriptnza',
  ].join('\n')
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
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
async function notifyError(cmd, e) {
  if (Date.now() - lastErrNotify < 30_000) return
  lastErrNotify = Date.now()
  const motivo = String(e?.message || e).split('\n')[0].slice(0, 100)
  await notify(T.error(cmd, motivo))
}

const react = (sock, msg, emoji) =>
  sock.sendMessage(msg.key.remoteJid, { react: { text: emoji, key: msg.key } }).catch(() => {})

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

async function sendSoundSticker(sock, chat, webpBuf, oggBuf, isAnimated) {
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
  log('✅ Figurinha com áudio enviada')
}

const tmp = (ext) => join(tmpdir(), `${randomBytes(6).toString('hex')}.${ext}`)

async function toWebp(buffer, isVideo) {
  const inp = tmp(isVideo ? 'mp4' : 'jpg')
  const out = tmp('webp')
  await writeFile(inp, buffer)
  const ladder = isVideo
    ? [
        { q: 50, fps: 12, t: 8 }, { q: 35, fps: 12, t: 8 }, { q: 25, fps: 12, t: 8 },
        { q: 20, fps: 10, t: 6 }, { q: 15, fps: 10, t: 5 }, { q: 10, fps: 8, t: 4 },
      ]
    : [{ q: 70, fps: 15, t: 0 }, { q: 40, fps: 15, t: 0 }]
  try {
    let result
    for (let i = 0; i < ladder.length; i++) {
      const { q, fps, t } = ladder[i]
      const vf =
        `fps=${fps},scale=512:512:force_original_aspect_ratio=increase,` +
        'crop=512:512,setsar=1,format=yuva420p'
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
      '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '48k', '-f', 'ogg', out])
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

async function makeSticker(buffer, isVideo) {
  const w = await toWebp(buffer, isVideo)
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
  return null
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
      '-f', 'bv*[height<=720]+ba/b[height<=720]/b',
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
const LOCKED_COMMANDS = new Set(['!s', '!sa'])
const seen = new Set()
function isDuplicate(msg) {
  const id = `${msg.key.remoteJid}:${msg.key.id}`
  if (seen.has(id)) return true
  seen.add(id)
  if (seen.size > 500) seen.delete(seen.values().next().value)
  return false
}

async function handleCut(sock, msg, chat, cmd) {
  const parts = getText(normalizeMessageContent(msg.message)).trim().split(/\s+/)
  const url = parts[1]
  if (!url || !SUPPORTED.test(url)) {
    log('   uso incorreto: !corte <link> [início] <fim>')
    await react(sock, msg, '⚠️')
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
    log('   tempo inválido')
    await react(sock, msg, '⚠️')
    return
  }
  let note = ''
  if (end - start > MAX_CLIP) {
    end = start + MAX_CLIP
    note = `\n(trecho cortado para ${MAX_CLIP}s, limite da figurinha)`
  }
  log(`✂️  ${cmd} ${url} de ${fmtSec(start)} até ${fmtSec(end)}`)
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
    log('✅ Corte enviado')
    await react(sock, msg, '✅')
    if (note) log(note.trim())
  } catch (e) {
    logErr('Erro no corte:', e.stack || e.message)
    await react(sock, msg, '❌')
    let text = 'Não consegui baixar esse trecho. Confira o link e o tempo.'
    if (e.code === 'ENOENT') text = 'O yt-dlp não está instalado no bot.'
    else if (e.message === 'SEM_AUDIO' || e.message === 'AUDIO_MUDO') text = 'Esse trecho não tem áudio. Use !corte pra figurinha sem som.'
    else if (e.message === 'GRANDE_DEMAIS') text = 'Esse trecho ficou pesado demais pra figurinha. Tente um trecho mais curto.'
    log(`   ${text}`)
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

  if (cmd === '!menu') {
    await sock.sendMessage(chat, { text: menuText() })
    return
  }

  if (cmd === '!re') {
    const l = lastSound.get(chat)
    if (!l) {
      await react(sock, msg, '⚠️')
      return
    }
    try {
      await react(sock, msg, '⏳')
      await sendSoundSticker(sock, chat, l.webp, l.ogg, l.animated)
      await react(sock, msg, '✅')
    } catch (e) {
      logErr('Erro no !re:', e.stack || e.message)
      await react(sock, msg, '❌')
    }
    return
  }

  try {
    const media = findMedia(msg)
    if (!media) {
      log('   sem mídia na mensagem nem na citada')
      await react(sock, msg, '⚠️')
      return
    }
    log(`   mídia: ${media.kind}`)
    const buffer = await downloadMediaMessage(
      media.msg, 'buffer', {},
      { logger, reuploadRequest: sock.updateMediaMessage }
    )
    log(`   baixada: ${(buffer.length / 1024).toFixed(0)}KB`)

    const isVideo = media.kind === 'videoMessage'
    const isAudio = media.kind === 'audioMessage'
    const isSticker = media.kind === 'stickerMessage'

    if (cmd === '!s') {
      if (isAudio || isSticker) {
        await react(sock, msg, '⚠️')
        return
      }
      const sticker = await makeSticker(buffer, isVideo)
      await sock.sendMessage(chat, { sticker })
      log('✅ Figurinha normal enviada')
      await react(sock, msg, '✅')
      return
    }

    if (cmd === '!sa') {
      if (!isVideo) {
        await react(sock, msg, '⚠️')
        return
      }
      let ogg
      try {
        ogg = await toOgg(buffer, 8)
      } catch {
        log('   vídeo sem áudio ou mudo')
        await react(sock, msg, '❌')
        return
      }
      const sticker = await makeSticker(buffer, true)
      if (sticker.stickerSeconds && sticker.stickerSeconds < 8) {
        ogg = await toOgg(buffer, sticker.stickerSeconds).catch(() => ogg)
      }
      await sendSoundSticker(sock, chat, sticker, ogg, true)
      await react(sock, msg, '✅')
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
          await react(sock, msg, '❌')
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
        await react(sock, msg, '👍')
        return
      }

      clearSlot(keys)
      const v = slot.visual
      const sticker = v.sticker
        ? await addMeta(v.sticker).catch(() => v.sticker)
        : await makeSticker(v.buffer, v.isVideo)
      let ogg = slot.audio.ogg
      if (v.isVideo && sticker.stickerSeconds && sticker.stickerSeconds < 10 && slot.audio.src) {
        ogg = await toOgg(slot.audio.src, sticker.stickerSeconds).catch(() => slot.audio.ogg)
      }
      await sendSoundSticker(sock, chat, sticker, ogg, v.isVideo)
      await react(sock, msg, '✅')
    }
  } catch (e) {
    logErr('Erro ao processar comando:', e.stack || e.message)
    const heavy = e.message === 'GRANDE_DEMAIS'
    if (!heavy && chat !== mainGroup?.jid) await notifyError(cmd, e)
    await react(sock, msg, '❌')
    log(heavy ? '   vídeo pesado demais pra figurinha' : '   erro ao criar a figurinha')
    await react(sock, msg, heavy ? '⚠️' : '❌')
  }
}

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])

<<<<<<< HEAD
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
  try {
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
  const d = new Date()
  const now = d.getHours() * 60 + d.getMinutes()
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

async function handleAdmin(sock, msg, cmd, text) {
  const chat = msg.key.remoteJid
  const args = text.split(/\s+/).slice(1)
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
      }),
    })
  } else if (cmd === '!pausar') {
    paused = true
    log('⏸️  Bot pausado pelo dono')
    await react(sock, msg, R.done)
  } else if (cmd === '!retomar') {
    paused = false
    log('▶️  Bot retomado pelo dono')
    await react(sock, msg, R.done)
  } else if (cmd === '!atualizar') {
    await react(sock, msg, requestUpdate() ? R.done : R.usage)
  } else if (cmd === '!reiniciar') {
    if (!process.send) {
      log('Inicie com npm start para poder reiniciar sozinho.')
      await react(sock, msg, R.usage)
      return
    }
    await react(sock, msg, R.done)
    process.send({ type: 'restart' })
  } else if (cmd === '!admin') {
    await sock.sendMessage(chat, { text: T.adminMenu })
  } else if (cmd === '!grupo') {
    await handleGroupSchedule(sock, msg, chat, args)
  }
}

=======
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
function startWatchdog() {
  clearInterval(watchdogTimer)
  let failures = 0
  let ticks = 0
  let pingSupported
<<<<<<< HEAD
=======
  const ping = (sock) =>
    withTimeout(
      sock.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', type: 'get', xmlns: 'w:p' }, content: [{ tag: 'ping', attrs: {} }] }),
      25_000
    )
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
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
<<<<<<< HEAD
      await pingSock(sock)
=======
      await ping(sock)
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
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
<<<<<<< HEAD
    `  Fila          ${queued} · pausado: ${paused ? 'sim' : 'não'}`,
=======
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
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
  const { state, saveCreds } = await useMultiFileAuthState('./auth')
  if (!state.creds.registered && !pairingNumber) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    pairingNumber = (await rl.question('Seu número com DDI+DDD (ex: 5511999999999): ')).replace(/\D/g, '')
    rl.close()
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
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const code = await sock.requestPairingCode(pairingNumber)
          console.log(`\nCÓDIGO: ${code}\n`)
          console.log('WhatsApp > Aparelhos conectados > Conectar > "Conectar com número de telefone" e digite o código.\n')
          return
        } catch (e) {
          logErr(`Falha ao pedir o código (tentativa ${attempt}/3): ${e.message}`)
          await sleep(2000)
        }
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
      log('✅ Bot online!')
      startWatchdog()
      await sleep(1500)
      if (!wasOnlineBefore) {
        wasOnlineBefore = true
<<<<<<< HEAD
        await notify(T.online({ version: VERSION, updated: process.env.BOT_UPDATED, changes: process.env.BOT_CHANGES }))
=======
        const updated = process.env.BOT_UPDATED
        const changes = process.env.BOT_CHANGES ? `\n\n*O que mudou:*\n${process.env.BOT_CHANGES}` : ''
        await notify(`🟢 *Bot ativado!*${updated ? ` _(atualizado • ${updated})_` : ''} Digite *!menu* pra ver os comandos.${changes}`)
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
        printStatus()
        startConsole()
        startScheduler()
        scheduleYtdlp()
      }
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      logErr(`Conexão fechada (código ${code}): ${lastDisconnect?.error?.message}`)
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
        sock.sendMessage(id, { text: T.welcome(menuText()) }).catch((e) => logErr('Boas-vindas:', e.message))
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
        if (msg.key.remoteJid.endsWith('@g.us')) lastGroup = { jid: msg.key.remoteJid }
        const text = getText(normalizeMessageContent(msg.message)).toLowerCase()
        const cmd = text.split(/\s+/)[0]
<<<<<<< HEAD
        const isAdminCmd = ADMIN_COMMANDS.has(cmd)
        if (!USER_COMMANDS.has(cmd) && !isAdminCmd) continue
=======
        if (!['!s', '!sa', '!sf', '!menu', '!re', '!corte', '!cortesa'].includes(cmd)) continue
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
        if (isDuplicate(msg)) continue
        const sender = msg.key.participant || msg.key.remoteJid
        const owner = isOwner(msg)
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
          react(sock, msg, R.paused)
          continue
        }
        if (cmd === '!menu') {
          sock.sendMessage(msg.key.remoteJid, { text: menuText() }).catch((e) => logErr('Menu:', e.message))
          continue
        }
        const locked = LOCKED_COMMANDS.has(cmd)
        if (locked && busy.has(sender)) {
          log('   ⏭️  ignorado: já existe um pedido dessa pessoa em andamento')
<<<<<<< HEAD
          react(sock, msg, R.limit)
=======
          react(sock, msg, '⛔')
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
          continue
        }
        const isCut = cmd === '!corte' || cmd === '!cortesa'
        if (isCut && !owner && !cutAllowed(sender)) {
          log(`   ⛔ limite de ${CUT_LIMIT} cortes a cada 10 min atingido por ${sender.split('@')[0]}`)
          react(sock, msg, R.limit)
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
          cmd === '!sf'
        )) || (isCut && SUPPORTED.test(text.split(/\s+/)[1] || ''))
        queued++
        const position = queued
        if (valid) react(sock, msg, position === 1 ? R.working : KEYCAPS[position] || R.working)
        if (locked) busy.add(sender)
        enqueue(async () => {
          try {
            if (valid && position > 1) await react(sock, msg, R.working)
            await handle(sock, msg, cmd, arg)
          } finally {
            queued--
            busy.delete(sender)
          }
        })
      } catch (e) {
        logErr('Erro ao receber mensagem:', e.stack || e.message)
      }
    }
  })
}

let consoleStarted = false
function startConsole() {
  if (consoleStarted) return
  consoleStarted = true
  const rl = rlSimple.createInterface({ input: process.stdin })
  rl.on('line', async (line) => {
    const raw = line.trim()
    if (raw.toLowerCase().startsWith('cookies')) {
      const arg = raw.slice(7).trim().replace(/^["']|["']$/g, '')
      if (!arg) {
        const cur = cookiesPath()
        log(cur ? `🍪 Cookies: ${cur}` : "🍪 Nenhum cookies configurado. Use: cookies <caminho do arquivo>")
        return
      }
      if (['off', 'desligar', 'remover'].includes(arg.toLowerCase())) {
        delete config.cookiesPath
        saveConfig()
        log('🍪 Cookies removidos')
        return
      }
      const p = resolve(arg.replace(/^~(?=$|[\\/])/, homedir()))
      if (!existsSync(p)) {
        log(`⚠️  Arquivo não encontrado: ${p}`)
        return
      }
      config.cookiesPath = p
      saveConfig()
      log(`🍪 Cookies definidos: ${p}`)
      return
    }
<<<<<<< HEAD
    if (raw.toLowerCase().startsWith('dono')) {
      const num = raw.slice(4).replace(/\D/g, '')
      if (!num) {
        log(config.owner ? `👑 Dono: +${config.owner}` : '👑 Dono não definido. Use: dono <número com DDI+DDD>')
        return
      }
      if (num.length < 10 || num.length > 15) {
        log('⚠️  Número inválido. Use DDI+DDD+número, ex.: dono 5511999999999')
        return
      }
      config.owner = num
      delete config.ownerLid
      saveConfig()
      log(`👑 Dono definido: +${num}`)
      return
    }
=======
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
    const c = raw.toLowerCase()
    if (!c) return
    if (c === 'grupo') {
      if (!lastGroup) {
        log('⚠️  Nenhum grupo recebeu mensagem ainda. Mande algo no grupo e digite de novo.')
        return
      }
      let name = lastGroup.jid
      try {
        name = (await currentSock.groupMetadata(lastGroup.jid)).subject || name
      } catch {}
      mainGroup = { jid: lastGroup.jid, name }
      saveMainGroup()
      log(`⭐ Grupo principal definido: ${name}`)
      await currentSock.sendMessage(mainGroup.jid, { text: T.mainGroupSet }).catch(() => {})
    } else if (c === 'pausar') {
      paused = true
      log('⏸️  Bot pausado')
    } else if (c === 'retomar') {
      paused = false
      log('▶️  Bot retomado')
    } else if (c === 'reiniciar') {
      if (process.send) {
        log('🔄 Reiniciando...')
        process.send({ type: 'restart' })
      } else {
        log('Inicie com npm start para poder reiniciar sozinho.')
      }
    } else if (c === 'ping') {
      const ms = await pingServer()
      log(ms === null ? '🏓 Sem resposta do servidor' : `🏓 ${ms} ms`)
    } else if (c === 'menu') {
      console.log('\n' + menuText().replace(/[*_]/g, '') + '\n')
    } else if (c === 'status') {
      printHealth()
    } else if (c === 'atualizar') {
      requestUpdate()
    } else if (c === 'ajuda' || c === 'help') {
<<<<<<< HEAD
      console.log(T.consoleHelp)
=======
      console.log("Comandos do console:\n  grupo     → define o último grupo que recebeu algo como principal\n  menu      → mostra o menu\n  status    → mostra conexão, ping e memória\n  atualizar → procura atualização agora\n  cookies   → define o arquivo de cookies (cookies <caminho>)\n  ajuda     → esta lista")
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
      log(`Grupo principal atual: ${mainGroup ? mainGroup.name : 'nenhum'}`)
    } else {
      log("Comando desconhecido. Digite 'ajuda'.")
    }
  })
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
<<<<<<< HEAD
      notify(T.syncStart)
=======
      notify('🔄 *Sincronizando mensagens antigas...* Comandos de quando o bot estava desligado são ignorados.')
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
    }
  }
  clearTimeout(syncTimer)
  syncTimer = setTimeout(() => {
    syncing = false
    log(`✅ Sincronização concluída (${syncCount} mensagens antigas ignoradas)`)
<<<<<<< HEAD
    if (syncAnnounced) notify(T.syncDone(syncCount))
=======
    if (syncAnnounced) notify(`✅ *Sincronização concluída.* ${syncCount} mensagens antigas ignoradas. Pode mandar seus comandos.`)
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
    syncCount = 0
  }, 8000)
}

async function shutdown(sig) {
  if (shuttingDown) return
  shuttingDown = true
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
patchEncoder()
start()
