import { supabase } from '../../lib/supabase'

export default function StatsPage() {
  return (
    <section className="page">
      <h1>Stats</h1>
      <p className="muted">Lists and progress come later.</p>
      {supabase && (
        <button className="btn" type="button" onClick={() => supabase?.auth.signOut()}>
          Sign out
        </button>
      )}
    </section>
  )
}
