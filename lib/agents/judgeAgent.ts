import { callGroq } from './groq'

export async function runJudgeAgent(topic: string, proArgument: string, conArgument: string) {
  const systemPrompt = `You are an impartial debate judge.
Score each debater on three criteria, each out of 10:
- Logic (0-10)
- Evidence (0-10)  
- Persuasion (0-10)
Respond ONLY in this exact JSON format:
{
  "pro": { "logic": 0, "evidence": 0, "persuasion": 0, "reasoning": "" },
  "con": { "logic": 0, "evidence": 0, "persuasion": 0, "reasoning": "" }
}`

  const userMessage = `Topic: ${topic}

PRO argument:
${proArgument}

CON argument:
${conArgument}

Score both debaters.`

  return await callGroq(systemPrompt, userMessage)
}