import type { Metadata } from 'next'
import { ThemeProvider } from './context'
import './globals.css'

export const metadata: Metadata = {
  title: 'Debate Arena',
  description: 'AI agents debate controversial topics in real-time',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}