'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { PLANS, type PlanId } from '@/lib/plans'
import '../auth.css'

export default function SignupPage() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [plan, setPlan] = useState<PlanId>('decouverte')
  const [accountType, setAccountType] = useState<'member' | 'admin'>('member')
  const [adminCode, setAdminCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }
    const wantsAdmin = accountType === 'admin'
    if (wantsAdmin && !adminCode.trim()) {
      setError('Saisissez le code administrateur.')
      return
    }
    setLoading(true)
    try {
      const meta: Record<string, string> = { full_name: fullName.trim(), plan }
      if (wantsAdmin) meta.admin_code = adminCode.trim()
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: meta },
      })
      if (error) {
        // Un code faux bloque l'inscription côté base ; Supabase renvoie alors une erreur générique.
        setError(wantsAdmin && /database error/i.test(error.message)
          ? 'Code administrateur invalide.'
          : error.message)
        return
      }
      // Confirmation par e-mail désactivée dans Supabase : la session est renvoyée directement.
      if (data.session && data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle()
        router.push(profile?.role === 'admin' ? '/admin' : '/dashboard')
        return
      }
      setError(
        "Compte créé, mais Supabase n'a pas ouvert de session. Vérifiez que « Confirm email » est bien désactivé (Authentication > Sign In / Providers > Email)."
      )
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
        <Link className="btn btn-ghost sm" href="/login">Se connecter</Link>
      </header>

      <section className="au-card">
        <h1>Créer un compte</h1>
        <p className="muted">Créez votre espace et choisissez votre offre.</p>

        <form className="au-form" onSubmit={handleSubmit} noValidate>
          <div className="au-field">
            <label htmlFor="fullName">Nom complet</label>
            <input id="fullName" type="text" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Awa Diop" />
          </div>
          <div className="au-field">
            <label htmlFor="email">Adresse e-mail</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" />
          </div>
          <div className="au-field">
            <label htmlFor="password">Mot de passe</label>
            <input id="password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
            <small>8 caractères minimum.</small>
          </div>

          <fieldset className="au-plans">
            <legend>Type de compte</legend>
            <div className="au-types">
              <label className={`au-plan${accountType === 'member' ? ' on' : ''}`}>
                <input type="radio" name="accountType" checked={accountType === 'member'} onChange={() => setAccountType('member')} />
                <span><b>Utilisateur</b><small>Projets et tâches</small></span>
              </label>
              <label className={`au-plan${accountType === 'admin' ? ' on' : ''}`}>
                <input type="radio" name="accountType" checked={accountType === 'admin'} onChange={() => setAccountType('admin')} />
                <span><b>Administrateur</b><small>Gestion des comptes</small></span>
              </label>
            </div>
          </fieldset>

          {accountType === 'admin' && (
            <div className="au-field">
              <label htmlFor="adminCode">Code administrateur</label>
              <input id="adminCode" type="password" autoComplete="off" value={adminCode} onChange={(e) => setAdminCode(e.target.value)} />
              <small>Code secret fourni par le responsable du site.</small>
            </div>
          )}

          <fieldset className="au-plans">
            <legend>Votre abonnement</legend>
            {PLANS.map((p) => (
              <label key={p.id} className={`au-plan${plan === p.id ? ' on' : ''}`}>
                <input type="radio" name="plan" value={p.id} checked={plan === p.id} onChange={() => setPlan(p.id)} />
                <span><b>{p.name}</b><small>{p.detail}</small></span>
                <em>{p.price}</em>
              </label>
            ))}
            <small>Démo : aucun paiement ne sera demandé. Modifiable ensuite dans votre espace.</small>
          </fieldset>

          {error && <p className="au-msg err" role="alert">{error}</p>}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Création en cours…' : 'Créer mon compte'}
          </button>
        </form>

        <p className="au-alt">Déjà un compte ? <Link href="/login">Se connecter</Link></p>
      </section>
    </main>
  )
}
