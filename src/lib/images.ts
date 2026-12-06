// Image upload and display. Pictures are shrunk in the browser before they are stored, then kept in
// Supabase Storage (cloud mode, private bucket, read through short-lived signed links) or as data URLs
// in this browser. Documents refer to library images as `akis-image://<id>`, so a link never expires.
import { useEffect, useState } from 'react'
import type { ImageAsset } from '../types'
import { useImages } from '../store/images'
import { useCloud } from '../store/cloud'
import { cloudEnabled, supabase } from './cloud/config'
import { uid } from './id'

export const IMAGE_BUCKET = 'images'
export const IMAGE_SCHEME = 'akis-image://'
/** Longest side after shrinking: sharp on any screen, small enough to load fast on a phone. */
const MAX_SIDE = 2000
const MAX_INPUT_BYTES = 30 * 1024 * 1024

export const imageRef = (id: string) => `${IMAGE_SCHEME}${id}`
export const refId = (url: string) => (url.startsWith(IMAGE_SCHEME) ? url.slice(IMAGE_SCHEME.length) : null)

interface Prepared {
  blob: Blob
  width: number
  height: number
  ext: string
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
}

async function readSize(blob: Blob) {
  const bmp = await createImageBitmap(blob)
  const size = { width: bmp.width, height: bmp.height }
  bmp.close()
  return size
}

/** Shrinks big photos and re-encodes them as WebP (JPEG where the browser can't); GIFs stay as they are so they keep moving. */
async function prepare(file: File): Promise<Prepared> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') throw new Error('Yalnızca fotoğraf ve görsel dosyaları eklenebilir.')
  if (file.size > MAX_INPUT_BYTES) throw new Error('Bu görsel çok büyük (en fazla 30 MB).')
  if (file.type === 'image/gif') return { blob: file, ext: 'gif', ...(await readSize(file)) }

  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file)
  } catch {
    throw new Error('Bu görsel açılamadı. JPG, PNG, WebP ya da GIF deneyin.')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const width = Math.round(bmp.width * scale)
  const height = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, width, height)
  bmp.close()

  let blob = await canvasBlob(canvas, 'image/webp', 0.86)
  let ext = 'webp'
  if (!blob || blob.type !== 'image/webp') {
    // Safari can't encode WebP. PNG keeps transparency for PNG sources; photos go to JPEG.
    const png = file.type === 'image/png'
    blob = await canvasBlob(canvas, png ? 'image/png' : 'image/jpeg', 0.86)
    ext = png ? 'png' : 'jpg'
  }
  if (!blob) throw new Error('Görsel hazırlanamadı.')
  return { blob, width, height, ext }
}

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(new Error('Görsel okunamadı.'))
    r.readAsDataURL(blob)
  })

async function store(prepared: Prepared, path: string) {
  if (!supabase) throw new Error('Veritabanı bağlı değil.')
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, prepared.blob, {
    contentType: prepared.blob.type,
    cacheControl: '31536000',
  })
  if (error) {
    console.error('Akış: görsel yüklenemedi', error)
    throw new Error(
      /bucket/i.test(error.message)
        ? 'Görsel deposu henüz kurulmamış. supabase/schema.sql dosyasını Supabase’de bir kez çalıştırın.'
        : 'Görsel yüklenemedi. İnternet bağlantını kontrol et.',
    )
  }
}

/** Adds a picture to the open workspace's library and returns it. */
export async function uploadImage(file: File): Promise<ImageAsset> {
  const prepared = await prepare(file)
  const id = uid()
  const base = {
    id,
    name: file.name.replace(/\.[^.]+$/, '') || 'Görsel',
    width: prepared.width,
    height: prepared.height,
    size: prepared.blob.size,
    createdAt: new Date().toISOString(),
  }
  let asset: ImageAsset
  if (cloudEnabled) {
    const workspace = useCloud.getState().workspace
    if (!workspace) throw new Error('Önce bir alan açılmalı.')
    const path = `${workspace}/${id}.${prepared.ext}`
    await store(prepared, path)
    asset = { ...base, path }
  } else {
    asset = { ...base, data: await asDataUrl(prepared.blob) }
  }
  try {
    useImages.getState().addImage(asset)
  } catch {
    throw new Error('Tarayıcının depolama alanı doldu. Bazı görselleri silmeyi deneyin.')
  }
  return asset
}

/** Uploads a photo that is not part of the library (a message's), returning its Storage path. */
export async function uploadLoose(file: File, folder: string) {
  const prepared = await prepare(file)
  const path = `${folder}/${uid()}.${prepared.ext}`
  await store(prepared, path)
  return path
}

export async function deleteImage(asset: ImageAsset) {
  useImages.getState().removeImage(asset.id)
  if (asset.path && supabase) await supabase.storage.from(IMAGE_BUCKET).remove([asset.path])
}

// Signed links last a day; a link is reused until an hour before it runs out.
const SIGNED_FOR_S = 24 * 3600
const signed = new Map<string, { url: string; until: number }>()
const pendingSign = new Map<string, Promise<string | null>>()

export function signedUrl(path: string): Promise<string | null> {
  const hit = signed.get(path)
  if (hit && hit.until > Date.now()) return Promise.resolve(hit.url)
  const waiting = pendingSign.get(path)
  if (waiting) return waiting
  const job = (async () => {
    if (!supabase) return null
    const { data, error } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrl(path, SIGNED_FOR_S)
    pendingSign.delete(path)
    if (error || !data) return null
    signed.set(path, { url: data.signedUrl, until: Date.now() + (SIGNED_FOR_S - 3600) * 1000 })
    return data.signedUrl
  })()
  pendingSign.set(path, job)
  return job
}

export const findImage = (id: string) => useImages.getState().images.find((i) => i.id === id)

/** A displayable URL for a library image. */
export async function assetUrl(asset: ImageAsset) {
  if (asset.data) return asset.data
  return asset.path ? signedUrl(asset.path) : null
}

/** Resolves `akis-image://` links (and passes any other link through); used by the page editor. */
export async function resolveImageUrl(url: string) {
  const id = refId(url)
  if (!id) return url
  const asset = findImage(id)
  return (asset && (await assetUrl(asset))) ?? ''
}

/** The URL to show for a library image, once it is known. */
export function useImageSrc(id?: string) {
  const asset = useImages((s) => (id ? s.images.find((i) => i.id === id) : undefined))
  const [src, setSrc] = useState<string | null>(asset?.data ?? null)
  useEffect(() => {
    let live = true
    if (!asset) return setSrc(null)
    void assetUrl(asset).then((u) => live && setSrc(u))
    return () => {
      live = false
    }
  }, [asset])
  return src
}

/** The URL for a Storage path outside the library (message photos). */
export function useSignedSrc(path?: string) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    if (!path) return setSrc(null)
    void signedUrl(path).then((u) => live && setSrc(u))
    return () => {
      live = false
    }
  }, [path])
  return src
}

/** Saves an image to the device under a readable name. */
export async function downloadImage(src: string, name: string) {
  const blob = await (await fetch(src)).blob()
  const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg'
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${name}.${ext}`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
