import { spawn, execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const exec = promisify(execFile)
const dir = dirname(fileURLToPath(import.meta.url))
const ENTRY = join(dir, 'index.mjs')
const CHECK_EVERY_MS = Number(process.env.BOT_UPDATE_INTERVAL_MIN || 30) * 60_000
const CRASH_WINDOW_MS = 60_000
const MAX_FAST_CRASHES = 3
const STOP_TIMEOUT_MS = 20_000
const STABLE_AFTER_MS = 5 * 60_000
const isWin = process.platform === 'win32'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const say = (icon, text) => console.log(`${new Date().toLocaleTimeString('pt-BR')} ${icon} ${text}`)
const short = (hash) => hash.slice(0, 7)

const git = async (...args) => {
  const { stdout } = await exec('git', args, {
    cwd: dir,
    timeout: 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })
  return stdout.trim()
}
const npmInstall = () =>
  exec('npm', ['install', '--no-audit', '--no-fund'], { cwd: dir, shell: isWin, timeout: 900_000 })

const MESSAGES = {
  norepo: ['ℹ️', 'Pasta sem git: atualização automática desativada.'],
  noupstream: ['ℹ️', 'Branch sem upstream: atualização automática desativada.'],
  offline: ['📡', 'Sem acesso ao repositório agora. Tento de novo depois.'],
  current: ['✔', 'Bot já está na versão mais recente.'],
  diverged: ['⚠️', 'O código local difere do repositório. Atualização ignorada.'],
  dirty: ['⚠️', 'Há alterações locais não salvas no git. Atualização ignorada.'],
}

let child = null
let stopping = false
let checking = false
let pendingUpdate = null
let updatesPaused = false
let currentCommit = ''
let rollbackTarget = ''
let crashTimes = []
<<<<<<< HEAD
let restartRequested = false
=======
>>>>>>> 996fedda5965ea84da987ec867b599a1fc7175ba
let pendingNotes = ''

function changesFor(version) {
  try {
    const txt = readFileSync(join(dir, 'CHANGELOG.md'), 'utf8')
    const block = txt.split(/^## /m).find((b) => b.startsWith(version))
    if (!block) return ''
    return block.split('\n').slice(1)
      .map((l) => l.trim())
      .filter((l) => l.startsWith('- '))
      .map((l) => '• ' + l.slice(2))
      .join('\n')
  } catch {
    return ''
  }
}

function packageVersion() {
  try {
    return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version
  } catch {
    return ''
  }
}

async function inspect() {
  try {
    await git('rev-parse', '--is-inside-work-tree')
  } catch {
    return { state: 'norepo' }
  }
  try {
    await git('rev-parse', '--abbrev-ref', '@{u}')
  } catch {
    return { state: 'noupstream' }
  }
  try {
    await git('fetch', '--quiet')
  } catch {
    return { state: 'offline' }
  }
  const local = await git('rev-parse', 'HEAD')
  const remote = await git('rev-parse', '@{u}')
  if (local === remote) return { state: 'current', local }
  try {
    await git('merge-base', '--is-ancestor', local, remote)
  } catch {
    return { state: 'diverged', local }
  }
  if (await git('status', '--porcelain', '--untracked-files=no')) return { state: 'dirty', local }
  return { state: 'behind', local, remote }
}

async function applyUpdate({ local, remote }) {
  const changed = (await git('diff', '--name-only', local, remote)).split('\n')
  await git('pull', '--ff-only', '--quiet')
  try {
    if (changed.some((f) => f === 'package.json' || f === 'package-lock.json')) {
      say('📦', 'Instalando dependências novas...')
      await npmInstall()
    }
  } catch (e) {
    await git('reset', '--hard', local)
    throw e
  }
  rollbackTarget = local
  currentCommit = short(remote)
  return { launcherChanged: changed.includes('launcher.mjs') }
}

async function applyPendingAndLaunch() {
  const update = pendingUpdate
  pendingUpdate = null
  let tag = ''
  try {
    say('⬇️', `Atualizando ${short(update.local)} → ${short(update.remote)}...`)
    const { launcherChanged } = await applyUpdate(update)
    tag = short(update.remote)
    pendingNotes = changesFor(packageVersion())
    say('✅', `Atualizado para ${tag}`)
    if (launcherChanged) {
      say('⚠️', 'O launcher foi atualizado. Inicie o bot de novo (npm start).')
      process.exit(0)
    }
  } catch (e) {
    say('✘', `Falha ao atualizar: ${e.message}`)
  }
  launch(tag)
}

function launch(updatedTag = '') {
  const notes = updatedTag ? pendingNotes : ''
  pendingNotes = ''
  const proc = spawn(process.execPath, [`--max-old-space-size=${process.env.BOT_MAX_MB || 384}`, ENTRY], {
    cwd: dir,
    stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
    env: { ...process.env, BOT_COMMIT: currentCommit, BOT_UPDATED: updatedTag, BOT_CHANGES: notes },
  })
  child = proc
  proc.on('message', (m) => {
    if (m?.type === 'check-update') runCheck(true)
    if (m?.type === 'restart') {
      restartRequested = true
      requestStop('restart')
    }
  })
  proc.on('exit', (code) => onExit(code))
  setTimeout(() => {
    if (child === proc) rollbackTarget = ''
  }, STABLE_AFTER_MS).unref()
}

function requestStop(reason) {
  const proc = child
  if (!proc) return
  try {
    proc.send({ type: 'shutdown', reason })
  } catch {}
  setTimeout(() => {
    if (child === proc) proc.kill()
  }, STOP_TIMEOUT_MS).unref()
}

async function rollback() {
  say('⏪', `A versão nova está falhando. Voltando para ${short(rollbackTarget)}...`)
  try {
    await git('reset', '--hard', rollbackTarget)
    await npmInstall()
    currentCommit = short(rollbackTarget)
  } catch (e) {
    say('✘', `Rollback falhou: ${e.message}`)
  }
  rollbackTarget = ''
  updatesPaused = true
  crashTimes = []
  say('⏸️', 'Atualizações pausadas até você reiniciar o launcher.')
  launch()
}

async function onExit(code) {
  child = null
  if (stopping) process.exit(0)
  if (pendingUpdate) return applyPendingAndLaunch()
  if (restartRequested) {
    restartRequested = false
    say('🔄', 'Reiniciando o bot...')
    return launch()
  }
  if (code === 0) process.exit(0)
  say('💥', `O bot caiu (código ${code}).`)
  const now = Date.now()
  crashTimes = [...crashTimes.filter((t) => now - t < CRASH_WINDOW_MS), now]
  if (crashTimes.length >= MAX_FAST_CRASHES) {
    if (rollbackTarget) return rollback()
    say('✘', 'Quedas demais em sequência. Encerrando.')
    process.exit(1)
  }
  await sleep(5000)
  launch()
}

async function runCheck(manual = false) {
  if (checking || stopping || pendingUpdate) return
  if (updatesPaused) {
    if (manual) say('⏸️', 'As atualizações automáticas estão desativadas.')
    return
  }
  checking = true
  try {
    const result = await inspect()
    if (result.state === 'behind') {
      say('🔔', `Atualização encontrada: ${short(result.local)} → ${short(result.remote)}`)
      pendingUpdate = result
      if (child) requestStop('update')
      else await applyPendingAndLaunch()
    } else if (manual) {
      const [icon, text] = MESSAGES[result.state]
      say(icon, text)
    }
  } finally {
    checking = false
  }
}

function handleSignal() {
  if (stopping) return
  stopping = true
  if (child) requestStop('signal')
  else process.exit(0)
}

async function boot() {
  try {
    currentCommit = short(await git('rev-parse', 'HEAD'))
  } catch {}
  say('🔍', 'Procurando atualizações...')
  const result = await inspect()
  if (result.state === 'norepo' || result.state === 'noupstream') updatesPaused = true
  if (result.state === 'behind') {
    pendingUpdate = result
    await applyPendingAndLaunch()
  } else {
    const [icon, text] = MESSAGES[result.state]
    say(icon, text)
    launch()
  }
  if (!updatesPaused) setInterval(() => runCheck(), CHECK_EVERY_MS)
}

process.on('SIGINT', handleSignal)
process.on('SIGTERM', handleSignal)
boot()
