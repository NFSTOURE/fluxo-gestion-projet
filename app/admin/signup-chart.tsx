'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

type Period = '30j' | '12m'
type Bucket = { key: string; label: string; full: string; count: number }

const DAY_MS = 24 * 60 * 60 * 1000
const fmtDay = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const fmtDayFull = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const fmtMonthFull = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`

function buildBuckets(dates: string[], now: number, period: Period): Bucket[] {
  const today = new Date(now)
  const buckets: Bucket[] = []
  if (period === '30j') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    for (let i = 29; i >= 0; i--) {
      const d = new Date(start.getTime() - i * DAY_MS)
      buckets.push({ key: dayKey(d), label: fmtDay.format(d), full: fmtDayFull.format(d), count: 0 })
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1)
      buckets.push({ key: monthKey(d), label: fmtMonth.format(d), full: fmtMonthFull.format(d), count: 0 })
    }
  }
  const index = new Map(buckets.map((b, i) => [b.key, i]))
  for (const iso of dates) {
    const d = new Date(iso)
    const i = index.get(period === '30j' ? dayKey(d) : monthKey(d))
    if (i !== undefined) buckets[i].count++
  }
  return buckets
}

// Graduation « propre » : 1, 2 ou 5 × 10^n, au moins 1
function niceMax(max: number) {
  if (max <= 4) return Math.max(max, 1) <= 2 ? 2 : 4
  const pow = 10 ** Math.floor(Math.log10(max))
  const step = [1, 2, 5, 10].find((s) => s * pow >= max / 4)! * pow
  return Math.ceil(max / step) * step
}

// Barre à sommet arrondi (4px), base carrée
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h)
  const b = y + h
  return `M${x},${b}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${b}Z`
}

const H = 220
const M = { top: 22, right: 8, bottom: 28, left: 32 }

export default function SignupChart({ dates, now }: { dates: string[]; now: number }) {
  const [period, setPeriod] = useState<Period>('30j')
  const [hover, setHover] = useState<number | null>(null)
  const [width, setWidth] = useState(720)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const buckets = useMemo(() => buildBuckets(dates, now, period), [dates, now, period])
  const total = buckets.reduce((s, b) => s + b.count, 0)
  const peak = buckets.reduce((best, b, i) => (b.count > buckets[best].count ? i : best), 0)
  const yMax = niceMax(Math.max(...buckets.map((b) => b.count)))
  const ticks = [0, 1, 2, 3, 4].map((i) => (yMax / 4) * i).filter((t) => Number.isInteger(t))

  const plotW = width - M.left - M.right
  const plotH = H - M.top - M.bottom
  const slot = plotW / buckets.length
  const barW = Math.max(2, Math.min(24, slot - 2))
  const y = (v: number) => M.top + plotH - (v / yMax) * plotH
  const labelEvery = period === '30j' ? (width < 520 ? 10 : 5) : width < 420 ? 2 : 1

  const hovered = hover === null ? null : buckets[hover]
  const tipX = hover === null ? 0 : M.left + slot * hover + slot / 2

  return (
    <section className="ad-chart" aria-labelledby="chart-title">
      <div className="ad-chart-head">
        <div>
          <h2 id="chart-title">Créations de comptes</h2>
          <p className="muted">
            {total} compte{total > 1 ? 's' : ''} créé{total > 1 ? 's' : ''}{' '}
            {period === '30j' ? 'sur les 30 derniers jours' : 'sur les 12 derniers mois'}
          </p>
        </div>
        <div className="ad-seg" role="group" aria-label="Période">
          <button type="button" className={period === '30j' ? 'on' : ''} onClick={() => { setPeriod('30j'); setHover(null) }}>30 jours</button>
          <button type="button" className={period === '12m' ? 'on' : ''} onClick={() => { setPeriod('12m'); setHover(null) }}>12 mois</button>
        </div>
      </div>

      <div className="ad-chart-box" ref={boxRef} onMouseLeave={() => setHover(null)}>
        <svg width={width} height={H} role="img" aria-label={`Histogramme des créations de comptes, ${total} au total`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className="grid" />
              <text x={M.left - 8} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">{t}</text>
            </g>
          ))}

          {buckets.map((b, i) => {
            const x = M.left + slot * i + (slot - barW) / 2
            const h = (b.count / yMax) * plotH
            return (
              <g key={b.key}>
                {b.count > 0 && (
                  <path d={barPath(x, y(b.count), barW, h)} className={`bar${hover !== null && hover !== i ? ' dim' : ''}`} />
                )}
                {i === peak && b.count > 0 && hover === null && (
                  <text x={x + barW / 2} y={y(b.count) - 6} className="val" textAnchor="middle">{b.count}</text>
                )}
                {i % labelEvery === 0 && (
                  <text x={M.left + slot * i + slot / 2} y={H - 8} className="tick" textAnchor="middle">{b.label}</text>
                )}
                {/* Zone de survol plus large que la barre */}
                <rect
                  x={M.left + slot * i}
                  y={M.top}
                  width={slot}
                  height={plotH}
                  className="hit"
                  tabIndex={0}
                  aria-label={`${b.full} : ${b.count} compte${b.count > 1 ? 's' : ''}`}
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                />
              </g>
            )
          })}
        </svg>

        {hovered && (
          <div
            className="ad-tip"
            style={{ left: Math.min(Math.max(tipX, 80), width - 80), top: y(hovered.count) - 10 }}
            role="status"
          >
            <b>{hovered.count} compte{hovered.count > 1 ? 's' : ''}</b>
            <small>{hovered.full}</small>
          </div>
        )}
      </div>

      <details className="ad-chart-table">
        <summary>Voir les données en tableau</summary>
        <table className="ad-table">
          <thead><tr><th scope="col">{period === '30j' ? 'Jour' : 'Mois'}</th><th scope="col">Comptes créés</th></tr></thead>
          <tbody>
            {buckets.map((b) => <tr key={b.key}><td>{b.full}</td><td>{b.count}</td></tr>)}
          </tbody>
        </table>
      </details>
    </section>
  )
}
