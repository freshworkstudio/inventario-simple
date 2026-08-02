import type { Metadata } from 'next'
import { Barlow, Roboto_Mono } from 'next/font/google'
import type { ReactNode } from 'react'
import './globals.css'

// Warehouse type: narrow enough that a long product name fits on one line, and
// a mono for the counts, which are compared vertically and must line up.
const body = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
})

const mono = Roboto_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-mono',
})

export const metadata: Metadata = {
  title: 'Inventario simple',
  description: 'Qué hay, cuánto queda y quién sacó cosas de bodega.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${body.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
