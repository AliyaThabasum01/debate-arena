import { runDebate } from './lib/agents/orchestrator.ts'

const topic = "Social media is harmful to society"

const result = await runDebate(topic)

console.log("\n=== DEBATE COMPLETE ===")
console.log(`Total rounds: ${result.length}`)