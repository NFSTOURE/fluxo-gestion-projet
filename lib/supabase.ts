import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'

// Les noms doivent être écrits en entier pour que Next.js les injecte dans le code client.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

let client: SupabaseClient | null = null

function getClient(): SupabaseClient {
  if (client) return client
  const missing = [
    !url && 'NEXT_PUBLIC_SUPABASE_URL',
    !anonKey && 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  ].filter(Boolean)
  if (missing.length) {
    throw new Error(
      `Configuration Supabase incomplète : ${missing.join(' et ')} manquant(e) dans .env.local. ` +
        'Renseignez la valeur puis redémarrez « npm run dev ».'
    )
  }
  client = createBrowserClient(url!, anonKey!)
  return client
}

// Client créé à la première utilisation : le build et le pré-rendu ne plantent pas
// si .env.local est encore vide, l'erreur claire apparaît au premier appel.
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const c = getClient()
    const value = Reflect.get(c, prop, c)
    return typeof value === 'function' ? value.bind(c) : value
  },
})
