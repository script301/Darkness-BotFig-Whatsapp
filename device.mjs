import os from 'node:os'
import { readFile, readdir, statfs } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const isTermux = !!process.env.PREFIX?.includes('com.termux')
const isWin = process.platform === 'win32'
const isLinux = process.platform === 'linux'

let lastCpu = null
let batteryCache = { at: 0, value: null }

function cpuTotals() {
  let idle = 0
  let total = 0
  for (const c of os.cpus()) {
    const t = c.times
    idle += t.idle
    total += t.user + t.nice + t.sys + t.idle + t.irq
  }
  return { idle, total }
}

export function cpuPercent() {
  const cur = cpuTotals()
  if (!lastCpu) {
    lastCpu = cur
    return null
  }
  const dt = cur.total - lastCpu.total
  const di = cur.idle - lastCpu.idle
  lastCpu = cur
  if (dt <= 0) return 0
  return Math.round((1 - di / dt) * 100)
}

async function androidProp(name) {
  try {
    const { stdout } = await run('getprop', [name], { timeout: 3000 })
    return stdout.trim() || null
  } catch {
    return null
  }
}

async function termuxBattery() {
  try {
    const { stdout } = await run('termux-battery-status', [], { timeout: 5000 })
    const j = JSON.parse(stdout)
    return {
      percent: typeof j.percentage === 'number' ? j.percentage : null,
      status: j.status || (j.plugged && j.plugged !== 'UNPLUGGED' ? 'carregando' : 'descarregando'),
      tempC: typeof j.temperature === 'number' ? j.temperature : null,
      watts: null,
      source: 'Termux:API',
    }
  } catch {
    return null
  }
}

async function linuxBattery() {
  try {
    const dirs = await readdir('/sys/class/power_supply')
    for (const d of dirs) {
      const base = `/sys/class/power_supply/${d}`
      const type = (await readFile(`${base}/type`, 'utf8').catch(() => '')).trim()
      if (type !== 'Battery') continue
      const percent = Number((await readFile(`${base}/capacity`, 'utf8').catch(() => '')).trim()) || null
      const status = (await readFile(`${base}/status`, 'utf8').catch(() => '')).trim() || null
      const powerUw = Number((await readFile(`${base}/power_now`, 'utf8').catch(() => '')).trim())
      return {
        percent,
        status,
        tempC: null,
        watts: powerUw > 0 ? Number((powerUw / 1e6).toFixed(2)) : null,
        source: 'sistema',
      }
    }
  } catch {}
  return null
}

async function windowsBattery() {
  try {
    const { stdout } = await run('powershell', [
      '-NoProfile', '-Command',
      'Get-CimInstance Win32_Battery | Select-Object EstimatedChargeRemaining,BatteryStatus | ConvertTo-Json',
    ], { timeout: 8000 })
    if (!stdout.trim()) return null
    const j = JSON.parse(stdout)
    const b = Array.isArray(j) ? j[0] : j
    if (!b) return null
    return {
      percent: b.EstimatedChargeRemaining ?? null,
      status: b.BatteryStatus === 2 ? 'carregando' : 'descarregando',
      tempC: null,
      watts: null,
      source: 'Windows',
    }
  } catch {
    return null
  }
}

async function linuxTemp() {
  try {
    const zones = (await readdir('/sys/class/thermal')).filter((z) => z.startsWith('thermal_zone'))
    for (const z of zones) {
      const v = Number((await readFile(`/sys/class/thermal/${z}/temp`, 'utf8')).trim())
      if (v > 0) return Math.round(v / 1000)
    }
  } catch {}
  return null
}

async function battery() {
  if (Date.now() - batteryCache.at < 30_000) return batteryCache.value
  let value = null
  if (isTermux) value = await termuxBattery()
  else if (isLinux) value = await linuxBattery()
  else if (isWin) value = await windowsBattery()
  if (value && value.tempC === null && isLinux) value.tempC = await linuxTemp()
  batteryCache = { at: Date.now(), value }
  return value
}

async function storage() {
  try {
    const s = await statfs(process.cwd())
    const total = s.blocks * s.bsize
    const free = s.bavail * s.bsize
    return { totalGB: total / 1e9, freeGB: free / 1e9, usedPct: Math.round((1 - free / total) * 100) }
  } catch {
    return null
  }
}

function osName() {
  if (isTermux) return 'Android (Termux)'
  if (isWin) return `Windows ${os.release()}`
  return `${os.type()} ${os.release()}`
}

export async function deviceInfo() {
  const mem = os.totalmem()
  const free = os.freemem()
  const cpus = os.cpus()
  const cpu = cpuPercent()
  const [model, androidVersion, bat, disk] = await Promise.all([
    isTermux ? androidProp('ro.product.model') : Promise.resolve(null),
    isTermux ? androidProp('ro.build.version.release') : Promise.resolve(null),
    battery(),
    storage(),
  ])
  return {
    nome: model || os.hostname(),
    hostname: os.hostname(),
    sistema: osName(),
    androidVersion,
    arquitetura: os.arch(),
    plataforma: process.platform,
    processador: cpus[0] ? cpus[0].model.trim() : 'desconhecido',
    nucleos: cpus.length,
    cpuUsoPct: cpu,
    cpuLivrePct: cpu === null ? null : 100 - cpu,
    cargaMedia: isWin ? null : os.loadavg().map((n) => Number(n.toFixed(2))),
    ramTotalMB: Math.round(mem / 1048576),
    ramUsadaMB: Math.round((mem - free) / 1048576),
    ramLivreMB: Math.round(free / 1048576),
    ramUsoPct: Math.round(((mem - free) / mem) * 100),
    armazenamento: disk,
    bateria: bat,
    consumoW: bat && bat.watts !== null ? bat.watts : null,
    uptimeDispositivo: Math.round(os.uptime()),
    nodeVersion: process.versions.node,
    botPid: process.pid,
    botRamMB: Math.round(process.memoryUsage().rss / 1048576),
  }
}
