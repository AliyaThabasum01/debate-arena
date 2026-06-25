'use client'

import { createContext, useContext, useState } from 'react'

type ThemeContextType = {
  dark: boolean
  setDark: (val: boolean) => void
}

const ThemeContext = createContext<ThemeContextType>({
  dark: false,
  setDark: () => {}
})

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false)

  return (
    <ThemeContext.Provider value={{ dark, setDark }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}