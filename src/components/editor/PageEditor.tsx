import { useCallback, useEffect, useRef, useState } from 'react'
import type { PartialBlock } from '@blocknote/core'
import { useCreateBlockNote } from '@blocknote/react'
import { BlockNoteView } from '@blocknote/mantine'
import '@blocknote/mantine/style.css'
import { RefreshCw } from 'lucide-react'
import { usePages } from '../../store/pages'
import { useResolvedTheme } from '../../lib/theme'
import { tr } from './trLocale'
import { imageRef, resolveImageUrl, uploadImage } from '../../lib/images'

/** Editor uploads go to the image library, so the same pictures can be reused anywhere. */
async function uploadFile(file: File) {
  return imageRef((await uploadImage(file)).id)
}

interface Props {
  pageId: string
  /** The page's content in the store; when it changes from elsewhere the editor follows. */
  content: unknown[]
}

const EMPTY: PartialBlock[] = [{ type: 'paragraph' }]

/** Notion-style block editor for one page. Mount with `key={pageId}` so switching pages starts fresh. */
export function PageEditor({ pageId, content }: Props) {
  const theme = useResolvedTheme()
  const updatePage = usePages((s) => s.updatePage)
  const editor = useCreateBlockNote({
    dictionary: tr,
    initialContent: content.length ? (content as PartialBlock[]) : undefined,
    uploadFile,
    resolveFileUrl: resolveImageUrl,
    tables: { headers: true, cellBackgroundColor: true, cellTextColor: true, splitCells: true },
  })

  // The content this editor last loaded or saved. A different one in the store came from somewhere
  // else: the other person's edit, or the database replacing this device's saved copy on open.
  const known = useRef(content)
  // True from a keystroke until it is saved.
  const dirty = useRef(false)
  const applying = useRef(false)
  const [incoming, setIncoming] = useState(false)

  // Saving on every keystroke would rewrite the page constantly; batch edits briefly instead.
  const timer = useRef<number | undefined>(undefined)
  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    const doc = editor.document
    known.current = doc
    updatePage(pageId, { content: doc })
  }, [editor, pageId, updatePage])
  useEffect(() => flush, [flush])

  const applyIncoming = useCallback(() => {
    const latest = usePages.getState().pages.find((p) => p.id === pageId)?.content
    setIncoming(false)
    if (!latest || latest === known.current) return
    applying.current = true
    try {
      editor.replaceBlocks(editor.document, latest.length ? (latest as PartialBlock[]) : EMPTY)
    } finally {
      applying.current = false
    }
    known.current = latest
  }, [editor, pageId])

  useEffect(() => {
    if (content === known.current) {
      setIncoming(false)
      return
    }
    // Replacing the document under the cursor would throw away what is being typed: wait, and offer it.
    if (dirty.current || editor.isFocused()) setIncoming(true)
    else applyIncoming()
  }, [content, editor, applyIncoming])

  return (
    <div
      onBlur={() => {
        flush()
        // Menus and toolbars take focus for a moment; only a real leave brings in the newer version.
        if (incoming)
          window.setTimeout(() => {
            if (!editor.isFocused() && !dirty.current) applyIncoming()
          }, 300)
      }}
    >
      {incoming && (
        <div role="status" className="mx-[54px] mb-3 flex items-center gap-3 rounded-md border border-line bg-sunken px-3 py-2 text-sm max-md:mx-4">
          <span className="flex-1 text-muted">Bu sayfa başka bir yerde değişti.</span>
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              dirty.current = false
              window.clearTimeout(timer.current)
              applyIncoming()
            }}
            className="flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 font-medium hover:bg-line"
          >
            <RefreshCw className="size-3.5" /> Güncel hâli getir
          </button>
        </div>
      )}
      <BlockNoteView
        editor={editor}
        theme={theme}
        onChange={() => {
          if (applying.current) return
          dirty.current = true
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(flush, 400)
        }}
      />
    </div>
  )
}
