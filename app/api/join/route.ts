import { NextRequest, NextResponse } from 'next/server'
import { judgeRound } from '../../../lib/agents/orchestrator'
import Groq from 'groq-sdk'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

export async function POST(request: NextRequest) {
  try {
    const { topic, roundNumber, pro, con, userArgument, userSide, roundId } = await request.json()

    // Get AI agents to respond to user
    const proResponse = await groq.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [
        { role: 'system', content: 'You are a PRO debater. A human just made an argument. Respond directly to them in max 80 words.' },
        { role: 'user', content: `Topic: ${topic}\nHuman argued: ${userArgument}\nRespond to them.` }
      ],
      max_tokens: 200
    })

    const conResponse = await groq.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [
        { role: 'system', content: 'You are a CON debater. A human just made an argument. Respond directly to them in max 80 words.' },
        { role: 'user', content: `Topic: ${topic}\nHuman argued: ${userArgument}\nRespond to them.` }
      ],
      max_tokens: 200
    })

    const proReply = proResponse.choices[0].message.content
    const conReply = conResponse.choices[0].message.content

    // Judge scores all three
    const scores = await judgeRound(
      topic,
      roundNumber,
      pro,
      con,
      userArgument,
      userSide,
      roundId
    )

    return NextResponse.json({ proReply, conReply, scores })
  } catch (error) {
    console.error('Join error:', error)
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
  }
}