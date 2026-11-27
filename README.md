# Fluxo – Gestion de projet collaborative

Application Next.js 16 (App Router, TypeScript) avec Supabase : page d'accueil, inscription avec choix d'abonnement, espace personnel (projets et tâches) et espace administrateur.

## Fonctionnalités

- **Inscription / connexion** (Supabase Auth), choix de l'offre : Découverte, Équipe, Entreprise.
- **Espace personnel** (`/dashboard`) : abonnement en cours, projets, tâches en colonnes (À faire, En cours, Terminé).
- **Espace admin** (`/admin`) : liste des inscrits, abonnements, activité, gestion des rôles et des offres.
- Sécurité assurée par les règles RLS de Supabase (chacun ne voit que ses données, l'admin voit tout).

## Installation

```bash
npm install
cp .env.example .env.local   # puis renseigner les deux valeurs
npm run dev
```

Variables (Supabase > Project Settings > API) :

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key (jamais la clé secret / service_role) |

## Base de données

Dans Supabase > SQL Editor, exécuter dans l'ordre :

1. `supabase.sql` : table `profiles`, rôles, trigger d'inscription.
2. `supabase-projets.sql` : abonnements, projets, tâches, règles de sécurité et droits.
3. `supabase-admin.sql` : création de comptes admin avec code secret, suppression de comptes par l'admin.

Puis définir le code administrateur (à garder secret, ne pas le publier) :

```sql
insert into public.app_secrets (key, value) values ('admin_code', 'votre-code-secret')
on conflict (key) do update set value = excluded.value;
```

Pour passer un compte administrateur :

```sql
update public.profiles set role = 'admin' where email = 'votre@email.com';
```

Pour une démo, la confirmation par e-mail peut être désactivée : Authentication > Sign In / Providers > Email > Confirm email.

## Structure

```
app/
  page.tsx            Page d'accueil
  login/ signup/      Connexion et inscription
  dashboard/          Espace personnel
  admin/              Espace administrateur
  auth.css            Styles des pages connectées
lib/
  supabase.ts         Client Supabase
  plans.ts            Définition des offres
```
