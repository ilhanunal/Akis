import { createClient } from '@supabase/supabase-js'
import { PEOPLE, cleanSupabaseUrl, type PersonId } from './people'

export { PEOPLE, personByEmail, personOf, otherThan, type PersonId } from './people'

/** Each person has a workspace of their own; there is no shared one any more. */
export type WorkspaceId = PersonId

export const WORKSPACES: { id: WorkspaceId; name: string; title: string; within: string; color: string }[] = [
  { id: 'ilhan', name: 'İlhan', title: "İlhan'ın alanı", within: "İlhan'ın alanındaki", color: PEOPLE[0].color },
  { id: 'sedef', name: 'Sedef', title: "Sedef'in alanı", within: "Sedef'in alanındaki", color: PEOPLE[1].color },
]

/**
 * Rows that belong to both people (messages, answers to the day's question) keep the workspace value
 * of the former shared workspace. Nothing opens it as a workspace any more; the shared loader reads them.
 */
export const SHARED = 'ortak'

// Supabase's Data API page shows the URL with "/rest/v1/" appended; the client needs the bare project URL.
const url = cleanSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)
const key = import.meta.env.VITE_SUPABASE_KEY?.trim()

/**
 * Without these variables the app runs as before: everything stays in this browser.
 * With them, data lives in Supabase and only the people above can sign in.
 */
export const supabase = url && key ? createClient(url, key) : null
export const cloudEnabled = supabase !== null
