import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { dataStorage } from '../lib/storage'
import type { ImageAsset } from '../types'

interface ImagesState {
  images: ImageAsset[]
  addImage: (image: ImageAsset) => void
  renameImage: (id: string, name: string) => void
  removeImage: (id: string) => void
}

// The image library of the open workspace. Files live in Storage (cloud) or as data URLs (this browser).
export const useImages = create<ImagesState>()(
  persist(
    (set) => ({
      images: [],
      addImage: (image) => set((s) => ({ images: [...s.images, image] })),
      renameImage: (id, name) => set((s) => ({ images: s.images.map((i) => (i.id === id ? { ...i, name } : i)) })),
      removeImage: (id) => set((s) => ({ images: s.images.filter((i) => i.id !== id) })),
    }),
    { name: 'akis-images', storage: dataStorage },
  ),
)
