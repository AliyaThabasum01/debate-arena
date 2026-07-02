import Groq from 'groq-sdk'
import { createClient } from '@supabase/supabase-js'
import { runFactChecker } from './factChecker'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

async function callGroq(systemPrompt: string, userMessage: string, maxTokens: number = 400) {
  const response = await groq.chat.completions.create({
    model: 'llama-3.1-8b-instant',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage }
    ],
    max_tokens: maxTokens
  })
  return response.choices[0].message.content
}

export async function extractSides(topic: string): Promise<{ proSide: string, conSide: string }> {
  // Manual extraction first for VS / OR topics
  const separators = [' vs ', ' vs. ', ' or ', ' versus ', ' against ', ' v/s ']
  for (const sep of separators) {
    if (topic.toLowerCase().includes(sep)) {
      const parts = topic.split(new RegExp(sep, 'i'))
      if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
        return {
          proSide: parts[0].trim(),
          conSide: parts[1].trim()
        }
      }
    }
  }

  // AI extraction for question-style topics
  const raw = await callGroq(
    `Extract the two sides of a debate topic. Reply ONLY with valid JSON, no markdown, no extra text.
The sides should be short and clear — 1-5 words each.
Examples:
- "Is social media harmful?" → {"proSide":"Social media is harmful","conSide":"Social media is not harmful"}
- "Should college be free?" → {"proSide":"College should be free","conSide":"College should not be free"}
- "childhood vs adult life" → {"proSide":"Childhood","conSide":"Adult life"}
- "Work from home debate" → {"proSide":"Work from home is better","conSide":"Office work is better"}`,
    `Topic: "${topic}"\nReturn ONLY JSON: {"proSide":"...","conSide":"..."}`,
    150
  )
  try {
    const clean = (raw || '').replace(/```json|```/g, '').trim()
    const parsed = JSON.parse(clean)
    if (!parsed.proSide || parsed.proSide === 'Side A' || parsed.proSide === 'PRO' || parsed.proSide === 'Side 1') {
      throw new Error('Generic sides')
    }
    return parsed
  } catch {
    // Last resort — use first and last word of topic
    const words = topic.trim().split(' ')
    return {
      proSide: words[0] || 'Side A',
      conSide: words[words.length - 1] || 'Side B'
    }
  }
}

export async function startDebate(topic: string) {
  const { data: debate } = await supabase
    .from('debates')
    .insert({ topic, status: 'active' })
    .select()
    .single()
  return debate?.id
}

export async function runSingleRound(
  topic: string,
  roundNumber: number,
  debateHistory: string,
  debateId: string,
  proSide: string,
  conSide: string
) {
  const shortHistory = debateHistory.split('\n').slice(-20).join('\n')

  const pro = await callGroq(
    `You are debating FOR "${proSide}". Be logical, use evidence, max 80 words. Argue only for your side.`,
    `Topic: ${topic}\nYour side: ${proSide}\nRecent history: ${shortHistory}\nRound ${roundNumber} argument:`,
    200
  )

  const con = await callGroq(
    `You are debating FOR "${conSide}". Be logical, use evidence, max 80 words. Argue only for your side.`,
    `Topic: ${topic}\nYour side: ${conSide}\nRecent history: ${shortHistory}\nRound ${roundNumber} argument:`,
    200
  )

  const proFacts = await runFactChecker(pro || '')
  const conFacts = await runFactChecker(con || '')

  const scoresRaw = await callGroq(
    `You are a debate judge. Reply ONLY with valid JSON. No markdown. No text outside JSON.
Return EXACTLY this structure with real numbers:
{"PRO":{"logic":7,"evidence":7,"persuasion":7},"CON":{"logic":7,"evidence":7,"persuasion":7},"roundWinner":"${proSide}","conclusion":"one sentence reason"}
For roundWinner use EXACTLY "${proSide}" or "${conSide}" or "TIE".`,
    `"${proSide}": ${pro}\n"${conSide}": ${con}`,
    200
  )

  const { data: roundData } = await supabase
    .from('rounds')
    .insert({ debate_id: debateId, round_number: roundNumber, scores: scoresRaw })
    .select()
    .single()

  await supabase.from('arguments').insert([
    { round_id: roundData?.id, speaker: 'PRO', content: pro },
    { round_id: roundData?.id, speaker: 'CON', content: con }
  ])

  return {
    roundId: roundData?.id,
    round: roundNumber,
    pro,
    con,
    scores: scoresRaw,
    factChecks: {
      pro: proFacts.claims || [],
      con: conFacts.claims || []
    }
  }
}

export async function generateFinalConclusion(
  topic: string,
  debateHistory: string,
  winner: string,
  proSide: string,
  conSide: string
) {
  const conclusion = await callGroq(
    `You are a debate moderator. Give a structured final conclusion. Max 150 words.
Format EXACTLY like this:

Winner: [winner name]

Why they won:
- [reason 1]
- [reason 2]

Strongest argument from ${proSide}:
- [point]

Strongest argument from ${conSide}:
- [point]

Key insight:
- [what this debate revealed]`,
    `Topic: ${topic}\nWinner: ${winner}\n${proSide} vs ${conSide}`,
    400
  )
  return conclusion
}

export async function judgeRound(
  topic: string,
  roundNumber: number,
  pro: string,
  con: string,
  userArgument: string,
  userSide: string,
  roundId: string,
  proSide: string,
  conSide: string
) {
  const scoresRaw = await callGroq(
    `You are a debate judge. Reply ONLY with valid JSON. No markdown. No text outside JSON.
Return EXACTLY this structure with real numbers:
{"PRO":{"logic":7,"evidence":7,"persuasion":7},"CON":{"logic":7,"evidence":7,"persuasion":7},"HUMAN":{"logic":7,"evidence":7,"persuasion":7},"roundWinner":"${proSide}","conclusion":"one sentence reason"}
For roundWinner use EXACTLY "${proSide}" or "${conSide}" or "You" or "TIE".`,
    `"${proSide}": ${pro}\n"${conSide}": ${con}\nHuman (${userSide}): ${userArgument}`,
    250
  )

  await supabase
    .from('rounds')
    .update({ scores: scoresRaw })
    .eq('id', roundId)

  return scoresRaw
}

export async function endDebate(debateId: string) {
  await supabase
    .from('debates')
    .update({ status: 'completed' })
    .eq('id', debateId)
}