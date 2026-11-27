'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { PLANS, getPlan, type PlanId } from '@/lib/plans'
import '../auth.css'

type Status = 'a_faire' | 'en_cours' | 'termine'
type Project = { id: string; name: string; description: string | null; created_at: string }
type Task = { id: string; project_id: string; title: string; status: Status; due_date: string | null; created_at: string }
type Profile = { full_name: string | null; role: 'member' | 'admin'; plan: PlanId }

const COLUMNS: { id: Status; label: string }[] = [
  { id: 'a_faire', label: 'À faire' },
  { id: 'en_cours', label: 'En cours' },
  { id: 'termine', label: 'Terminé' },
]
const ORDER: Status[] = ['a_faire', 'en_cours', 'termine']
const dueFr = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

function errText(err: unknown) {
  return err instanceof Error ? err.message : 'Une erreur inattendue est survenue.'
}

export default function DashboardPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [showPlans, setShowPlans] = useState(false)
  const [savingPlan, setSavingPlan] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectDesc, setProjectDesc] = useState('')
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDue, setTaskDue] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          router.replace('/login')
          return
        }
        // owner_id filtré explicitement : un admin a le droit de lire les projets de tous.
        const [prof, proj, tsk] = await Promise.all([
          supabase.from('profiles').select('full_name, role, plan').eq('id', user.id).maybeSingle<Profile>(),
          supabase.from('projects').select('id, name, description, created_at').eq('owner_id', user.id).order('created_at'),
          supabase.from('tasks').select('id, project_id, title, status, due_date, created_at').eq('owner_id', user.id).order('created_at'),
        ])
        if (!active) return
        const firstError = prof.error || proj.error || tsk.error
        if (firstError) setError(firstError.message)
        const list = (proj.data as Project[]) ?? []
        setUserId(user.id)
        setEmail(user.email ?? '')
        setProfile(prof.data ?? { full_name: null, role: 'member', plan: 'decouverte' })
        setProjects(list)
        setTasks((tsk.data as Task[]) ?? [])
        setSelectedId(list[0]?.id ?? null)
      } catch (err) {
        if (active) setError(errText(err))
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [router])

  const plan = getPlan(profile?.plan)
  const limitReached = plan.maxProjects !== null && projects.length >= plan.maxProjects
  const selected = projects.find((p) => p.id === selectedId) ?? null
  const projectTasks = useMemo(() => tasks.filter((t) => t.project_id === selectedId), [tasks, selectedId])
  const doneCount = tasks.filter((t) => t.status === 'termine').length
  const progress = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0

  function countFor(projectId: string) {
    const list = tasks.filter((t) => t.project_id === projectId)
    return { total: list.length, done: list.filter((t) => t.status === 'termine').length }
  }

  async function logout() {
    await supabase.auth.signOut()
    router.replace('/login')
  }

  async function changePlan(id: PlanId) {
    if (!profile || id === profile.plan) { setShowPlans(false); return }
    setError(null); setNotice(null); setSavingPlan(true)
    try {
      const { error } = await supabase.rpc('choose_plan', { new_plan: id })
      if (error) { setError(error.message); return }
      setProfile({ ...profile, plan: id })
      setShowPlans(false)
      const next = getPlan(id)
      setNotice(`Votre abonnement est maintenant : ${next.name}.`)
    } catch (err) {
      setError(errText(err))
    } finally {
      setSavingPlan(false)
    }
  }

  async function createProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const name = projectName.trim()
    if (!name || !userId) return
    if (limitReached) {
      setError(`L'offre ${plan.name} est limitée à ${plan.maxProjects} projets. Passez à l'offre Équipe pour en créer davantage.`)
      return
    }
    setError(null); setNotice(null); setBusy(true)
    try {
      const { data, error } = await supabase
        .from('projects')
        .insert({ name, description: projectDesc.trim() || null })
        .select('id, name, description, created_at')
        .single<Project>()
      if (error) {
        setError(/row-level security/i.test(error.message)
          ? `Création refusée : limite de l'offre ${plan.name} atteinte.`
          : error.message)
        return
      }
      setProjects((list) => [...list, data])
      setSelectedId(data.id)
      setProjectName(''); setProjectDesc('')
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  async function deleteProject(p: Project) {
    if (!window.confirm(`Supprimer le projet « ${p.name} » et toutes ses tâches ?`)) return
    setError(null); setNotice(null)
    try {
      const { error } = await supabase.from('projects').delete().eq('id', p.id)
      if (error) { setError(error.message); return }
      const rest = projects.filter((x) => x.id !== p.id)
      setProjects(rest)
      setTasks((list) => list.filter((t) => t.project_id !== p.id))
      setSelectedId(rest[0]?.id ?? null)
    } catch (err) {
      setError(errText(err))
    }
  }

  async function createTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const title = taskTitle.trim()
    if (!title || !selectedId) return
    setError(null); setNotice(null); setBusy(true)
    try {
      const { data, error } = await supabase
        .from('tasks')
        .insert({ project_id: selectedId, title, due_date: taskDue || null })
        .select('id, project_id, title, status, due_date, created_at')
        .single<Task>()
      if (error) { setError(error.message); return }
      setTasks((list) => [...list, data])
      setTaskTitle(''); setTaskDue('')
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  async function moveTask(t: Task, dir: -1 | 1) {
    const next = ORDER[ORDER.indexOf(t.status) + dir]
    if (!next) return
    setError(null)
    const before = tasks
    setTasks((list) => list.map((x) => (x.id === t.id ? { ...x, status: next } : x)))
    try {
      const { error } = await supabase.from('tasks').update({ status: next }).eq('id', t.id)
      if (error) { setTasks(before); setError(error.message) }
    } catch (err) {
      setTasks(before); setError(errText(err))
    }
  }

  async function deleteTask(t: Task) {
    if (!window.confirm(`Supprimer la tâche « ${t.title} » ?`)) return
    setError(null)
    try {
      const { error } = await supabase.from('tasks').delete().eq('id', t.id)
      if (error) { setError(error.message); return }
      setTasks((list) => list.filter((x) => x.id !== t.id))
    } catch (err) {
      setError(errText(err))
    }
  }

  if (loading) {
    return (
      <main className="au-page">
        <section className="au-card"><p className="muted">Chargement de votre espace…</p></section>
      </main>
    )
  }

  const name = profile?.full_name || email || 'utilisateur'

  return (
    <div className="ad-page">
      <header className="ad-bar">
        <Link className="logo" href="/"><span className="logo-mark" />Fluxo</Link>
        <div className="ad-bar-actions">
          {profile?.role === 'admin' && <Link className="btn btn-primary sm" href="/admin">Espace administrateur</Link>}
          <button className="btn btn-dark sm" type="button" onClick={logout}>Se déconnecter</button>
        </div>
      </header>

      <main className="ad-wrap">
        <div className="ad-head">
          <h1>Bienvenue, {name}</h1>
          <p className="muted">Votre espace personnel : abonnement, projets et tâches.</p>
        </div>

        {error && <p className="au-msg err" role="alert">{error}</p>}
        {notice && <p className="au-msg ok" role="status">{notice}</p>}

        <section className="db-top">
          <article className="db-plan">
            <div className="db-plan-head">
              <span className="muted">Votre abonnement</span>
              <span className={`badge-plan plan-${plan.id}`}>{plan.name}</span>
            </div>
            <p className="db-price">{plan.price}</p>
            <ul className="db-feats">{plan.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <p className="muted">
              {plan.maxProjects === null
                ? `${projects.length} projet${projects.length > 1 ? 's' : ''} · illimité`
                : `${projects.length} / ${plan.maxProjects} projets utilisés`}
            </p>
            <button className="btn btn-ghost sm" type="button" onClick={() => setShowPlans((s) => !s)}>
              {showPlans ? 'Fermer' : "Changer d'abonnement"}
            </button>
            {showPlans && (
              <div className="db-plan-pick">
                {PLANS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`db-plan-opt${p.id === plan.id ? ' on' : ''}`}
                    disabled={savingPlan}
                    onClick={() => changePlan(p.id)}
                  >
                    <b>{p.name}</b><small>{p.price}</small>
                  </button>
                ))}
              </div>
            )}
          </article>

          <div className="ad-stat"><b>{projects.length}</b><span>projet{projects.length > 1 ? 's' : ''}</span></div>
          <div className="ad-stat"><b>{tasks.length}</b><span>tâche{tasks.length > 1 ? 's' : ''} au total</span></div>
          <div className="ad-stat"><b>{progress} %</b><span>des tâches terminées</span></div>
        </section>

        <section className="db-main">
          <aside className="db-side">
            <h2>Mes projets</h2>
            {projects.length === 0 ? (
              <p className="muted">Aucun projet pour l&apos;instant. Créez le premier ci-dessous.</p>
            ) : (
              <ul className="db-projects">
                {projects.map((p) => {
                  const c = countFor(p.id)
                  return (
                    <li key={p.id}>
                      <button type="button" className={p.id === selectedId ? 'on' : ''} onClick={() => setSelectedId(p.id)}>
                        <b>{p.name}</b>
                        <small>{c.done}/{c.total} tâche{c.total > 1 ? 's' : ''} terminée{c.done > 1 ? 's' : ''}</small>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}

            <form className="db-form" onSubmit={createProject}>
              <input placeholder="Nom du nouveau projet" aria-label="Nom du projet" value={projectName} onChange={(e) => setProjectName(e.target.value)} maxLength={120} required />
              <input placeholder="Description (facultatif)" aria-label="Description du projet" value={projectDesc} onChange={(e) => setProjectDesc(e.target.value)} />
              <button className="btn btn-primary sm" type="submit" disabled={busy || limitReached}>Créer le projet</button>
              {limitReached && (
                <small className="muted">Limite de l&apos;offre {plan.name} atteinte ({plan.maxProjects} projets).</small>
              )}
            </form>
          </aside>

          <div className="db-board">
            {!selected ? (
              <div className="ad-empty">Sélectionnez ou créez un projet pour voir ses tâches.</div>
            ) : (
              <>
                <div className="db-board-head">
                  <div>
                    <h2>{selected.name}</h2>
                    {selected.description && <p className="muted">{selected.description}</p>}
                  </div>
                  <button className="btn btn-ghost sm" type="button" onClick={() => deleteProject(selected)}>Supprimer le projet</button>
                </div>

                <form className="db-form row" onSubmit={createTask}>
                  <input placeholder="Nouvelle tâche" aria-label="Titre de la tâche" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} maxLength={200} required />
                  <input type="date" aria-label="Échéance" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
                  <button className="btn btn-primary sm" type="submit" disabled={busy}>Ajouter</button>
                </form>

                <div className="db-cols">
                  {COLUMNS.map((col) => {
                    const list = projectTasks.filter((t) => t.status === col.id)
                    return (
                      <div className="db-col" key={col.id}>
                        <h3>{col.label} <span>{list.length}</span></h3>
                        {list.length === 0 && <p className="db-none">Aucune tâche</p>}
                        {list.map((t) => (
                          <div className={`db-task s-${t.status}`} key={t.id}>
                            <p>{t.title}</p>
                            {t.due_date && <small>Échéance : {dueFr.format(new Date(`${t.due_date}T00:00:00`))}</small>}
                            <div className="db-task-actions">
                              <button type="button" aria-label="Reculer" disabled={t.status === 'a_faire'} onClick={() => moveTask(t, -1)}>←</button>
                              <button type="button" aria-label="Avancer" disabled={t.status === 'termine'} onClick={() => moveTask(t, 1)}>→</button>
                              <button type="button" className="del" onClick={() => deleteTask(t)}>Supprimer</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
