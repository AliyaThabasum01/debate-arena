import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const { data: rounds, error } = await supabase
      .from('rounds')
      .select('*')
      .eq('debate_id', id)
      .order('round_number', { ascending: true })

    if (error) throw error

    if (!rounds || rounds.length === 0) {
      return NextResponse.json({ rounds: [] })
    }

    const roundsWithArgs = await Promise.all(
      rounds.map(async (round) => {
        const { data: args } = await supabase
          .from('arguments')
          .select('*')
          .eq('round_id', round.id)
          .order('created_at', { ascending: true })

        return { ...round, arguments: args || [] }
      })
    )

    return NextResponse.json({ rounds: roundsWithArgs })
  } catch (error) {
    console.error('Error fetching rounds:', error)
    return NextResponse.json({ rounds: [] })
  }
}