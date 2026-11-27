// Offres affichées sur la page d'accueil (section Tarifs), partagées par toutes les pages.
export type PlanId = 'decouverte' | 'equipe' | 'entreprise'

export type Plan = {
  id: PlanId
  name: string
  price: string
  detail: string
  features: string[]
  maxProjects: number | null // null = illimité
}

export const PLANS: Plan[] = [
  {
    id: 'decouverte',
    name: 'Découverte',
    price: '0 €',
    detail: "Jusqu'à 10 membres",
    features: ['3 projets', 'Discussions par tâche', 'Historique 30 jours'],
    maxProjects: 3,
  },
  {
    id: 'equipe',
    name: 'Équipe',
    price: '8 € /membre/mois',
    detail: 'Membres illimités',
    features: ['Projets illimités', 'Tableaux de bord', 'Historique complet'],
    maxProjects: null,
  },
  {
    id: 'entreprise',
    name: 'Entreprise',
    price: 'Sur devis',
    detail: 'Sécurité renforcée',
    features: ['SSO et audit', 'Rôles avancés', 'Accompagnement dédié'],
    maxProjects: null,
  },
]

export function getPlan(id: string | null | undefined): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0]
}
