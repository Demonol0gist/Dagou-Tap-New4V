/* ============================================================
 * CustomBgm — 自定义背景音乐：IndexedDB 持久化 + 循环播放
 * ============================================================ */

import { getAudioGraph, setBusMuted } from './AudioEngine'

const DB_NAME = 'dagou-tap-bgm'
const STORE_NAME = 'bgm-files'
const FILE_KEY = 'custom-bgm'
const DB_VERSION = 1

let customSource: AudioBufferSourceNode | null = null
let customGain: GainNode | null = null
let customBuffer: AudioBuffer | null = null
let hasCustomBgm = false
let customPlaying = false

// ── IndexedDB ──

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function saveToDb(buffer: ArrayBuffer, fileName: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put({ buffer, fileName, savedAt: Date.now() }, FILE_KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function loadFromDb(): Promise<{ buffer: ArrayBuffer; fileName: string } | null> {
  try {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(FILE_KEY)
      req.onsuccess = () => resolve(req.result ?? null)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

async function removeFromDb(): Promise<void> {
  try {
    const db = await openDb()
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(FILE_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve() // 静默失败
    })
  } catch { /* ignore */ }
}

// ── 播放控制 ──

export function hasBgm(): boolean { return hasCustomBgm }

/** 停止自定义 BGM 音源节点（不改变 bgmBus 状态） */
function cleanupSource(): void {
  if (customSource) {
    try { customSource.stop() } catch { /* ignore */ }
    try { customSource.disconnect() } catch { /* ignore */ }
    customSource = null
  }
  if (customGain) {
    try { customGain.disconnect() } catch { /* ignore */ }
    customGain = null
  }
  customPlaying = false
}

/** 停止自定义 BGM，恢复合成 BGM */
export function stopCustomBgm(): void {
  cleanupSource()
  const graph = getAudioGraph()
  if (graph) setBusMuted(graph.bgmBus, false)
}

/** 播放自定义 BGM，同时静音合成 BGM */
export function playCustomBgm(): void {
  const graph = getAudioGraph()
  if (!graph) { console.warn('[CustomBgm] AudioGraph not available'); return }
  if (!customBuffer) { console.warn('[CustomBgm] No buffer loaded'); return }

  cleanupSource()

  try {
    customSource = graph.ctx.createBufferSource()
    customSource.buffer = customBuffer
    customSource.loop = true

    customGain = graph.ctx.createGain()
    customGain.gain.value = 0.5

    customSource.connect(customGain)
    customGain.connect(graph.master)

    setBusMuted(graph.bgmBus, true) // 静音合成 BGM

    customSource.start(0)
    customPlaying = true
  } catch (err) {
    console.error('[CustomBgm] 播放失败:', err)
  }
}

/** 解码并保存自定义 BGM */
export async function setCustomBgm(arrayBuffer: ArrayBuffer, fileName: string): Promise<void> {
  const graph = getAudioGraph()
  if (!graph) throw new Error('AudioEngine not initialized')

  console.log('[CustomBgm] 解码音频, 大小:', (arrayBuffer.byteLength / 1024).toFixed(0) + 'KB')

  // 先存 IndexedDB（decodeAudioData 会 detach ArrayBuffer，必须先存）
  const bufferCopy = arrayBuffer.slice(0)
  await saveToDb(bufferCopy, fileName)

  customBuffer = await graph.ctx.decodeAudioData(arrayBuffer)
  console.log('[CustomBgm] 解码成功, 时长:', customBuffer.duration.toFixed(1) + 's, 声道:', customBuffer.numberOfChannels)
  hasCustomBgm = true
  playCustomBgm()
}

/** 删除自定义 BGM */
export async function removeCustomBgm(): Promise<void> {
  stopCustomBgm()
  customBuffer = null
  hasCustomBgm = false
  await removeFromDb()
  console.log('[CustomBgm] 已移除')
}

/** 启动时恢复已保存的 BGM */
export async function restoreCustomBgm(): Promise<boolean> {
  const saved = await loadFromDb()
  if (!saved) { console.log('[CustomBgm] 没有已保存的 BGM'); return false }

  try {
    const graph = getAudioGraph()
    if (!graph) return false
    console.log('[CustomBgm] 恢复已保存的 BGM:', saved.fileName)
    customBuffer = await graph.ctx.decodeAudioData(saved.buffer)
    hasCustomBgm = true
    playCustomBgm()
    return true
  } catch (err) {
    console.error('[CustomBgm] 恢复失败:', err)
    await removeFromDb()
    return false
  }
}

/** 从 File 对象加载 BGM */
export async function loadBgmFromFile(file: File): Promise<void> {
  console.log('[CustomBgm] 加载文件:', file.name, file.type || '(无MIME)')
  if (file.type && !file.type.startsWith('audio/') && file.type !== '') {
    throw new Error('请选择音频文件（MP3 / WAV / OGG 等），当前: ' + file.type)
  }
  const arrayBuffer = await file.arrayBuffer()
  await setCustomBgm(arrayBuffer, file.name)
}
