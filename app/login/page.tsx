'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import '../auth.css'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) {
        setError('E-mail ou mot de passe incorrect.')
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle()

      router.push(profile?.role === 'admin' ? '/admin' : '/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur inattendue est survenue.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="au-page">
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <header className="au-top">
        <Link className="logo" href="/"><span className="logo-mark" />Fluxo</Link>
        <Link className="btn btn-ghost sm" href="/signup">Créer un compte</Link>
      </header>

      <section className="au-card">
        <h1>Connexion</h1>
        <p className="muted">Heureux de vous revoir. Connectez-vous à votre espace.</p>

        <form className="au-form" onSubmit={handleSubmit}>
          <div className="au-field">
            <label htmlFor="email">Adresse e-mail</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" />
          </div>
          <div className="au-field">
            <label htmlFor="password">Mot de passe</label>
            <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          {error && <p className="au-msg err" role="alert">{error}</p>}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        <p className="au-alt">Pas encore de compte ? <Link href="/signup">Créer un compte</Link></p>
      </section>
    </main>
  )
}
