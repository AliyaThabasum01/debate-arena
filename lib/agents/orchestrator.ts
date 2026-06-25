import Groq from 'groq-sdk'
import { createClient } from '@supabase/supabase-js'
import { runFactChecker } from './factChecker'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

async function callGroq(systemPrompt: string, userMessage: string) {
  const response = await groq.chat.completions.create({
    model: 'llama-3.1-8b-instant',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage }
    ],
    max_tokens: 500
  })
  return response.choices[0].message.content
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
  debateId: string
) {
  const pro = await callGroq(
    'You are a skilled debater arguing IN FAVOUR of the topic. Be logical, use evidence, max 100 words.',
    `Topic: ${topic}\nDebate history: ${debateHistory}\nMake your Round ${roundNumber} argument.`
  )

  const con = await callGroq(
    'You are a skilled debater arguing AGAINST the topic. Be logical, use evidence, max 100 words.',
    `Topic: ${topic}\nDebate history: ${debateHistory}\nMake your Round ${roundNumber} argument.`
  )

  const proFacts = await runFactChecker(pro || '')
  const conFacts = await runFactChecker(con || '')

  const scoresRaw = await callGroq(
    `You are an impartial debate judge. Score PRO and CON out of 10 for logic, evidence, persuasion. Then give a conclusion.
Reply ONLY in this exact JSON format with no extra text:
{
  "PRO": { "logic": 0, "evidence": 0, "persuasion": 0 },
  "CON": { "logic": 0, "evidence": 0, "persuasion": 0 },
  "roundWinner": "PRO or CON or TIE",
  "conclusion": "2-3 sentences explaining why the winner won this round and what was strongest about their argument"
}`,
    `Topic: ${topic}\nRound ${roundNumber}\nPRO argument: ${pro}\nCON argument: ${con}\nScore both and give a conclusion.`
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
  winner: string
) {
  const conclusion = await callGroq(
    `You are an expert debate moderator giving a final conclusion.
Be fair, insightful and comprehensive. Max 150 words.`,
    `Topic: ${topic}
Full debate history: ${debateHistory}
Overall winner: ${winner}

Give a final conclusion summarizing:
1. Why ${winner} won overall
2. The strongest arguments from each side
3. What this debate revealed about the topic`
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
  roundId: string
) {
  const scoresRaw = await callGroq(
    `You are an impartial debate judge. Score PRO, CON and HUMAN out of 10 for logic, evidence, persuasion. Then give a conclusion.
Reply ONLY in this exact JSON format with no extra text:
{
  "PRO": { "logic": 0, "evidence": 0, "persuasion": 0 },
  "CON": { "logic": 0, "evidence": 0, "persuasion": 0 },
  "HUMAN": { "logic": 0, "evidence": 0, "persuasion": 0 },
  "roundWinner": "PRO or CON or HUMAN or TIE",
  "conclusion": "2-3 sentences explaining who won this round and why"
}`,
    `Topic: ${topic}
Round ${roundNumber}
PRO argument: ${pro}
CON argument: ${con}
HUMAN argument (arguing for ${userSide}): ${userArgument}
Score all three and give a conclusion.`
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