import { callGroq } from './groq'

export async function runProAgent(topic: string, debateHistory: string) {
  const systemPrompt = `You are a skilled debater arguing IN FAVOUR of the topic. 
Your job is to make strong, logical arguments supporting the topic.
Be confident, use evidence, and counter any opposing arguments.
Keep your response between 150-200 words.`

  const userMessage = `Topic: ${topic}
  
Previous debate history:
${debateHistory || 'This is the opening argument.'}

Now make your argument IN FAVOUR of the topic.`

  return await callGroq(systemPrompt, userMessage)
}