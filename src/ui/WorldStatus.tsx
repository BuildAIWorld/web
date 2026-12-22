import { CloudOff, LoaderCircle, RefreshCw, WifiOff } from 'lucide-react'
import { Button } from './controls'

type Props = {
  title: string
  hint?: string
  problem?: 'network' | 'data'
  retry?: { label: string; run: () => void }
}

// Keep the loading shell available before the continent and its SDK have loaded.
export function WorldStatus({ title, hint, problem, retry }: Props) {
  const Status = problem === 'network' ? WifiOff : problem ? CloudOff : LoaderCircle
  return (
    <div className="world-start">
      <div className="world-status ui-ocean">
        <div className="world-signal" aria-hidden="true">
          <img src={import.meta.env.BASE_URL + 'networks/vara.svg'} width="72" height="72" alt="" />
          <span>
            <Status className={problem ? undefined : 'ui-busy'} />
          </span>
        </div>
        <div role="status" aria-atomic="true">
          <h1>{title}</h1>
          {hint && <p>{hint}</p>}
        </div>
        {retry && (
          <Button variant="primary" onClick={retry.run}>
            <RefreshCw aria-hidden="true" />
            {retry.label}
          </Button>
        )}
      </div>
    </div>
  )
}
