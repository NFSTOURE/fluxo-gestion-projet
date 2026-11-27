import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Fluxo – Gérez vos projets en équipe, en temps réel',
  description:
    "Fluxo est la plateforme collaborative de gestion de projet : tableaux, mises à jour de tâches, clôtures et discussions d'équipe au même endroit.",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Instrument+Sans:wght@400;500;600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  )
}