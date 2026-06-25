import { NextRequest, NextResponse } from 'next/server'
import { startDebate, runSingleRound, generateFinalConclusion } from '../../../lib/agents/orchestrator'

export async function POST(request: NextRequest) {
  try {
    const { topic, round, debateHistory, debateId, generateConclusion, winner } = await request.json()

    if (!topic) {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 })
    }

    // Generate final conclusion
    if (generateConclusion && winner) {
      const conclusion = await generateFinalConclusion(topic, debateHistory, winner)
      return NextResponse.json({ conclusion })
    }

    // First call — create debate and run round 1
    if (!debateId) {
      const newDebateId = await startDebate(topic)
      const roundData = await runSingleRound(topic, round || 1, debateHistory || '', newDebateId)
      return NextResponse.json({ 
        debateId: newDebateId, 
        round: {
          roundId: roundData.roundId,
          round: roundData.round,
          pro: roundData.pro,
          con: roundData.con,
          scores: roundData.scores,
          factChecks: roundData.factChecks
        }
      })
    }

    // Subsequent calls — run next round
    const roundData = await runSingleRound(topic, round, debateHistory, debateId)
    return NextResponse.json({ 
      round: {
        roundId: roundData.roundId,
        round: roundData.round,
        pro: roundData.pro,
        con: roundData.con,
        scores: roundData.scores,
        factChecks: roundData.factChecks
      }
    })

  } catch (error) {
    console.error('Debate error:', error)
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
  }
}