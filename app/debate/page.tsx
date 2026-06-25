'use client'

import { useState } from 'react'
import { Swords, ChevronLeft, Sun, Moon, Send, Eye, MessageSquare, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useTheme } from '../context'

type Round = {
  round: number
  roundId: string
  pro: string
  con: string
  scores?: string
  factChecks: { pro: any[], con: any[] }
  userArgument?: string
  proReply?: string
  conReply?: string
}

type Stage = 'setup' | 'choose-side' | 'debating' | 'finished'

export default function DebatePage() {
  const { dark, setDark } = useTheme()
  const [stage, setStage] = useState<Stage>('setup')
  const [mode, setMode] = useState<'watch' | 'argue'>('watch')
  const [topic, setTopic] = useState('')
  const [userSide, setUserSide] = useState<'PRO' | 'CON' | ''>('')
  const [debateId, setDebateId] = useState('')
  const [rounds, setRounds] = useState<Round[]>([])
  const [currentRound, setCurrentRound] = useState(0)
  const [loading, setLoading] = useState(false)
  const [userArg, setUserArg] = useState('')
  const [submittingArg, setSubmittingArg] = useState(false)
  const [debateHistory, setDebateHistory] = useState('')
  const [finalWinner, setFinalWinner] = useState('')
  const [finalConclusion, setFinalConclusion] = useState('')
  const [conclusionLoading, setConclusionLoading] = useState(false)

  const bg = dark ? 'bg-gray-950' : 'bg-white'
  const text = dark ? 'text-white' : 'text-gray-900'
  const border = dark ? 'border-gray-700' : 'border-gray-200'
  const card = dark ? 'bg-gray-900' : 'bg-gray-50'
  const muted = dark ? 'text-gray-400' : 'text-gray-500'

  function parseScores(raw: string) {
    try {
      const clean = raw.replace(/```json|```/g, '').trim()
      return JSON.parse(clean)
    } catch { return null }
  }

  function getWinnerFromRounds(allRounds: Round[]) {
    let proTotal = 0, conTotal = 0, humanTotal = 0
    allRounds.forEach(r => {
      try {
        const clean = (r.scores || '').replace(/```json|```/g, '').trim()
        const s = JSON.parse(clean)
        const pro = s.PRO || s.pro || {}
        const con = s.CON || s.con || {}
        const human = s.HUMAN || s.human || {}
        Object.values(pro).forEach((v: any) => { if (typeof v === 'number') proTotal += v })
        Object.values(con).forEach((v: any) => { if (typeof v === 'number') conTotal += v })
        Object.values(human).forEach((v: any) => { if (typeof v === 'number') humanTotal += v })
      } catch {}
    })
    if (humanTotal > proTotal && humanTotal > conTotal) return 'HUMAN'
    if (proTotal > conTotal) return 'PRO'
    if (conTotal > proTotal) return 'CON'
    return 'DRAW'
  }

  async function fetchFinalConclusion(winner: string, history: string) {
    setConclusionLoading(true)
    try {
      const response = await fetch('/api/debate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          generateConclusion: true,
          winner,
          debateHistory: history
        })
      })
      const data = await response.json()
      setFinalConclusion(data.conclusion || '')
    } catch (err) {
      console.error(err)
    } finally {
      setConclusionLoading(false)
    }
  }

  async function startDebate() {
    if (!topic.trim()) return
    if (mode === 'argue') {
      setStage('choose-side')
      return
    }
    setRounds([])
    setCurrentRound(0)
    setDebateHistory('')
    setFinalWinner('')
    setFinalConclusion('')
    await runRound(1, '', '', [])
  }

  async function confirmSide() {
    if (!userSide) return
    setRounds([])
    setCurrentRound(0)
    setDebateHistory('')
    setFinalWinner('')
    setFinalConclusion('')
    await runRound(1, '', '', [])
  }

  async function runRound(roundNum: number, currentDebateId: string, history: string, prevRounds: Round[]) {
    setLoading(true)
    setStage('debating')

    try {
      const response = await fetch('/api/debate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          round: roundNum,
          debateHistory: history,
          debateId: currentDebateId || undefined
        })
      })
      const data = await response.json()

      const newDebateId = currentDebateId || data.debateId
      setDebateId(newDebateId)

      const newRound: Round = {
        round: roundNum,
        roundId: data.round.roundId,
        pro: data.round.pro,
        con: data.round.con,
        scores: data.round.scores,
        factChecks: data.round.factChecks
      }

      const updatedRounds = [...prevRounds, newRound]
      setRounds(updatedRounds)
      setCurrentRound(roundNum)

      const newHistory = history + `\nRound ${roundNum}:\nPRO: ${data.round.pro}\nCON: ${data.round.con}\n`
      setDebateHistory(newHistory)

      if (mode === 'watch') {
        if (roundNum < 4) {
          await runRound(roundNum + 1, newDebateId, newHistory, updatedRounds)
        } else {
          const winner = getWinnerFromRounds(updatedRounds)
          setFinalWinner(winner)
          setStage('finished')
          await fetchFinalConclusion(winner, newHistory)
        }
      } else {
        setLoading(false)
      }

    } catch (err) {
      console.error(err)
      setLoading(false)
    } finally {
      if (mode === 'watch') setLoading(false)
    }
  }

  async function submitUserArgument() {
    if (!userArg.trim()) return
    setSubmittingArg(true)

    const currentRoundData = rounds[rounds.length - 1]

    try {
      const response = await fetch('/api/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          roundNumber: currentRound,
          pro: currentRoundData.pro,
          con: currentRoundData.con,
          userArgument: userArg,
          userSide,
          roundId: currentRoundData.roundId
        })
      })
      const data = await response.json()

      const updatedRounds = rounds.map(r =>
        r.round === currentRound
          ? { ...r, userArgument: userArg, proReply: data.proReply, conReply: data.conReply, scores: data.scores }
          : r
      )
      setRounds(updatedRounds)
      setUserArg('')

      if (currentRound < 4) {
        await runRound(currentRound + 1, debateId, debateHistory, updatedRounds)
      } else {
        const winner = getWinnerFromRounds(updatedRounds)
        setFinalWinner(winner)
        setStage('finished')
        await fetchFinalConclusion(winner, debateHistory)
      }

    } catch (err) {
      console.error(err)
    } finally {
      setSubmittingArg(false)
    }
  }

  function resetDebate() {
    setStage('setup')
    setRounds([])
    setCurrentRound(0)
    setDebateId('')
    setDebateHistory('')
    setUserSide('')
    setFinalWinner('')
    setFinalConclusion('')
    setTopic('')
    setUserArg('')
  }

  const verdictColor = finalWinner === 'PRO' ? 'border-green-500' : finalWinner === 'CON' ? 'border-red-500' : finalWinner === 'HUMAN' ? 'border-purple-500' : 'border-yellow-500'
  const verdictText = finalWinner === 'PRO' ? 'text-green-600' : finalWinner === 'CON' ? 'text-red-600' : finalWinner === 'HUMAN' ? 'text-purple-600' : 'text-yellow-600'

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

        {/* SETUP */}
        {stage === 'setup' && (
          <div className="max-w-2xl mx-auto">
            <h1 className="text-4xl font-bold text-center mb-2">Debate Arena</h1>
            <p className={`${muted} text-center mb-8`}>Choose your mode and enter a topic</p>

            <div className={`flex gap-2 p-1 rounded-xl border ${border} ${card} mb-8`}>
              <button
                onClick={() => setMode('watch')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold transition-colors ${mode === 'watch' ? 'bg-purple-600 text-white' : muted}`}
              >
                <Eye size={18} /> Watch Mode
              </button>
              <button
                onClick={() => setMode('argue')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold transition-colors ${mode === 'argue' ? 'bg-purple-600 text-white' : muted}`}
              >
                <MessageSquare size={18} /> Argue Mode
              </button>
            </div>

            <p className={`${muted} text-center text-sm mb-8`}>
              {mode === 'watch'
                ? 'Watch AI agents debate across 4 rounds and see who wins'
                : 'Choose a side and argue with AI agents across 4 rounds. Get scored by the judge!'}
            </p>

            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && startDebate()}
              placeholder="Enter a controversial topic..."
              className={`w-full border ${border} ${card} ${text} rounded-xl p-4 text-lg focus:outline-none focus:border-purple-500 mb-4`}
            />
            <button
              onClick={startDebate}
              disabled={!topic.trim()}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white font-bold py-4 rounded-xl text-lg flex items-center justify-center gap-2"
            >
              Start Debate <ChevronRight size={20} />
            </button>
          </div>
        )}

        {/* CHOOSE SIDE */}
        {stage === 'choose-side' && (
          <div className="max-w-2xl mx-auto text-center">
            <div className={`${card} border ${border} rounded-xl p-4 mb-8 inline-block`}>
              <p className={`${muted} text-xs`}>Topic</p>
              <p className="font-bold text-lg">{topic}</p>
            </div>

            <h2 className="text-3xl font-bold mb-2">Choose Your Side</h2>
            <p className={`${muted} mb-8`}>Which position will you defend across 4 rounds?</p>

            <div className="grid grid-cols-2 gap-4 mb-8">
              <button
                onClick={() => setUserSide('PRO')}
                className={`p-6 rounded-xl border-2 transition-colors ${userSide === 'PRO' ? 'border-green-500 bg-green-50' : `border ${border} ${card}`}`}
              >
                <div className="w-4 h-4 bg-green-500 rounded-full mx-auto mb-3"></div>
                <p className="font-bold text-green-600 text-lg">PRO</p>
                <p className={`${muted} text-sm mt-1`}>Argue IN FAVOUR of the topic</p>
              </button>
              <button
                onClick={() => setUserSide('CON')}
                className={`p-6 rounded-xl border-2 transition-colors ${userSide === 'CON' ? 'border-red-500 bg-red-50' : `border ${border} ${card}`}`}
              >
                <div className="w-4 h-4 bg-red-500 rounded-full mx-auto mb-3"></div>
                <p className="font-bold text-red-600 text-lg">CON</p>
                <p className={`${muted} text-sm mt-1`}>Argue AGAINST the topic</p>
              </button>
            </div>

            <button
              onClick={confirmSide}
              disabled={!userSide}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white font-bold py-4 rounded-xl text-lg"
            >
              Start Debating
            </button>
          </div>
        )}

        {/* DEBATING */}
        {(stage === 'debating' || stage === 'finished') && (
          <div>
            <div className="text-center mb-8">
              <div className={`${card} border ${border} rounded-xl p-3 inline-block mb-4`}>
                <p className={`${muted} text-xs`}>Topic</p>
                <p className="font-bold">{topic}</p>
              </div>
              <div className="flex justify-center gap-2">
                {[1, 2, 3, 4].map(r => (
                  <div key={r} className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                      r < currentRound ? 'bg-purple-600 text-white' :
                      r === currentRound ? 'bg-purple-200 text-purple-700 border-2 border-purple-600' :
                      `${card} border ${border} ${muted}`
                    }`}>
                      {r}
                    </div>
                    {r < 4 && <div className={`w-8 h-0.5 ${r < currentRound ? 'bg-purple-600' : 'bg-gray-200'}`}></div>}
                  </div>
                ))}
              </div>
            </div>

            {rounds.map((round, index) => (
              <div key={round.round} className="mb-12">
                <div className="text-center mb-6">
                  <span className="bg-purple-100 text-purple-700 font-bold px-4 py-1 rounded-full text-sm">
                    Round {round.round} of 4
                  </span>
                </div>

                <div className={`${card} border ${border} rounded-xl p-4 mb-4 text-center`}>
                  <p className={`${muted} text-xs mb-1`}>Orchestrator</p>
                  <p className="font-semibold text-sm">
                    {round.round === 1 ? 'Opening arguments — both sides make their case' :
                     round.round === 4 ? 'Final round — closing arguments' :
                     `Round ${round.round} — rebuttals and counter-arguments`}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div className={`border border-green-200 ${dark ? 'bg-green-900/20' : 'bg-green-50'} rounded-xl p-6`}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                      <span className="font-bold text-green-600">PRO Agent</span>
                    </div>
                    <p className={`${text} leading-relaxed text-sm`}>{round.pro}</p>
                  </div>
                  <div className={`border border-red-200 ${dark ? 'bg-red-900/20' : 'bg-red-50'} rounded-xl p-6`}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                      <span className="font-bold text-red-600">CON Agent</span>
                    </div>
                    <p className={`${text} leading-relaxed text-sm`}>{round.con}</p>
                  </div>
                </div>

                {round.factChecks && (round.factChecks.pro?.length > 0 || round.factChecks.con?.length > 0) && (
                  <div className={`border ${border} rounded-xl p-4 mb-4`}>
                    <p className="font-bold text-sm mb-3">Fact Checker Agent</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {['pro', 'con'].map(side => (
                        <div key={side}>
                          <p className={`text-xs font-semibold mb-2 ${side === 'pro' ? 'text-green-600' : 'text-red-600'}`}>
                            {side.toUpperCase()} claims
                          </p>
                          {round.factChecks[side as 'pro' | 'con']?.map((fc: any, i: number) => (
                            <div key={i} className={`mb-2 p-2 rounded-lg ${card} border ${border}`}>
                              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                fc.verdict === 'verified' ? 'bg-green-100 text-green-700' :
                                fc.verdict === 'disputed' ? 'bg-red-100 text-red-700' :
                                'bg-yellow-100 text-yellow-700'
                              }`}>
                                {fc.verdict}
                              </span>
                              <p className={`${muted} text-xs mt-1`}>{fc.claim}</p>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {mode === 'argue' && (
                  <div className={`border border-purple-200 ${dark ? 'bg-purple-900/10' : 'bg-purple-50'} rounded-xl p-4 mb-4`}>
                    <p className="font-bold text-purple-600 text-sm mb-1">Your turn — arguing for {userSide}</p>
                    {!round.userArgument ? (
                      index === rounds.length - 1 && !loading ? (
                        <div className="flex gap-2 mt-3">
                          <input
                            type="text"
                            value={userArg}
                            onChange={(e) => setUserArg(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && submitUserArgument()}
                            placeholder={`Make your ${userSide} argument...`}
                            className={`flex-1 border ${border} ${card} ${text} rounded-xl p-3 text-sm focus:outline-none focus:border-purple-500`}
                          />
                          <button
                            onClick={submitUserArgument}
                            disabled={submittingArg}
                            className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white font-bold py-3 px-4 rounded-xl flex items-center gap-1 text-sm"
                          >
                            <Send size={14} />
                            {submittingArg ? '...' : 'Submit'}
                          </button>
                        </div>
                      ) : null
                    ) : (
                      <div className="space-y-3 mt-3">
                        <div className={`border border-purple-200 ${dark ? 'bg-purple-900/20' : 'bg-purple-50'} rounded-xl p-3`}>
                          <div className="flex items-center gap-2 mb-1">
                            <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                            <span className="font-bold text-purple-600 text-sm">You ({userSide})</span>
                          </div>
                          <p className={`${text} text-sm`}>{round.userArgument}</p>
                        </div>
                        {round.proReply && (
                          <div className={`border border-green-200 ${dark ? 'bg-green-900/20' : 'bg-green-50'} rounded-xl p-3`}>
                            <div className="flex items-center gap-2 mb-1">
                              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                              <span className="font-bold text-green-600 text-sm">PRO responds to you</span>
                            </div>
                            <p className={`${text} text-sm`}>{round.proReply}</p>
                          </div>
                        )}
                        {round.conReply && (
                          <div className={`border border-red-200 ${dark ? 'bg-red-900/20' : 'bg-red-50'} rounded-xl p-3`}>
                            <div className="flex items-center gap-2 mb-1">
                              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                              <span className="font-bold text-red-600 text-sm">CON responds to you</span>
                            </div>
                            <p className={`${text} text-sm`}>{round.conReply}</p>
                          </div>
                        )}
                        {round.scores && (() => {
                          const scores = parseScores(round.scores)
                          return scores ? (
                            <div className={`border ${border} rounded-xl p-3`}>
                              <p className="font-bold text-sm mb-2">Judge Agent — Round {round.round} Scores</p>
                              <div className="grid grid-cols-3 gap-3">
                                {['PRO', 'CON', 'HUMAN'].map(side => (
                                  <div key={side}>
                                    <p className={`text-xs font-bold mb-1 ${side === 'PRO' ? 'text-green-600' : side === 'CON' ? 'text-red-600' : 'text-purple-600'}`}>
                                      {side === 'HUMAN' ? 'You' : side}
                                    </p>
                                    {Object.entries(scores[side] || {}).map(([key, val]: any) => (
                                      typeof val === 'number' && (
                                        <div key={key} className="flex items-center gap-1 mb-1">
                                          <span className={`${muted} text-xs w-16 capitalize`}>{key}</span>
                                          <div className={`flex-1 h-1.5 ${dark ? 'bg-gray-700' : 'bg-gray-200'} rounded-full`}>
                                            <div
                                              className={`h-1.5 rounded-full ${side === 'PRO' ? 'bg-green-500' : side === 'CON' ? 'bg-red-500' : 'bg-purple-500'}`}
                                              style={{ width: `${val * 10}%` }}
                                            />
                                          </div>
                                          <span className="text-xs font-bold">{val}</span>
                                        </div>
                                      )
                                    ))}
                                  </div>
                                ))}
                              </div>
                              {scores.roundWinner && (
                                <p className={`text-center text-sm font-bold mt-2 ${scores.roundWinner === 'PRO' ? 'text-green-600' : scores.roundWinner === 'CON' ? 'text-red-600' : 'text-purple-600'}`}>
                                  Round winner: {scores.roundWinner === 'HUMAN' ? 'You!' : scores.roundWinner}
                                </p>
                              )}
                              {scores.conclusion && (
                                <p className={`${muted} text-xs text-center mt-2 italic`}>{scores.conclusion}</p>
                              )}
                            </div>
                          ) : null
                        })()}
                      </div>
                    )}
                  </div>
                )}

                {mode === 'watch' && round.scores && (() => {
                  const scores = parseScores(round.scores)
                  return scores ? (
                    <div className={`border ${border} rounded-xl p-4`}>
                      <p className="font-bold mb-3 text-sm">Judge Agent — Round {round.round} Scores</p>
                      <div className="grid grid-cols-2 gap-4 mb-3">
                        {['PRO', 'CON'].map(side => (
                          <div key={side}>
                            <p className={`font-semibold text-sm mb-2 ${side === 'PRO' ? 'text-green-600' : 'text-red-600'}`}>{side}</p>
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
                          Round winner: {scores.roundWinner}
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

            {loading && (
              <div className="text-center py-8">
                <div className="w-10 h-10 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                <p className={muted}>
                  {currentRound === 0 ? 'Starting debate...' : `Loading Round ${currentRound + 1}...`}
                </p>
              </div>
            )}

            {/* Final Verdict */}
            {stage === 'finished' && finalWinner && (
              <div className={`border-2 ${verdictColor} rounded-xl p-8 text-center mb-4`}>
                <p className={`${muted} text-sm mb-2`}>Final Verdict</p>
                <h2 className={`text-3xl font-bold mb-2 ${verdictText}`}>
                  {finalWinner === 'DRAW' ? "It's a Draw!" :
                   finalWinner === 'HUMAN' ? 'You Won!' :
                   `${finalWinner} Wins!`}
                </h2>
                <p className={`${muted}`}>Based on cumulative judge scores across all 4 rounds</p>
              </div>
            )}

            {/* Final Conclusion */}
            {stage === 'finished' && (
              <div className={`border ${border} rounded-xl p-6 mb-8`}>
                <p className="font-bold mb-3">Final Conclusion</p>
                {conclusionLoading ? (
                  <div className="text-center py-4">
                    <div className="w-6 h-6 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p className={`${muted} text-sm`}>Generating final conclusion...</p>
                  </div>
                ) : (
                  <p className={`${muted} leading-relaxed`}>{finalConclusion}</p>
                )}
                <button onClick={resetDebate} className="mt-6 w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-8 rounded-xl">
                  Start New Debate
                </button>
              </div>
            )}

          </div>
        )}
      </div>
    </main>
  )
}