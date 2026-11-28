import { isConfigured } from '../lib/supabase'

export default function NotConnectedBanner() {
  if (isConfigured) return null
  return (
    <div className="banner" role="status">
      Not connected to the database yet.
    </div>
  )
}
