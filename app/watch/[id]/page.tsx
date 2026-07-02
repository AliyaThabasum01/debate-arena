'use client'

import { useState, useEffect, use } from 'react'
import { Swords, ChevronLeft, Sun, Moon, Copy, Check } from 'lucide-react'
import Link from 'next/link'
import { useTheme } from '../../context'

export default function DebateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { dark, setDark } = useTheme()
  const [debate, setDebate] = useState<any>(null)
  const [rounds, setRounds] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [winner, setWinner] = useState('')
  const [copied, setCopied] = useState(false)
  const [proSide, setProSide] = useState('PRO')
  const [conSide, setConSide] = useState('CON')

  const bg = dark ? 'bg-gray-950' : 'bg-white'
  const text = dark ? 'text-white' : 'text-gray-900'
  const border = dark ? 'border-gray-700' : 'border-gray-200'
  const card = dark ? 'bg-gray-900' : 'bg-gray-50'
  const muted = dark ? 'text-gray-400' : 'text-gray-500'

  useEffect(() => {
    async function fetchDebate() {
      try {
        const [debatesRes, roundsRes] = await Promise.all([
          fetch('/api/debates'),
          fetch(`/api/debates/${id}`)
        ])
        const debatesData = await debatesRes.json()
        const roundsData = await roundsRes.json()

        const foundDebate = debatesData.debates?.find((d: any) => d.id === id)
        setDebate(foundDebate)
        setRounds(roundsData.rounds || [])
        calculateWinner(roundsData.rounds || [])

        // Extract sides from topic
        if (foundDebate?.topic) {
          const topic = foundDebate.topic
          const separators = [' vs ', ' or ', ' versus ', ' against ', ' vs. ']
          for (const sep of separators) {
            if (topic.toLowerCase().includes(sep)) {
              const parts = topic.split(new RegExp(sep, 'i'))
              if (parts.length === 2) {
                setProSide(parts[0].trim())
                setConSide(parts[1].trim())
                break
              }
            }
          }
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchDebate()
  }, [id])

  function parseScores(raw: string) {
    try {
      const clean = (raw || '').replace(/```json|```/g, '').trim()
      return JSON.parse(clean)
    } catch { return null }
  }

  function calculateWinner(allRounds: any[]) {
    let proTotal = 0, conTotal = 0
    allRounds.forEach(r => {
      const s = parseScores(r.scores || '')
      if (!s) return
      const pro = s.PRO || s.pro || {}
      const con = s.CON || s.con || {}
      Object.values(pro).forEach((v: any) => { if (typeof v === 'number') proTotal += v })
      Object.values(con).forEach((v: any) => { if (typeof v === 'number') conTotal += v })
    })
    if (proTotal > conTotal) setWinner('PRO')
    else if (conTotal > proTotal) setWinner('CON')
    else setWinner('DRAW')
  }

  function copyLink() {
    const url = window.location.href
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }).catch(() => fallbackCopy(url))
    } else {
      fallbackCopy(url)
    }
  }

  function fallbackCopy(text: string) {
    const el = document.createElement('textarea')
    el.value = text
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.focus()
    el.select()
    document.execCommand('copy')
    document.body.removeChild(el)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const verdictColor = winner === 'PRO' ? 'border-green-500' : winner === 'CON' ? 'border-red-500' : 'border-yellow-500'
  const verdictText = winner === 'PRO' ? 'text-green-600' : winner === 'CON' ? 'text-red-600' : 'text-yellow-600'
  const winnerName = winner === 'PRO' ? proSide : winner === 'CON' ? conSide : 'Draw'

  return (
    <main className={`min-h-screen ${bg} ${text} transition-colors duration-300`}>

      <nav className={`sticky top-0 z-50 border-b ${border} px-8 py-4 flex items-center justify-between ${bg}`}>
        <div className="flex items-center gap-2">
          <Swords className="text-purple-600" size={24} />
          <span className="font-bold text-xl">Debate Arena</span>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => setDark(!dark)} className={`p-2 rounded-lg ${card} border ${border}`}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link href="/watch" className={`flex items-center gap-1 ${muted} text-sm`}>
            <ChevronLeft size={16} /> Back to debates
          </Link>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-8 py-12">

        {loading && (
          <div className="text-center py-16">
            <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className={muted}>Loading debate...</p>
          </div>
        )}

        {!loading && debate && (
          <>
            <div className="text-center mb-12">
              <span className={`text-sm font-semibold px-3 py-1 rounded-full mb-4 inline-block ${debate.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                {debate.status}
              </span>
              <h1 className="text-4xl font-bold mb-2">{debate.topic}</h1>
              <p className={`${muted} text-sm`}>
                {new Date(debate.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric', month: 'long', year: 'numeric'
                })}
              </p>
            </div>

            {/* Agent Flow */}
            <div className={`border ${border} rounded-xl p-6 mb-8`}>
              <p className="font-bold mb-4 text-center">Agent Flow</p>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <div className="bg-purple-600 rounded-xl px-4 py-3 text-center">
                  <p className="text-white font-bold text-sm">Orchestrator</p>
                  <p className="text-purple-200 text-xs">Controls flow</p>
                </div>
                <div className={`${muted} text-lg`}>→</div>
                <div className="flex flex-col gap-2">
                  <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-center">
                    <p className="text-green-600 font-bold text-sm">{proSide}</p>
                    <p className="text-green-500 text-xs">Argues in favour</p>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-center">
                    <p className="text-red-600 font-bold text-sm">{conSide}</p>
                    <p className="text-red-500 text-xs">Argues against</p>
                  </div>
                </div>
                <div className={`${muted} text-lg`}>→</div>
                <div className="flex flex-col gap-2">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-center">
                    <p className="text-yellow-600 font-bold text-sm">Fact Checker</p>
                    <p className="text-yellow-500 text-xs">Verifies claims</p>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-center">
                    <p className="text-blue-600 font-bold text-sm">Judge Agent</p>
                    <p className="text-blue-500 text-xs">Scores and concludes</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Rounds */}
            {rounds.length === 0 && (
              <p className={`${muted} text-center py-8`}>No rounds found for this debate.</p>
            )}

            {rounds.map((round: any) => (
              <div key={round.id} className="mb-12">
                <div className="text-center mb-4">
                  <span className="bg-purple-600 text-white font-bold px-6 py-2 rounded-full text-base">
                    Round {round.round_number} of 4
                  </span>
                </div>

                {/* Orchestrator box */}
                <div className="bg-purple-600 rounded-xl p-4 mb-4 text-center">
                  <p className="text-purple-200 text-xs mb-1">Orchestrator</p>
                  <p className="font-semibold text-sm text-white">
                    {round.round_number === 1 ? 'Opening arguments — both sides make their case' :
                     round.round_number === 4 ? 'Final round — closing arguments' :
                     `Round ${round.round_number} — rebuttals and counter-arguments`}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  {round.arguments?.map((arg: any) => (
                    <div
                      key={arg.id}
                      className={`border ${arg.speaker === 'PRO' ? 'border-green-200' : 'border-red-200'} ${arg.speaker === 'PRO' ? (dark ? 'bg-green-900/20' : 'bg-green-50') : (dark ? 'bg-red-900/20' : 'bg-red-50')} rounded-xl p-6`}
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <div className={`w-3 h-3 rounded-full ${arg.speaker === 'PRO' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                        <span className={`font-bold text-base ${arg.speaker === 'PRO' ? 'text-green-600' : 'text-red-600'}`}>
                          {arg.speaker === 'PRO' ? proSide : conSide}
                        </span>
                      </div>
                      <p className={`${text} leading-relaxed text-base`}>{arg.content}</p>
                    </div>
                  ))}
                </div>

                {round.scores && (() => {
                  const scores = parseScores(round.scores)
                  return scores ? (
                    <div className={`border ${border} rounded-xl p-4`}>
                      <p className="font-bold text-sm mb-3">Judge Agent — Round {round.round_number} Scores</p>
                      <div className="grid grid-cols-2 gap-4 mb-3">
                        {['PRO', 'CON'].map(side => (
                          <div key={side}>
                            <p className={`font-semibold text-sm mb-2 ${side === 'PRO' ? 'text-green-600' : 'text-red-600'}`}>
                              {side === 'PRO' ? proSide : conSide}
                            </p>
                            {Object.entries(side === 'PRO' ? (scores.PRO || scores.pro || {}) : (scores.CON || scores.con || {})).map(([key, val]: any) => (
                              typeof val === 'number' && (
                                <div key={key} className="flex items-center gap-2 mb-1">
                                  <span className={`${muted} text-xs w-20 capitalize`}>{key}</span>
                                  <div className={`flex-1 h-2 ${dark ? 'bg-gray-700' : 'bg-gray-200'} rounded-full`}>
                                    <div className={`h-2 rounded-full ${side === 'PRO' ? 'bg-green-500' : 'bg-red-500'}`} style={{ width: `${val * 10}%` }} />
                                  </div>
                                  <span className="text-xs font-bold">{val}/10</span>
                                </div>
                              )
                            ))}
                          </div>
                        ))}
                      </div>
                      {scores.roundWinner && (
                        <p className={`text-center text-sm font-bold ${scores.roundWinner === 'PRO' ? 'text-green-600' : scores.roundWinner === 'CON' ? 'text-red-600' : 'text-yellow-600'}`}>
                          Round winner: {scores.roundWinner === 'PRO' ? proSide : scores.roundWinner === 'CON' ? conSide : scores.roundWinner}
                        </p>
                      )}
                      {scores.conclusion && (
                        <p className={`${muted} text-xs text-center mt-2 italic`}>{scores.conclusion}</p>
                      )}
                    </div>
                  ) : null
                })()}
              </div>
            ))}

            {/* Final Verdict */}
            {winner && (
              <div className={`border-2 ${verdictColor} rounded-xl p-8 text-center mb-4`}>
                <p className={`${muted} text-sm mb-2`}>Final Verdict</p>
                <h2 className={`text-3xl font-bold ${verdictText}`}>
                  {winner === 'DRAW' ? "It's a Draw!" : `${winnerName} Wins!`}
                </h2>
                <p className={`${muted} text-sm mt-2`}>Based on cumulative judge scores across all rounds</p>
              </div>
            )}

            {/* Share */}
            <div className={`border ${border} rounded-xl p-6 text-center mb-8`}>
              <p className="font-bold mb-2">Share this debate</p>
              <p className={`font-mono text-sm text-purple-600 break-all mb-4`}>
                {typeof window !== 'undefined' ? window.location.href : ''}
              </p>
              <button
                onClick={copyLink}
                className={`flex items-center gap-2 mx-auto font-bold py-2 px-6 rounded-xl text-sm transition-colors ${copied ? 'bg-green-500 text-white' : 'bg-purple-600 hover:bg-purple-700 text-white'}`}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </>
        )}

        {!loading && !debate && (
          <div className="text-center py-16">
            <p className={muted}>Debate not found.</p>
            <Link href="/watch" className="mt-4 inline-block bg-purple-600 text-white font-bold py-3 px-6 rounded-xl">
              Back to debates
            </Link>
          </div>
        )}
      </div>
    </main>
  )
}