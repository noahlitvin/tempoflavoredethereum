import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Demo } from './AccountMark'
import { accountName, usd } from './wallet-data'

function policySummary(demo: Demo) {
  if (demo.accountId === 'treasury') return '2 of 3 signatures'
  if (demo.accountId === 'meridian') return demo.isPrivate('meridian') ? accountName + ' · Private' : 'Independent'
  if (!demo.privatePolicy) return 'Any one signer'
  return '2 signatures for ' + usd(demo.threshold).replace(/\.00$/, '') + '+'
}

export default function AccountPolicyLink({ demo }: { demo: Demo }) {
  const summary = policySummary(demo)
  return (
    <div className="home-policy">
      <dt>Account policy</dt>
      <dd>
        <Link to="/terminal/security#account-policy" aria-label={'Account policy · ' + summary}>
          {summary}<ChevronRight size={16} />
        </Link>
      </dd>
    </div>
  )
}
