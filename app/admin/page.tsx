'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { PLANS, getPlan, type PlanId } from '@/lib/plans'
import SignupChart from './signup-chart'
import '../auth.css'

type Role = 'member' | 'admin'
type Profile = {
  id: string
  email: string | null
  full_name: string | null
  role: Role
  plan: PlanId
  created_at: string
}
type Counts = Record<string, { projects: number; tasks: number }>

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const dateFr = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

function initials(p: Profile) {
  const src = (p.full_name || p.email || '?').trim()
  const parts = src.split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2)
  return letters.toUpperCase()
}

export default function AdminPage() {
  const router = useRouter()
  const [status, setStatus] = useState<'loading' | 'denied' | 'ready'>('loading')
  const [meId, setMeId] = useState<string | null>(null)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [counts, setCounts] = useState<Counts>({})
  const [now, setNow] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState<'all' | PlanId>('all')
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    setRefreshing(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }
      setMeId(user.id)

      const { data: me, error: meError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle<{ role: Role }>()
      if (meError) {
        setError(meError.message)
        setStatus('denied')
        return
      }
      if (me?.role !== 'admin') {
        setStatus('denied')
        return
      }

      const [prof, proj, tsk] = await Promise.all([
        supabase.from('profiles').select('id, email, full_name, role, plan, created_at').order('created_at', { ascending: false }),
        supabase.from('projects').select('owner_id'),
        supabase.from('tasks').select('owner_id'),
      ])
      const firstError = prof.error || proj.error || tsk.error
      if (firstError) setError(firstError.message)

      const c: Counts = {}
      for (const row of (proj.data as { owner_id: string }[]) ?? []) {
        c[row.owner_id] ??= { projects: 0, tasks: 0 }
        c[row.owner_id].projects++
      }
      for (const row of (tsk.data as { owner_id: string }[]) ?? []) {
        c[row.owner_id] ??= { projects: 0, tasks: 0 }
        c[row.owner_id].tasks++
      }

      setProfiles((prof.data as Profile[]) ?? [])
      setCounts(c)
      setNow(Date.now())
      setStatus('ready')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur inattendue est survenue.')
      setStatus((s) => (s === 'loading' ? 'denied' : s))
    } finally {
      setRefreshing(false)
    }
  }, [router])

  useEffect(() => {
    // Chargement initial des données depuis Supabase (système externe).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  async function logout() {
    await supabase.auth.signOut()
    router.replace('/')
  }

  async function updateProfile(p: Profile, patch: Partial<Pick<Profile, 'role' | 'plan'>>, question: string) {
    if (!window.confirm(question)) return
    setError(null)
    setBusyId(p.id)
    try {
      const { data, error } = await supabase.from('profiles').update(patch).eq('id', p.id).select('id')
      if (error) {
        setError(error.message)
        return
      }
      if (!data?.length) {
        setError("La modification n'a pas été enregistrée (droits insuffisants ?).")
        return
      }
      setProfiles((list) => list.map((x) => (x.id === p.id ? { ...x, ...patch } : x)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur inattendue est survenue.')
    } finally {
      setBusyId(null)
    }
  }

  async function deleteUser(p: Profile) {
    const who = p.full_name || p.email || 'cet utilisateur'
    if (!window.confirm(`Supprimer définitivement le compte de ${who} ?\nSes projets et ses tâches seront aussi supprimés.`)) return
    setError(null)
    setBusyId(p.id)
    try {
      const { error } = await supabase.rpc('admin_delete_user', { target: p.id })
      if (error) {
        setError(error.message)
        return
      }
      setProfiles((list) => list.filter((x) => x.id !== p.id))
      setCounts((c) => {
        const next = { ...c }
        delete next[p.id]
        return next
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur inattendue est survenue.')
    } finally {
      setBusyId(null)
    }
  }

  function changePlan(p: Profile, plan: PlanId) {
    if (plan === p.plan) return
    const who = p.full_name || p.email || 'cet utilisateur'
    void updateProfile(p, { plan }, `Passer ${who} à l'offre ${getPlan(plan).name} ?`)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return profiles.filter((p) => {
      if (planFilter !== 'all' && p.plan !== planFilter) return false
      if (!q) return true
      return (p.full_name ?? '').toLowerCase().includes(q) || (p.email ?? '').toLowerCase().includes(q)
    })
  }, [profiles, search, planFilter])

  const signupDates = useMemo(() => profiles.map((p) => p.created_at), [profiles])

  const stats = useMemo(() => {
    const since = now === null ? null : now - WEEK_MS
    const byPlan = Object.fromEntries(PLANS.map((pl) => [pl.id, 0])) as Record<PlanId, number>
    for (const p of profiles) byPlan[getPlan(p.plan).id]++
    return {
      total: profiles.length,
      recent: since === null ? 0 : profiles.filter((p) => new Date(p.created_at).getTime() >= since).length,
      admins: profiles.filter((p) => p.role === 'admin').length,
      paying: byPlan.equipe + byPlan.entreprise,
      byPlan,
    }
  }, [profiles, now])

  if (status === 'loading') {
    return (
      <main className="au-page">
        <section className="au-card"><p className="muted">Vérification de vos droits…</p></section>
      </main>
    )
  }

  if (status === 'denied') {
    return (
      <main className="au-page">
        <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
        <section className="au-card">
          <h1>Accès réservé</h1>
          <p className="muted">Cette page est réservée aux administrateurs.</p>
          {error && <p className="au-msg err" role="alert">{error}</p>}
          <div className="au-actions">
            <Link className="btn btn-primary" href="/dashboard">Retour au tableau de bord</Link>
            <button className="btn btn-ghost" type="button" onClick={logout}>Se déconnecter</button>
          </div>
        </section>
      </main>
    )
  }

  return (
    <div className="ad-page">
      <header className="ad-bar">
        <Link className="logo" href="/"><span className="logo-mark" />Fluxo</Link>
        <div className="ad-bar-actions">
          <Link className="btn btn-ghost sm" href="/dashboard">Mon espace</Link>
          <button className="btn btn-ghost sm" type="button" onClick={() => void load()} disabled={refreshing}>
            {refreshing ? 'Actualisation…' : 'Actualiser'}
          </button>
          <button className="btn btn-dark sm" type="button" onClick={logout}>Se déconnecter</button>
        </div>
      </header>

      <main className="ad-wrap">
        <div className="ad-head">
          <h1>Administration</h1>
          <p className="muted">Utilisateurs inscrits, abonnements et activité.</p>
        </div>

        <section className="ad-stats" aria-label="Statistiques">
          <div className="ad-stat"><b>{stats.total}</b><span>comptes au total</span></div>
          <div className="ad-stat"><b>{stats.recent}</b><span>nouveaux sur 7 jours</span></div>
          <div className="ad-stat"><b>{stats.paying}</b><span>abonnés payants</span></div>
          <div className="ad-stat"><b>{stats.admins}</b><span>administrateur{stats.admins > 1 ? 's' : ''}</span></div>
        </section>

        {now !== null && <SignupChart dates={signupDates} now={now} />}

        <div className="ad-plans" role="group" aria-label="Filtrer par abonnement">
          <button type="button" className={planFilter === 'all' ? 'on' : ''} onClick={() => setPlanFilter('all')}>
            Tous <span>{stats.total}</span>
          </button>
          {PLANS.map((pl) => (
            <button key={pl.id} type="button" className={planFilter === pl.id ? 'on' : ''} onClick={() => setPlanFilter(pl.id)}>
              {pl.name} <span>{stats.byPlan[pl.id]}</span>
            </button>
          ))}
        </div>

        {error && <p className="au-msg err" role="alert">{error}</p>}

        <input
          className="ad-search"
          type="search"
          placeholder="Rechercher par nom ou e-mail…"
          aria-label="Rechercher un utilisateur"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th scope="col">Utilisateur</th>
                <th scope="col">Abonnement</th>
                <th scope="col">Activité</th>
                <th scope="col">Rôle</th>
                <th scope="col">Inscription</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="ad-empty">Aucun utilisateur trouvé.</td></tr>
              ) : (
                filtered.map((p) => {
                  const isMe = p.id === meId
                  const c = counts[p.id] ?? { projects: 0, tasks: 0 }
                  const plan = getPlan(p.plan)
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="ad-user">
                          <span className="ad-avatar" aria-hidden="true">{initials(p)}</span>
                          <div>
                            <b>{p.full_name || 'Sans nom'}</b>
                            <small>{p.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <select
                          className={`ad-plan-select plan-${plan.id}`}
                          aria-label={`Abonnement de ${p.full_name || p.email}`}
                          value={plan.id}
                          disabled={busyId === p.id}
                          onChange={(e) => changePlan(p, e.target.value as PlanId)}
                        >
                          {PLANS.map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
                        </select>
                        <small className="ad-sub">{plan.price}</small>
                      </td>
                      <td>
                        <span className="ad-activity">
                          {c.projects} projet{c.projects > 1 ? 's' : ''}<br />
                          <small>{c.tasks} tâche{c.tasks > 1 ? 's' : ''}</small>
                        </span>
                      </td>
                      <td>
                        <span className={p.role === 'admin' ? 'badge-admin' : 'badge-member'}>
                          {p.role === 'admin' ? 'Admin' : 'Membre'}
                        </span>
                      </td>
                      <td>{dateFr.format(new Date(p.created_at))}</td>
                      <td>
                        <button
                          className="btn sm ad-delete"
                          type="button"
                          disabled={isMe || busyId === p.id}
                          onClick={() => deleteUser(p)}
                        >
                          {isMe ? "C'est vous" : busyId === p.id ? 'Suppression…' : 'Supprimer le compte'}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}
