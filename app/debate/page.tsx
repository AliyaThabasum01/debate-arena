'use client'

import { useState, useRef } from 'react'
import { Swords, ChevronLeft, Sun, Moon, Send, Eye, MessageSquare, ChevronRight, RefreshCw, Copy } from 'lucide-react'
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
  skipped?: boolean
}

type Stage = 'setup' | 'choose-side' | 'debating' | 'finished'

export default function DebatePage() {
  const { dark, setDark } = useTheme()
  const [stage, setStage] = useState<Stage>('setup')
  const [mode, setMode] = useState<'watch' | 'argue'>('watch')
  const [topic, setTopic] = useState('')
  const [proSide, setProSide] = useState('')
  const [conSide, setConSide] = useState('')
  const proSideRef = useRef('')
  const conSideRef = useRef('')
  const [userSide, setUserSide] = useState<'PRO' | 'CON' | ''>('')
  const [userReason, setUserReason] = useState('')
  const [debateId, setDebateId] = useState('')
  const [rounds, setRounds] = useState<Round[]>([])
  const [currentRound, setCurrentRound] = useState(0)
  const [loading, setLoading] = useState(false)
  const [extractingLoading, setExtractingLoading] = useState(false)
  const [userArg, setUserArg] = useState('')
  const [submittingArg, setSubmittingArg] = useState(false)
  const [debateHistory, setDebateHistory] = useState('')
  const [finalWinner, setFinalWinner] = useState('')
  const [finalConclusion, setFinalConclusion] = useState('')
  const [conclusionLoading, setConclusionLoading] = useState(false)
  const [votes, setVotes] = useState<{[key: number]: string}>({})
  const [voteReasons, setVoteReasons] = useState<{[key: number]: string}>({})
  const [submittedVoteReasons, setSubmittedVoteReasons] = useState<{[key: number]: boolean}>({})
  const [copied, setCopied] = useState(false)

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
    if (humanTotal > proTotal && humanTotal > conTotal) return 'You'
    if (proTotal > conTotal) return proSideRef.current
    if (conTotal > proTotal) return conSideRef.current
    return 'Draw'
  }

  async function fetchFinalConclusion(winner: string, history: string, currentDebateId: string) {
    setConclusionLoading(true)
    try {
      const response = await fetch('/api/debate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          generateConclusion: true,
          winner,
          debateHistory: history,
          proSide: proSideRef.current,
          conSide: conSideRef.current,
          debateId: currentDebateId
        })
      })
      const data = await response.json()
      setFinalConclusion(data.conclusion || `Winner: ${winner}\n\nBased on cumulative scores across all 4 rounds, ${winner} made the stronger overall case.`)
    } catch {
      setFinalConclusion(`Winner: ${winner}\n\nBased on cumulative scores across all 4 rounds, ${winner} made the stronger overall case.`)
    } finally {
      setConclusionLoading(false)
    }
  }

  async function startDebate() {
    if (!topic.trim()) return

    if (mode === 'argue') {
      setExtractingLoading(true)
      try {
        const res = await fetch('/api/debate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic, extractOnly: true })
        })
        const data = await res.json()
        if (data.proSide) {
          proSideRef.current = data.proSide
          conSideRef.current = data.conSide
          setProSide(data.proSide)
          setConSide(data.conSide)
        }
      } catch {}
      setExtractingLoading(false)
      setStage('choose-side')
      return
    }

    setRounds([])
    setCurrentRound(0)
    setDebateHistory('')
    setFinalWinner('')
    setFinalConclusion('')
    setProSide('')
    setConSide('')
    setVotes({})
    setVoteReasons({})
    setSubmittedVoteReasons({})
    setCopied(false)
    proSideRef.current = ''
    conSideRef.current = ''
    await runRound(1, '', '', [])
  }

  async function confirmSide() {
    if (!userSide) return
    setRounds([])
    setCurrentRound(0)
    setDebateHistory('')
    setFinalWinner('')
    setFinalConclusion('')
    setVotes({})
    setVoteReasons({})
    setSubmittedVoteReasons({})
    setCopied(false)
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
          debateId: currentDebateId || undefined,
          proSide: proSideRef.current || undefined,
          conSide: conSideRef.current || undefined
        })
      })
      const data = await response.json()

      const newDebateId = currentDebateId || data.debateId
      setDebateId(newDebateId)

      if (!currentDebateId && data.proSide) {
        proSideRef.current = data.proSide
        conSideRef.current = data.conSide
        setProSide(data.proSide)
        setConSide(data.conSide)
      }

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

      const newHistory = history + `\nRound ${roundNum}:\n${proSideRef.current}: ${data.round.pro}\n${conSideRef.current}: ${data.round.con}\n`
      setDebateHistory(newHistory)

      if (mode === 'watch') {
        if (roundNum < 4) {
          await runRound(roundNum + 1, newDebateId, newHistory, updatedRounds)
        } else {
          const winner = getWinnerFromRounds(updatedRounds)
          setFinalWinner(winner)
          setStage('finished')
          await fetchFinalConclusion(winner, newHistory, newDebateId)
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
          userSide: userSide === 'PRO' ? proSideRef.current : conSideRef.current,
          roundId: currentRoundData.roundId,
          proSide: proSideRef.current,
          conSide: conSideRef.current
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
        await fetchFinalConclusion(winner, debateHistory, debateId)
      }

    } catch (err) {
      console.error(err)
    } finally {
      setSubmittingArg(false)
    }
  }

  async function skipRound() {
    const updatedRounds = rounds.map(r =>
      r.round === currentRound ? { ...r, skipped: true } : r
    )
    setRounds(updatedRounds)

    if (currentRound < 4) {
      await runRound(currentRound + 1, debateId, debateHistory, updatedRounds)
    } else {
      const winner = getWinnerFromRounds(updatedRounds)
      setFinalWinner(winner)
      setStage('finished')
      await fetchFinalConclusion(winner, debateHistory, debateId)
    }
  }

  function copyLink() {
    const link = `${window.location.origin}/watch/${debateId}`
    navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function resetDebate() {
    setStage('setup')
    setRounds([])
    setCurrentRound(0)
    setDebateId('')
    setDebateHistory('')
    setUserSide('')
    setUserReason('')
    setFinalWinner('')
    setFinalConclusion('')
    setTopic('')
    setUserArg('')
    setProSide('')
    setConSide('')
    setVotes({})
    setVoteReasons({})
    setSubmittedVoteReasons({})
    setCopied(false)
    proSideRef.current = ''
    conSideRef.current = ''
  }

  function vote(round: number, side: string) {
    setVotes(prev => ({ ...prev, [round]: side }))
  }

  const displayProSide = proSide || proSideRef.current || 'Side A'
  const displayConSide = conSide || conSideRef.current || 'Side B'
  const verdictColor = finalWinner === 'Draw' ? 'border-yellow-500' : finalWinner === 'You' ? 'border-purple-500' : 'border-green-500'
  const verdictText = finalWinner === 'Draw' ? 'text-yellow-600' : finalWinner === 'You' ? 'text-purple-600' : 'text-green-600'
  const isDebating = stage === 'debating' || stage === 'finished'

  return (
    <main className={`min-h-screen ${bg} ${text} transition-colors duration-300`}>

      <nav className={`sticky top-0 z-50 border-b ${border} px-8 py-4 flex items-center justify-between ${bg}`}>
        <div className="flex items-center gap-2">
          <Swords className="text-purple-600" size={24} />
          <span className="font-bold text-xl">Debate Arena</span>
        </div>
        <div className="flex items-center gap-4">
          {isDebating && (
            <button onClick={resetDebate} className={`flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg border ${border} ${card} hover:border-purple-400 transition-colors`}>
              <RefreshCw size={14} /> New Debate
            </button>
          )}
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
              <button onClick={() => setMode('watch')} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold transition-colors ${mode === 'watch' ? 'bg-purple-600 text-white' : muted}`}>
                <Eye size={18} /> Watch Mode
              </button>
              <button onClick={() => setMode('argue')} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold transition-colors ${mode === 'argue' ? 'bg-purple-600 text-white' : muted}`}>
                <MessageSquare size={18} /> Argue Mode
              </button>
            </div>
            <p className={`${muted} text-center text-sm mb-8`}>
              {mode === 'watch' ? 'Watch AI agents debate across 4 rounds and vote on who you think is winning' : 'Choose a side and argue with AI agents across 4 rounds. Get scored by the judge!'}
            </p>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && startDebate()}
              placeholder="e.g. Figma vs Adobe XD, Is social media harmful?"
              className={`w-full border ${border} ${card} ${text} rounded-xl p-4 text-lg focus:outline-none focus:border-purple-500 mb-4`}
            />
            <button
              onClick={startDebate}
              disabled={!topic.trim() || extractingLoading}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white font-bold py-4 rounded-xl text-lg flex items-center justify-center gap-2"
            >
              {extractingLoading ? 'Analysing topic...' : <>Start Debate <ChevronRight size={20} /></>}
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
            <div className="grid grid-cols-2 gap-4 mb-6">
              <button onClick={() => setUserSide('PRO')} className={`p-6 rounded-xl border-2 transition-colors ${userSide === 'PRO' ? 'border-green-500 bg-green-50' : `border ${border} ${card}`}`}>
                <div className="w-4 h-4 bg-green-500 rounded-full mx-auto mb-3"></div>
                <p className="font-bold text-green-600 text-lg">{displayProSide}</p>
                <p className={`${muted} text-sm mt-1`}>Argue for this side</p>
              </button>
              <button onClick={() => setUserSide('CON')} className={`p-6 rounded-xl border-2 transition-colors ${userSide === 'CON' ? 'border-red-500 bg-red-50' : `border ${border} ${card}`}`}>
                <div className="w-4 h-4 bg-red-500 rounded-full mx-auto mb-3"></div>
                <p className="font-bold text-red-600 text-lg">{displayConSide}</p>
                <p className={`${muted} text-sm mt-1`}>Argue for this side</p>
              </button>
            </div>
            <div className="mb-6 text-left">
              <p className={`${muted} text-sm mb-2`}>Why are you choosing this side? <span className="text-xs">(optional)</span></p>
              <input
                type="text"
                value={userReason}
                onChange={(e) => setUserReason(e.target.value)}
                placeholder="Share your reason..."
                className={`w-full border ${border} ${card} ${text} rounded-xl p-3 text-sm focus:outline-none focus:border-purple-500`}
              />
            </div>
            <button onClick={confirmSide} disabled={!userSide} className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white font-bold py-4 rounded-xl text-lg">
              Start Debating
            </button>
          </div>
        )}

        {/* DEBATING */}
        {isDebating && (
          <div>
            <div className="text-center mb-8">
              <div className={`${card} border ${border} rounded-xl p-3 inline-block mb-4`}>
                <p className={`${muted} text-xs`}>Topic</p>
                <p className="font-bold">{topic}</p>
              </div>
              <div className="flex justify-center gap-2 mb-4">
                {[1, 2, 3, 4].map(r => (
                  <div key={r} className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${r < currentRound ? 'bg-purple-600 text-white' : r === currentRound ? 'bg-purple-200 text-purple-700 border-2 border-purple-600' : `${card} border ${border} ${muted}`}`}>
                      {r}
                    </div>
                    {r < 4 && <div className={`w-8 h-0.5 ${r < currentRound ? 'bg-purple-600' : 'bg-gray-200'}`}></div>}
                  </div>
                ))}
              </div>
              {displayProSide !== 'Side A' && (
                <div className="flex justify-center gap-6">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                    <span className="text-sm font-semibold text-green-600">{displayProSide}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                    <span className="text-sm font-semibold text-red-600">{displayConSide}</span>
                  </div>
                </div>
              )}
              {userReason && mode === 'argue' && (
                <p className={`${muted} text-xs mt-3 italic`}>Your reason: "{userReason}"</p>
              )}
            </div>

            {rounds.map((round, index) => (
              <div key={round.round} className="mb-12">

                {/* Round badge — big purple */}
                <div className="text-center mb-4">
                  <span className="bg-purple-600 text-white font-bold px-6 py-2 rounded-full text-base">
                    Round {round.round} of 4
                  </span>
                </div>

                {/* Orchestrator box — purple */}
                <div className="bg-purple-600 rounded-xl p-4 mb-4 text-center">
                  <p className="text-purple-200 text-xs mb-1">Orchestrator</p>
                  <p className="font-semibold text-sm text-white">
                    {round.round === 1 ? 'Opening arguments — both sides make their case' :
                     round.round === 4 ? 'Final round — closing arguments' :
                     `Round ${round.round} — rebuttals and counter-arguments`}
                  </p>
                </div>

                {/* Arguments — normal size text */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div className={`border border-green-200 ${dark ? 'bg-green-900/20' : 'bg-green-50'} rounded-xl p-6`}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                      <span className="font-bold text-green-600 text-base">{displayProSide}</span>
                    </div>
                    <p className={`${text} leading-relaxed text-base`}>{round.pro}</p>
                  </div>
                  <div className={`border border-red-200 ${dark ? 'bg-red-900/20' : 'bg-red-50'} rounded-xl p-6`}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                      <span className="font-bold text-red-600 text-base">{displayConSide}</span>
                    </div>
                    <p className={`${text} leading-relaxed text-base`}>{round.con}</p>
                  </div>
                </div>

                {/* Audience Vote — Watch Mode */}
                {mode === 'watch' && (
                  <div className={`border ${border} rounded-xl p-4 mb-4 text-center`}>
                    <p className={`${muted} text-sm mb-3`}>Who do you think is winning this round?</p>
                    <div className="flex justify-center gap-3 mb-3">
                      <button onClick={() => vote(round.round, displayProSide)} className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${votes[round.round] === displayProSide ? 'bg-green-500 text-white' : `${card} border ${border} hover:border-green-400`}`}>
                        {displayProSide}
                      </button>
                      <button onClick={() => vote(round.round, displayConSide)} className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${votes[round.round] === displayConSide ? 'bg-red-500 text-white' : `${card} border ${border} hover:border-red-400`}`}>
                        {displayConSide}
                      </button>
                    </div>
                    {votes[round.round] && !submittedVoteReasons[round.round] && (
                      <div className="mt-2">
                        <p className={`${muted} text-xs mb-2`}>You voted: <span className="font-bold">{votes[round.round]}</span></p>
                        <input
                          type="text"
                          value={voteReasons[round.round] || ''}
                          onChange={(e) => setVoteReasons(prev => ({ ...prev, [round.round]: e.target.value }))}
                          placeholder="Why do you think so? (optional)"
                          className={`w-full border ${border} ${card} ${text} rounded-lg p-2 text-xs focus:outline-none focus:border-purple-500 mb-2`}
                        />
                        <button
                          onClick={() => setSubmittedVoteReasons(prev => ({ ...prev, [round.round]: true }))}
                          className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2 px-4 rounded-lg"
                        >
                          Submit
                        </button>
                      </div>
                    )}
                    {submittedVoteReasons[round.round] && (
                      <p className={`${muted} text-xs mt-2`}>
                        Voted: <span className="font-bold">{votes[round.round]}</span>
                        {voteReasons[round.round] && ` — "${voteReasons[round.round]}"`}
                      </p>
                    )}
                  </div>
                )}

                {round.factChecks && (round.factChecks.pro?.length > 0 || round.factChecks.con?.length > 0) && (
                  <div className={`border ${border} rounded-xl p-4 mb-4`}>
                    <p className="font-bold text-sm mb-3">Fact Checker Agent</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {['pro', 'con'].map(side => (
                        <div key={side}>
                          <p className={`text-xs font-semibold mb-2 ${side === 'pro' ? 'text-green-600' : 'text-red-600'}`}>
                            {side === 'pro' ? displayProSide : displayConSide} claims
                          </p>
                          {round.factChecks[side as 'pro' | 'con']?.map((fc: any, i: number) => (
                            <div key={i} className={`mb-2 p-2 rounded-lg ${card} border ${border}`}>
                              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${fc.verdict === 'verified' ? 'bg-green-100 text-green-700' : fc.verdict === 'disputed' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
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

                {/* Argue Mode */}
                {mode === 'argue' && (
                  <div className={`border border-purple-200 ${dark ? 'bg-purple-900/10' : 'bg-purple-50'} rounded-xl p-4 mb-4`}>
                    <p className="font-bold text-purple-600 text-sm mb-3">Your turn — arguing for {userSide === 'PRO' ? displayProSide : displayConSide}</p>

                    {round.skipped ? (
                      <div className={`p-3 rounded-lg ${card} border ${border}`}>
                        <p className={`${muted} text-sm italic`}>You skipped this round.</p>
                      </div>
                    ) : !round.userArgument ? (
                      index === rounds.length - 1 && !loading ? (
                        <div>
                          <textarea
                            value={userArg}
                            onChange={(e) => setUserArg(e.target.value)}
                            placeholder={`Make your argument for ${userSide === 'PRO' ? displayProSide : displayConSide}...`}
                            rows={3}
                            className={`w-full border ${border} ${card} ${text} rounded-xl p-3 text-sm focus:outline-none focus:border-purple-500 mb-3 resize-none`}
                          />
                          {/* Skip and I agree FIRST */}
                          <div className="flex gap-2 mb-2">
                            <button
                              onClick={skipRound}
                              className={`flex-1 py-2 rounded-lg text-sm font-semibold border ${border} ${card} hover:border-gray-400 transition-colors`}
                            >
                              Skip this round
                            </button>
                            <button
                              onClick={() => setUserArg(`I agree with ${userSide === 'PRO' ? displayProSide : displayConSide} and fully support their argument.`)}
                              className={`flex-1 py-2 rounded-lg text-sm font-semibold border ${border} ${card} hover:border-purple-400 transition-colors`}
                            >
                              I agree with {userSide === 'PRO' ? displayProSide : displayConSide}
                            </button>
                          </div>
                          {/* Submit LAST */}
                          <button
                            onClick={submitUserArgument}
                            disabled={submittingArg || !userArg.trim()}
                            className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 text-sm"
                          >
                            <Send size={14} />
                            {submittingArg ? 'Submitting...' : 'Submit Argument'}
                          </button>
                        </div>
                      ) : null
                    ) : (
                      <div className="space-y-3">
                        <div className={`border border-purple-200 ${dark ? 'bg-purple-900/20' : 'bg-purple-50'} rounded-xl p-3`}>
                          <div className="flex items-center gap-2 mb-1">
                            <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                            <span className="font-bold text-purple-600 text-sm">You ({userSide === 'PRO' ? displayProSide : displayConSide})</span>
                          </div>
                          <p className={`${text} text-sm`}>{round.userArgument}</p>
                        </div>
                        {round.proReply && (
                          <div className={`border border-green-200 ${dark ? 'bg-green-900/20' : 'bg-green-50'} rounded-xl p-3`}>
                            <div className="flex items-center gap-2 mb-1">
                              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                              <span className="font-bold text-green-600 text-sm">{displayProSide} responds</span>
                            </div>
                            <p className={`${text} text-sm`}>{round.proReply}</p>
                          </div>
                        )}
                        {round.conReply && (
                          <div className={`border border-red-200 ${dark ? 'bg-red-900/20' : 'bg-red-50'} rounded-xl p-3`}>
                            <div className="flex items-center gap-2 mb-1">
                              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                              <span className="font-bold text-red-600 text-sm">{displayConSide} responds</span>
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
                                      {side === 'PRO' ? displayProSide : side === 'CON' ? displayConSide : 'You'}
                                    </p>
                                    {Object.entries(scores[side] || {}).map(([key, val]: any) => (
                                      typeof val === 'number' && (
                                        <div key={key} className="flex items-center gap-1 mb-1">
                                          <span className={`${muted} text-xs w-16 capitalize`}>{key}</span>
                                          <div className={`flex-1 h-1.5 ${dark ? 'bg-gray-700' : 'bg-gray-200'} rounded-full`}>
                                            <div className={`h-1.5 rounded-full ${side === 'PRO' ? 'bg-green-500' : side === 'CON' ? 'bg-red-500' : 'bg-purple-500'}`} style={{ width: `${val * 10}%` }} />
                                          </div>
                                          <span className="text-xs font-bold">{val}</span>
                                        </div>
                                      )
                                    ))}
                                  </div>
                                ))}
                              </div>
                              {scores.roundWinner && (
                                <p className="text-center text-sm font-bold mt-2 text-purple-600">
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
                            <p className={`font-semibold text-sm mb-2 ${side === 'PRO' ? 'text-green-600' : 'text-red-600'}`}>
                              {side === 'PRO' ? displayProSide : displayConSide}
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
                        <p className="text-center text-sm font-bold text-green-600">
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
                  {currentRound === 0 ? 'Analysing topic and starting debate...' : `Loading Round ${currentRound + 1}...`}
                </p>
              </div>
            )}

            {stage === 'finished' && finalWinner && (
              <div className={`border-2 ${verdictColor} rounded-xl p-8 text-center mb-4`}>
                <p className={`${muted} text-sm mb-2`}>Final Verdict</p>
                <h2 className={`text-3xl font-bold mb-2 ${verdictText}`}>
                  {finalWinner === 'Draw' ? "It's a Draw!" : finalWinner === 'You' ? 'You Won!' : `${finalWinner} Wins!`}
                </h2>
                <p className={muted}>Based on cumulative judge scores across all 4 rounds</p>
              </div>
            )}

            {stage === 'finished' && (
              <div className={`border ${border} rounded-xl p-6 mb-8`}>
                <p className="font-bold mb-3 text-lg">Final Conclusion</p>
                {conclusionLoading ? (
                  <div className="text-center py-4">
                    <div className="w-6 h-6 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p className={`${muted} text-sm`}>Generating final conclusion...</p>
                  </div>
                ) : finalConclusion ? (
                  <div className="space-y-2">
                    {finalConclusion.split('\n').filter(line => line.trim()).map((line, i) => {
                      if (line.startsWith('Winner:')) {
                        return <p key={i} className="font-bold text-purple-600 text-base">{line}</p>
                      } else if (line.endsWith(':')) {
                        return <p key={i} className={`font-bold ${text} mt-3`}>{line}</p>
                      } else if (line.startsWith('-')) {
                        return <p key={i} className={`${muted} text-sm ml-3`}>{line}</p>
                      } else {
                        return <p key={i} className={`${muted} text-sm`}>{line}</p>
                      }
                    })}
                  </div>
                ) : (
                  <p className={`${muted} text-sm`}>No conclusion available.</p>
                )}
                <div className="mt-6 flex gap-3">
                  <button onClick={copyLink} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border ${border} ${card} font-semibold text-sm hover:border-purple-400 transition-colors`}>
                    <Copy size={14} />
                    {copied ? 'Copied!' : 'Copy Share Link'}
                  </button>
                  <button onClick={resetDebate} className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl text-sm">
                    Start New Debate
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}