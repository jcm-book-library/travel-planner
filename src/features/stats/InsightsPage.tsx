import { supabase } from '../../lib/supabase'
import { UN_MEMBERS } from '../globe/logic'
import { useBeen } from '../globe/useBeen'
import { useGlobeData } from '../globe/useGlobeData'

export default function InsightsPage() {
  const { data, loaded } = useGlobeData()
  const { counts } = useBeen(data)
  const pct = (counts.un / UN_MEMBERS) * 100
  return (
    <section className="page">
      <h1>Insights</h1>
      {loaded && (
        <p>
          You've been to {counts.un} of the {UN_MEMBERS} UN countries: {pct > 0 && pct < 1 ? 'under 1' : Math.round(pct)}%.
        </p>
      )}
      <p className="muted">Stories from your travels will live here.</p>
      {supabase && (
        <button className="btn" type="button" onClick={() => supabase?.auth.signOut()}>
          Sign out
        </button>
      )}
    </section>
  )
}
