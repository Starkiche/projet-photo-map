// Google Identity Services (bouton « Continuer avec Google », GoogleSignInButton.vue) : script de
// Google chargé une seule fois pour toute l'application, à la première demande.

export interface GoogleAccountsId {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void
  renderButton: (element: HTMLElement, options: Record<string, unknown>) => void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } }
  }
}

export const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

let scriptPromise: Promise<GoogleAccountsId> | null = null

export const loadGoogleIdentity = (): Promise<GoogleAccountsId> =>
  (scriptPromise ??= new Promise<GoogleAccountsId>((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve(window.google.accounts.id)
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google Identity Services unavailable')))
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('Google Identity Services unavailable'))
    }
    document.head.appendChild(script)
  }))
