'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

type Card = { id: number; title: string; tag: string; color: string; col: number }
const INITIAL: Card[] = [
  { id: 1, title: "Maquettes écran d'accueil", tag: 'Design', color: '#3B5BFF', col: 0 },
  { id: 2, title: 'Intégrer le paiement', tag: 'Dev', color: '#FF6B57', col: 0 },
  { id: 3, title: 'Rédiger les tests', tag: 'QA', color: '#12C2A0', col: 0 },
  { id: 4, title: "Valider l'inscription", tag: 'Dev', color: '#3B5BFF', col: 1 },
  { id: 5, title: 'Notifications push', tag: 'Dev', color: '#FF6B57', col: 1 },
  { id: 6, title: 'Charte graphique', tag: 'Design', color: '#12C2A0', col: 2 },
  { id: 7, title: 'Audit accessibilité', tag: 'QA', color: '#3B5BFF', col: 2 },
]
const COLUMNS = ['À faire', 'En cours', 'Terminé']
const cv = (c: string) => ({ '--c': c }) as CSSProperties

const Icon = ({ id, className = 'ic' }: { id: string; className?: string }) => (
  <svg className={className}><use href={`#${id}`} /></svg>
)

function Counter({ end, suffix = '' }: { end: number; suffix?: string }) {
  const ref = useRef<HTMLElement>(null)
  const [val, setVal] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      if (reduce) return setVal(end)
      const t0 = performance.now()
      const tick = (t: number) => {
        const p = Math.min((t - t0) / 1400, 1)
        setVal(end * (1 - Math.pow(1 - p, 3)))
        if (p < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [end])
  const dec = end % 1 !== 0
  const text = dec ? val.toFixed(1).replace('.', ',') : Math.round(val).toLocaleString('fr-FR')
  return <b ref={ref}>{text}{suffix}</b>
}

const FEATURES = [
  { icon: 'i-chat', title: 'Discussions par tâche', text: "Commentez, mentionnez un collègue, joignez un fichier. Le contexte reste attaché à la tâche." },
  { icon: 'i-check', title: 'Clôtures tracées', text: 'Chaque clôture enregistre qui, quand et avec quel commentaire final.' },
  { icon: 'i-bell', title: 'Notifications ciblées', text: 'Soyez prévenu uniquement de ce qui vous concerne.' },
  { icon: 'i-chart', title: "Suivi d'avancement", text: 'Tableaux de bord et rapports prêts à partager avec la direction.' },
  { icon: 'i-lock', title: 'Droits et sécurité', text: 'Rôles par projet, historique complet et données chiffrées.' },
]

export default function Home() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [cards, setCards] = useState<Card[]>(INITIAL)
  const cardsRef = useRef<Card[]>(INITIAL)
  const [dropId, setDropId] = useState<number | null>(null)
  const [toast, setToast] = useState<{ key: number; text: string } | null>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const update = (next: Card[]) => { cardsRef.current = next; setCards(next) }
    const id = setInterval(() => {
      const cur = cardsRef.current
      const candidates = cur.filter((c) => c.col < 2)
      if (!candidates.length) { update(INITIAL); return }
      const c = candidates[Math.floor(Math.random() * candidates.length)]
      const moved = { ...c, col: c.col + 1 }
      update([...cur.filter((x) => x.id !== c.id), moved])
      setDropId(c.id)
      setToast({ key: Date.now(), text: (moved.col === 2 ? 'Clôturée : ' : 'Déplacée : ') + c.title })
    }, 2800)
    return () => clearInterval(id)
  }, [])

  const close = () => setOpen(false)

  return (
    <>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <symbol id="i-board" viewBox="0 0 24 24"><rect x="3" y="4" width="5" height="16" rx="1.6" /><rect x="10" y="4" width="5" height="10" rx="1.6" /><rect x="17" y="4" width="4" height="13" rx="1.6" /></symbol>
          <symbol id="i-chat" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></symbol>
          <symbol id="i-check" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m8 12.3 2.7 2.7L16 9.5" /></symbol>
          <symbol id="i-bell" viewBox="0 0 24 24"><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z" /><path d="M10 21h4" /></symbol>
          <symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 20V4M4 20h16" /><path d="m8 15 3.5-4 3 2.5L19 8" /></symbol>
          <symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="9.5" rx="2.4" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></symbol>
          <symbol id="i-bolt" viewBox="0 0 24 24"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" /></symbol>
        </defs>
      </svg>

      <header className={`nav${scrolled ? ' scrolled' : ''}${open ? ' open' : ''}`} id="nav">
        <a className="logo" href="#top" aria-label="Fluxo, accueil"><span className="logo-mark" />Fluxo</a>
        <nav id="menu" aria-label="Navigation principale">
          <a href="#fonctions" onClick={close}>Fonctionnalités</a>
          <a href="#equipe" onClick={close}>Collaboration</a>
          <a href="#methode" onClick={close}>Méthode</a>
          <a href="#tarifs" onClick={close}>Tarifs</a>
        </nav>
        <div className="nav-cta">
          <a className="link" href="/login">Se connecter</a>
          <a className="btn btn-dark" href="/signup">Essayer gratuitement</a>
        </div>
        <button className="burger" aria-label="Ouvrir le menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span /><span />
        </button>
      </header>

      <main id="top">
        <section className="hero">
          <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
          <div className="hero-copy">
            <p className="pill"><span className="dot" />Nouveau : résumés d&apos;avancement automatiques</p>
            <h1>Vos projets avancent quand votre équipe se parle au même endroit.</h1>
            <p className="lead">Fluxo réunit tableaux, discussions et mises à jour de tâches. Chacun voit où en est le projet, et chaque clôture est tracée.</p>
            <div className="actions">
              <a className="btn btn-primary" href="/signup">Créer mon premier tableau</a>
              <a className="btn btn-ghost" href="#equipe">Voir comment ça marche</a>
            </div>
            <ul className="trust">
              <li><Icon id="i-check" />Gratuit jusqu&apos;à 10 membres</li>
              <li><Icon id="i-check" />Prêt en 2 minutes</li>
            </ul>
          </div>

          <div className="stage" aria-label="Aperçu animé d'un tableau Fluxo">
            <div className="board">
              <div className="board-bar">
                <span className="tl" /><span className="tl" /><span className="tl" />
                <b>Refonte application mobile</b>
                <span className="avatars"><i style={cv('#3B5BFF')}>A</i><i style={cv('#12C2A0')}>M</i><i style={cv('#FF6B57')}>K</i><em>+4</em></span>
              </div>
              <div className="cols">
                {COLUMNS.map((name, i) => {
                  const list = cards.filter((c) => c.col === i)
                  return (
                    <div className="col" key={name}>
                      <h4>{name} <span>{list.length}</span></h4>
                      {list.map((c) => (
                        <div className={`tk${dropId === c.id ? ' drop' : ''}`} key={`${c.id}-${c.col}`}>
                          <span className="tag" style={cv(c.color)}>{c.tag}</span>
                          <p>{c.title}</p>
                          <div className="tk-f"><i style={cv(c.color)} /><small>{c.tag === 'Dev' ? '3 commentaires' : '1 pièce jointe'}</small></div>
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="cursor c1"><svg viewBox="0 0 20 20"><path d="M2 2l6 15 2.4-6.2L17 8.6z" /></svg><span>Awa</span></div>
            <div className="cursor c2"><svg viewBox="0 0 20 20"><path d="M2 2l6 15 2.4-6.2L17 8.6z" /></svg><span>Moussa</span></div>
            <div className={`toast${toast ? ' show' : ''}`} key={toast?.key}>
              <span className="toast-ic"><Icon id="i-check" /></span>
              <div><b>{toast?.text ?? 'Tâche clôturée'}</b><small>à l&apos;instant</small></div>
            </div>
            <div className="spark">
              <Icon id="i-chart" />
              <div><b>78 %</b><small>du sprint livré</small></div>
              <svg className="line" viewBox="0 0 80 28"><path d="M2 24c10 0 12-10 22-10s10 6 20 2 12-12 22-13 10 2 12 0" /></svg>
            </div>
          </div>
        </section>
        
        <section className="metrics" aria-label="Chiffres clés">
          <div><Counter end={12000} /><span>équipes actives</span></div>
          <div><Counter end={38} suffix="%" /><span>de réunions de suivi en moins</span></div>
          <div><Counter end={2} suffix=" min" /><span>pour lancer un projet</span></div>
          <div><Counter end={99.9} suffix="%" /><span>de disponibilité</span></div>
        </section>

        <section className="sec" id="fonctions">
          <div className="sec-head">
            <h2>Tout ce qu&apos;il faut pour piloter, rien de superflu.</h2>
            <p>Une seule plateforme pour planifier, discuter, mettre à jour et clôturer.</p>
          </div>
          <div className="grid">
            <article className="card big">
              <Icon id="i-board" className="ic xl" />
              <h3>Tableaux visuels</h3>
              <p>Glissez vos tâches de colonne en colonne. Étiquettes, échéances et responsables restent visibles d&apos;un coup d&apos;œil.</p>
              <div className="mini-board"><i /><i /><i /></div>
            </article>
            {FEATURES.map((f) => (
              <article className="card" key={f.title}>
                <Icon id={f.icon} className="ic xl" />
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="sec dark" id="equipe">
          <div className="split">
            <div className="sec-head left">
              <h2>Une mise à jour, et toute l&apos;équipe est au courant.</h2>
              <p>Ouvrez une tâche : statut, échéance, discussion et historique sont réunis dans un seul panneau.</p>
              <ul className="ticks">
                {['Statut modifiable en un clic', 'Mentions @ avec notification immédiate', 'Historique des changements horodaté'].map((t) => (
                  <li key={t}><Icon id="i-bolt" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="panel">
              <div className="panel-top"><span className="tag t-blue">En cours</span><span className="muted">Échéance 28 nov.</span></div>
              <h3>Valider le parcours d&apos;inscription</h3>
              <div className="msg"><i style={cv('#12C2A0')}>A</i><div><b>Awa</b> <small>10:42</small><p>Recette terminée, 2 anomalies mineures corrigées.</p></div></div>
              <div className="msg"><i style={cv('#FF6B57')}>K</i><div><b>Karim</b> <small>10:51</small><p>@Moussa tu peux relire avant clôture ?</p></div></div>
              <div className="msg typing"><i style={cv('#3B5BFF')}>M</i><div><b>Moussa</b><p><span className="d" /><span className="d" /><span className="d" /></p></div></div>
              <div className="panel-foot"><span className="btn btn-primary sm">Clôturer la tâche</span><span className="muted">3 membres suivent</span></div>
            </div>
          </div>
        </section>

        <section className="sec" id="methode">
          <div className="sec-head"><h2>De l&apos;idée à la clôture en trois étapes.</h2></div>
          <ol className="steps">
            {[
              ['Créez le tableau', "Partez d'un modèle ou de zéro, invitez votre équipe par e-mail."],
              ['Suivez et échangez', 'Chaque membre met à jour ses tâches, les discussions restent au bon endroit.'],
              ['Clôturez et partagez', "Générez le bilan du projet et gardez l'historique à portée de main."],
            ].map(([t, p], i) => (
              <li key={t}><span className="n">{i + 1}</span><h3>{t}</h3><p>{p}</p></li>
            ))}
          </ol>
        </section>

        <section className="sec" id="tarifs">
          <div className="sec-head"><h2>Des tarifs simples.</h2><p>Commencez gratuitement, évoluez avec votre équipe.</p></div>
          <div className="plans">
            <article className="plan">
              <h3>Découverte</h3><p className="price">0 €</p><p className="muted">Jusqu&apos;à 10 membres</p>
              <ul><li>3 tableaux</li><li>Discussions par tâche</li><li>Historique 30 jours</li></ul>
              <a className="btn btn-ghost" href="/signup">Commencer</a>
            </article>
            <article className="plan hot">
              <span className="tag t-blue">Le plus choisi</span>
              <h3>Équipe</h3><p className="price">8 €<small> /membre/mois</small></p><p className="muted">Membres illimités</p>
              <ul><li>Tableaux illimités</li><li>Tableaux de bord</li><li>Historique complet</li></ul>
              <a className="btn btn-primary" href="/signup">Essayer 14 jours</a>
            </article>
            <article className="plan">
              <h3>Entreprise</h3><p className="price">Sur devis</p><p className="muted">Sécurité renforcée</p>
              <ul><li>SSO et audit</li><li>Rôles avancés</li><li>Accompagnement dédié</li></ul>
              <a className="btn btn-ghost" href="#">Nous contacter</a>
            </article>
          </div>
        </section>

        <section className="cta">
          <div className="aurora" aria-hidden="true"><i /><i /></div>
          <h2>Prêt à voir vos projets avancer ?</h2>
          <p>Créez votre espace en deux minutes, sans carte bancaire.</p>
          <a className="btn btn-light" href="/signup">Créer mon espace gratuit</a>
        </section>
      </main>

      <footer className="foot">
        <a className="logo" href="#top"><span className="logo-mark" />Fluxo</a>
        <nav><a href="#fonctions">Fonctionnalités</a><a href="#tarifs">Tarifs</a><a href="#">Confidentialité</a><a href="#">Contact</a></nav>
        <small>© 2026 Fluxo. Tous droits réservés.</small>
      </footer>
    </>
  )
}