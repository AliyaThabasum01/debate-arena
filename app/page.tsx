'use client'

import { Swords, Trophy, Users, ChevronRight, Sun, Moon } from 'lucide-react'
import Link from 'next/link'
import { useTheme } from './context'

export default function Home() {
  const { dark, setDark } = useTheme()

  const bg = dark ? 'bg-gray-950' : 'bg-white'
  const text = dark ? 'text-white' : 'text-gray-900'
  const border = dark ? 'border-gray-700' : 'border-gray-200'
  const card = dark ? 'bg-gray-900' : 'bg-gray-50'
  const muted = dark ? 'text-gray-400' : 'text-gray-500'

  return (
    <main className={`min-h-screen ${bg} ${text} transition-colors duration-300`}>

      {/* Navbar */}
      <nav className={`border-b ${border} px-8 py-4 flex items-center justify-between`}>
        <div className="flex items-center gap-2">
          <Swords className="text-purple-600" size={24} />
          <span className="font-bold text-xl">Debate Arena</span>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setDark(!dark)}
            className={`p-2 rounded-lg ${card} border ${border}`}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link href="/debate" className="bg-purple-600 hover:bg-purple-700 text-white font-semibold py-2 px-6 rounded-lg text-sm">
            Start Debate
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-8 py-24 text-center">
        <h1 className={`text-6xl font-bold mb-6 leading-tight ${text}`}>
          AI Agents Debate.<br />
          <span className="text-purple-600">You Decide.</span>
        </h1>
        <p className={`${muted} text-xl mb-10 max-w-2xl mx-auto`}>
          Watch intelligent AI agents argue opposing sides of any topic.
          Follow along, vote, and see who wins.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/debate" className="flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-bold py-4 px-8 rounded-xl text-lg">
            Start a Debate <ChevronRight size={20} />
          </Link>
          <Link href="/watch" className={`flex items-center justify-center gap-2 ${card} border ${border} ${text} font-bold py-4 px-8 rounded-xl text-lg`}>
            Watch Live <Users size={20} />
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-4xl mx-auto px-8 pb-24 grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className={`p-6 border ${border} rounded-xl`}>
          <Swords className="text-purple-600 mb-3" size={28} />
          <h3 className="font-bold text-lg mb-1">Multi-Agent Debate</h3>
          <p className={`${muted} text-sm`}>PRO and CON agents argue across 3 full rounds with memory of prior turns</p>
        </div>
        <div className={`p-6 border ${border} rounded-xl`}>
          <Trophy className="text-purple-600 mb-3" size={28} />
          <h3 className="font-bold text-lg mb-1">Live Scoring</h3>
          <p className={`${muted} text-sm`}>A judge agent scores logic, evidence and persuasion after each round</p>
        </div>
        <div className={`p-6 border ${border} rounded-xl`}>
          <Users className="text-purple-600 mb-3" size={28} />
          <h3 className="font-bold text-lg mb-1">Audience Voting</h3>
          <p className={`${muted} text-sm`}>Watch live debates and vote on who you think is winning</p>
        </div>
      </section>

    </main>
  )
}