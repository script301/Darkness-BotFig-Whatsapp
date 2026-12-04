import { readFileSync, writeFileSync } from 'node:fs'

const FILE = './stats.json'
const KEEP_DAYS = 60
let data = {}
try {
  data = JSON.parse(readFileSync(FILE, 'utf8'))
} catch {}

const dayKey = (d = new Date()) => d.toLocaleDateString('sv-SE')
let saveTimer = null

function save() {
  try {
    writeFileSync(FILE, JSON.stringify(data, null, 1))
  } catch {}
}

function queueSave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 2000)
}

export function bump(kind) {
  const k = dayKey()
  data[k] ||= {}
  data[k][kind] = (data[k][kind] || 0) + 1
  const keys = Object.keys(data).sort()
  while (keys.length > KEEP_DAYS) delete data[keys.shift()]
  queueSave()
}

export function flushStats() {
  clearTimeout(saveTimer)
  save()
}

export function statsToday() {
  return { ...(data[dayKey()] || {}) }
}

export function statsWeek(days = 7) {
  const out = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const k = dayKey(d)
    out.push({ day: k, ...(data[k] || {}) })
  }
  return out
}
