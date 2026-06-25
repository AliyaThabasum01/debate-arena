'use client'

import { useState, useEffect } from 'react'
import { Swords, ChevronLeft, Sun, Moon, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useTheme } from '../context'

export default function WatchPage() {
  const { dark, setDark } = useTheme()
  const [debates, setDebates] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const bg = dark ? 'bg-gray-950' : 'bg-white'
  const text = dark ? 'text-white' : 'text-gray-900'
  const border = dark ? 'border-gray-700' : 'border-gray-200'
  const card = dark ? 'bg-gray-900' : 'bg-gray-50'
  const muted = dark ? 'text-gray-400' : 'text-gray-500'

  useEffect(() => {
    async function fetchDebates() {
      try {
        const response = await fetch('/api/debates')
        const data = await response.json()
        setDebates(data.debates || [])
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchDebates()
  }, [])

  return (
    <main className={`min-h-screen ${bg} ${text} transition-colors duration-300`}>

      <nav className={`border-b ${border} px-8 py-4 flex items-center justify-between`}>
        <div className="flex items-center gap-2">
          <Swords className="text-purple-600" size={24} />
          <span className="font-bold text-xl">Debate Arena</span>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => setDark(!dark)} className={`p-2 rounded-lg ${card} border ${border}`}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link href="/" className={`flex items-center gap-1 ${muted} text-sm`}>
            <ChevronLeft size={16} /> Back
          </Link>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-8 py-12">
        <h1 className="text-4xl font-bold text-center mb-2">Past Debates</h1>
        <p className={`${muted} text-center mb-12`}>Click any debate to watch the full discussion</p>

        {loading && (
          <div className="text-center py-16">
            <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className={muted}>Loading debates...</p>
          </div>
        )}

        {!loading && debates.length === 0 && (
          <div className={`text-center py-16 border ${border} rounded-xl`}>
            <p className={muted}>No debates yet. Start one!</p>
            <Link href="/debate" className="mt-4 inline-block bg-purple-600 text-white font-bold py-3 px-6 rounded-xl">
              Start a Debate
            </Link>
          </div>
        )}

        <div className="space-y-4">
          {debates.map((debate: any) => (
            <Link key={debate.id} href={`/watch/${debate.id}`}>
              <div className={`border ${border} rounded-xl p-6 ${card} hover:border-purple-400 transition-colors cursor-pointer flex items-center justify-between`}>
                <div>
                  <h3 className="font-bold text-lg">{debate.topic}</h3>
                  <p className={`${muted} text-sm mt-1`}>
                    {new Date(debate.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'short', year: 'numeric'
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-semibold px-3 py-1 rounded-full ${debate.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                    {debate.status}
                  </span>
                  <ChevronRight size={18} className={muted} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  )
}