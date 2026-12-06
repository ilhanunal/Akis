import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { dataStorage } from '../lib/storage'
import type { Page } from '../types'
import { uid } from '../lib/id'
import { useTasks } from './tasks'

interface PagesState {
  pages: Page[]
  addPage: (parentId?: string, init?: Partial<Page>) => Page
  updatePage: (id: string, patch: Partial<Page>) => void
  /** Moves a page and its subpages to the trash; nothing is lost until the trash is emptied. */
  trashPage: (id: string) => void
  restorePage: (id: string) => void
  /** Deletes for good: the page, its subpages and their links from tasks. */
  deletePage: (id: string) => void
  emptyTrash: () => void
  movePage: (id: string, parentId?: string) => void
}

export const descendantIds = (pages: Page[], id: string): string[] => {
  const kids = pages.filter((p) => p.parentId === id).map((p) => p.id)
  return [...kids, ...kids.flatMap((k) => descendantIds(pages, k))]
}

export const pageTitle = (p?: Page) => p?.title.trim() || 'Adsız sayfa'

/** Pages that are not in the trash. */
export function useLivePages() {
  const pages = usePages((s) => s.pages)
  return useMemo(() => pages.filter((p) => !p.trashedAt), [pages])
}

/** Pages in the trash, only those deleted directly (their subpages go and come back with them). */
export function useTrash() {
  const pages = usePages((s) => s.pages)
  return useMemo(() => {
    const at = new Map(pages.map((p) => [p.id, p.trashedAt]))
    return pages
      .filter((p) => p.trashedAt && (!p.parentId || at.get(p.parentId) !== p.trashedAt))
      .sort((a, b) => b.trashedAt!.localeCompare(a.trashedAt!))
  }, [pages])
}

/** The words of a page's blocks, for searching inside pages. */
export function pageText(page: Page): string {
  const out: string[] = []
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== 'object') return
    const n = node as Record<string, unknown>
    if (typeof n.text === 'string') out.push(n.text)
    if (typeof n.content === 'string') out.push(n.content)
    else if (n.content) walk(n.content)
    if (n.children) walk(n.children)
    // Table cells nest their text a level deeper.
    if (n.rows) walk(n.rows)
    if (n.cells) walk(n.cells)
  }
  walk(page.content)
  return out.join(' ')
}

export const usePages = create<PagesState>()(
  persist(
    (set, get) => ({
      pages: [],
      addPage: (parentId, init) => {
        const now = new Date().toISOString()
        const page: Page = {
          id: uid(),
          title: '',
          icon: '📄',
          content: [],
          favorite: false,
          createdAt: now,
          updatedAt: now,
          ...init,
          parentId,
        }
        set((s) => ({ pages: [...s.pages, page] }))
        return page
      },
      updatePage: (id, patch) =>
        set((s) => ({
          pages: s.pages.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)),
        })),
      trashPage: (id) => {
        const now = new Date().toISOString()
        const doomed = new Set([id, ...descendantIds(get().pages, id)])
        set((s) => ({ pages: s.pages.map((p) => (doomed.has(p.id) && !p.trashedAt ? { ...p, trashedAt: now } : p)) }))
      },
      restorePage: (id) => {
        const pages = get().pages
        const page = pages.find((p) => p.id === id)
        if (!page?.trashedAt) return
        const back = new Set([id, ...descendantIds(pages, id).filter((d) => pages.find((p) => p.id === d)?.trashedAt === page.trashedAt)])
        // A parent still in the trash can't hold it; the page comes back at the top level instead.
        const parentGone = !!page.parentId && !!pages.find((p) => p.id === page.parentId)?.trashedAt
        set((s) => ({
          pages: s.pages.map((p) =>
            back.has(p.id) ? { ...p, trashedAt: undefined, ...(p.id === id && parentGone ? { parentId: undefined } : {}) } : p,
          ),
        }))
      },
      emptyTrash: () => {
        const { pages, deletePage } = get()
        pages.filter((p) => p.trashedAt && !pages.find((x) => x.id === p.parentId)?.trashedAt).forEach((p) => deletePage(p.id))
      },
      deletePage: (id) => {
        const doomed = new Set([id, ...descendantIds(get().pages, id)])
        set((s) => ({ pages: s.pages.filter((p) => !doomed.has(p.id)) }))
        // Tasks outlive their page; they just lose the link.
        const tasks = useTasks.getState()
        tasks.tasks.filter((t) => t.pageId && doomed.has(t.pageId)).forEach((t) => tasks.updateTask(t.id, { pageId: undefined }))
      },
      movePage: (id, parentId) => {
        if (parentId && (parentId === id || descendantIds(get().pages, id).includes(parentId))) return
        set((s) => ({ pages: s.pages.map((p) => (p.id === id ? { ...p, parentId } : p)) }))
      },
    }),
    { name: 'akis-pages', storage: dataStorage },
  ),
)
