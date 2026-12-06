import { useCloud } from '../../store/cloud'
import { useUI } from '../../store/ui'
import { PEOPLE, personByEmail, supabase, type PersonId, type WorkspaceId } from './config'
import { closeWorkspace, openWorkspace } from './sync'
import { startGlobal, stopGlobal } from './global'
import { cacheClear } from './cache'

// Kept for the session only: a refresh stays in the same workspace, reopening the app starts in your own.
const LAST_WORKSPACE = 'akis-workspace'

function rememberedWorkspace(person: PersonId): WorkspaceId {
  try {
    const saved = sessionStorage.getItem(LAST_WORKSPACE)
    if (saved === 'ilhan' || saved === 'sedef') return saved
  } catch {
    /* storage unavailable */
  }
  return person
}

export function switchWorkspace(ws: WorkspaceId) {
  const cloud = useCloud.getState()
  if (cloud.workspace === ws) return
  try {
    sessionStorage.setItem(LAST_WORKSPACE, ws)
  } catch {
    /* storage unavailable */
  }
  useUI.getState().openTask(null)
  cloud.setWorkspace(ws)
  void openWorkspace(ws)
}

function onSignedIn(email?: string) {
  const person = personByEmail(email)
  const cloud = useCloud.getState()
  if (!person) {
    // Signed in with an account that isn't one of the two people; the database would refuse it anyway.
    void supabase?.auth.signOut()
    cloud.setPerson(null)
    return
  }
  if (cloud.person === person.id) return
  cloud.setPerson(person.id)
  const ws = rememberedWorkspace(person.id)
  cloud.setWorkspace(ws)
  void openWorkspace(ws)
  void startGlobal()
}

/**
 * The email of the session Supabase saved on this device, read without waiting for Supabase to check
 * it. Supabase keeps it under `sb-<project>-auth-token`.
 */
function savedEmail(): string | undefined {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || !/^sb-.+-auth-token$/.test(key)) continue
      const email = (JSON.parse(localStorage.getItem(key) ?? 'null') as { user?: { email?: string } } | null)?.user?.email
      if (email) return email
    }
  } catch {
    /* unreadable: fall back to waiting */
  }
  return undefined
}

function signedOut() {
  closeWorkspace()
  stopGlobal()
  useCloud.setState({ person: null, workspace: null })
}

/** Restores a saved session and follows sign-ins and sign-outs. Call once at startup. */
export function initAuth() {
  if (!supabase) return
  // Opening the app should not wait for the session check (which may renew the token over the
  // network): start with the saved session at once. Requests made meanwhile wait for Supabase to be ready.
  const email = savedEmail()
  if (email) onSignedIn(email)
  void supabase.auth.getSession().then(({ data }) => {
    if (data.session) onSignedIn(data.session.user.email)
    else if (useCloud.getState().person) signedOut()
    else useCloud.getState().setPerson(null)
  })
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session) onSignedIn(session.user.email)
    if (event === 'SIGNED_OUT') signedOut()
  })
}

export async function signIn(person: PersonId, password: string) {
  if (!supabase) return
  const email = PEOPLE.find((p) => p.id === person)!.email
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    throw new Error(
      error.message.includes('Invalid login') ? 'Şifre yanlış.' : 'Giriş yapılamadı. İnternet bağlantını kontrol et.',
    )
  }
}

export async function signOut() {
  try {
    sessionStorage.removeItem(LAST_WORKSPACE)
  } catch {
    /* storage unavailable */
  }
  await supabase?.auth.signOut()
  await cacheClear()
}
