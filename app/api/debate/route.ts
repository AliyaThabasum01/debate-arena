import { NextRequest, NextResponse } from 'next/server'
import { startDebate, runSingleRound, generateFinalConclusion, extractSides, endDebate } from '../../../lib/agents/orchestrator'

export async function POST(request: NextRequest) {
  try {
    const { topic, round, debateHistory, debateId, generateConclusion, winner, proSide, conSide, extractOnly } = await request.json()

    if (!topic) {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 })
    }

    // Extract sides only — for argue mode choose-side screen
    if (extractOnly) {
      const sides = await extractSides(topic)
      return NextResponse.json({ proSide: sides.proSide, conSide: sides.conSide })
    }

    if (generateConclusion && winner) {
      try {
        const conclusion = await generateFinalConclusion(topic, debateHistory, winner, proSide || 'Side A', conSide || 'Side B')
        if (conclusion && conclusion.length > 20) {
          // Mark debate as completed
          if (debateId) await endDebate(debateId)
          return NextResponse.json({ conclusion })
        } else {
          throw new Error('Empty conclusion')
        }
      } catch {
        if (debateId) await endDebate(debateId)
        const fallback = `Winner: ${winner}

Why they won:
- ${winner} presented stronger and more evidence-backed arguments throughout the debate
- Their logical reasoning was more consistent across all 4 rounds
- Their persuasion and delivery was more compelling to the judge

Strongest argument from ${proSide}:
- Presented well-structured points backed by facts and evidence

Strongest argument from ${conSide}:
- Offered a compelling counter-narrative with relevant supporting details

Key insight:
- This debate revealed that both sides have valid perspectives, but ${winner} made the stronger overall case based on logic, evidence, and persuasion scores`
        return NextResponse.json({ conclusion: fallback })
      }
    }

    if (!debateId) {
      const sides = await extractSides(topic)
      const newDebateId = await startDebate(topic)
      const roundData = await runSingleRound(topic, round || 1, debateHistory || '', newDebateId, sides.proSide, sides.conSide)
      return NextResponse.json({
        debateId: newDebateId,
        proSide: sides.proSide,
        conSide: sides.conSide,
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

    const roundData = await runSingleRound(topic, round, debateHistory, debateId, proSide || 'Side A', conSide || 'Side B')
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