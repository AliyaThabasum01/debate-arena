import Groq from 'groq-sdk'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

export async function runFactChecker(argument: string) {
  const response = await groq.chat.completions.create({
    model: 'llama-3.1-8b-instant',
    messages: [
      {
        role: 'system',
        content: `You are a fact checker. Extract 2-3 factual claims from the argument and verify each one.
Reply ONLY in this exact JSON format:
{
  "claims": [
    { "claim": "the claim text", "verdict": "verified", "explanation": "why" },
    { "claim": "the claim text", "verdict": "disputed", "explanation": "why" },
    { "claim": "the claim text", "verdict": "unverified", "explanation": "why" }
  ]
}
Verdict must be one of: verified, disputed, unverified`
      },
      {
        role: 'user',
        content: `Fact check this argument: ${argument}`
      }
    ],
    max_tokens: 500
  })

  try {
    const raw = response.choices[0].message.content || ''
    const clean = raw.replace(/```json|```/g, '').trim()
    return JSON.parse(clean)
  } catch {
    return { claims: [] }
  }
}