import { cp, mkdir, readdir, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const MARKER = '.darkness-destino'
const FILES = ['auth', 'config.json', 'main-group.json', 'stats.json']
const KEEP = 7

export async function runBackup(dest) {
  if (!dest || !existsSync(dest)) return { status: 'offline' }
  if (!existsSync(join(dest, MARKER))) return { status: 'sem-marcador' }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const target = join(dest, `darkness-backup-${stamp}`)
  await mkdir(target, { recursive: true })
  for (const f of FILES) {
    if (existsSync(f)) await cp(f, join(target, f), { recursive: true })
  }
  const old = (await readdir(dest)).filter((n) => n.startsWith('darkness-backup-')).sort()
  for (const name of old.slice(0, -KEEP)) await rm(join(dest, name), { recursive: true, force: true })
  return { status: 'ok', target }
}
