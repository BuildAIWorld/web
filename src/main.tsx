import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import {
  Wallet,
  UsersRound,
  Layers,
  RotateCcw,
  Plus,
  Minus,
  Info,
  X,
  ChevronRight,
  Check,
  Globe2,
  MapPin,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react'
import {
  key,
  previewFees,
  type NetworkStatus,
  type Presence,
  type World,
} from '@myaiworld/protocol'
import { accounts, walletNames, type Account } from './wallet'
import type { island } from './island'
import './style.css'

async function read<T>(path: string): Promise<T> {
  const res = await fetch('/api/' + path, { signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw Error(String(res.status))
  return res.json()
}

function usePresence() {
  const [sessions, set] = useState(0)
  useEffect(() => {
    let stop = false,
      ws: WebSocket,
      timer: number
    function open() {
      ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws',
      )
      ws.onmessage = (e) => {
        const event: Presence = JSON.parse(e.data)
        if (event.type === 'presence') set(event.sessions)
      }
      ws.onclose = () => {
        if (!stop) {
          set(0)
          timer = window.setTimeout(open, 3000)
        }
      }
    }
    open()
    return () => {
      stop = true
      clearTimeout(timer)
      ws.close()
    }
  }, [])
  return sessions
}

function App() {
  const sessions = usePresence()
  const [world, setWorld] = useState<World>()
  const [error, setError] = useState('')
  const [chain, setChain] = useState<NetworkStatus | null>()
  const [selection, select] = useState<string[]>([])
  const [grid, setGrid] = useState(true)
  const [panel, show] = useState<'wallet' | 'review' | 'network' | 'guide' | null>(null)
  const [account, connect] = useState<Account>()
  const [list, setList] = useState<Account[]>([])
  const [walletError, warn] = useState('')
  const [busy, setBusy] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ref = useRef<ReturnType<typeof island> | null>(null)
  const [ready, setReady] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  function toggle(id: string) {
    select((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
  }
  function refresh() {
    read<NetworkStatus>('networks/vara')
      .then(setChain)
      .catch(() => setChain(null))
  }
  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 20000)
    let stop = false
    Promise.all([read<World>('world'), import('./island')])
      .then(([data, module]) => {
        if (stop || !canvas.current) return
        setWorld(data)
        ref.current = module.island(canvas.current, data, toggle)
        setReady(true)
      })
      .catch((e) => {
        console.error(e)
        setError('地图加载失败，请检查 API 服务和 WebGL 支持。')
      })
    return () => {
      stop = true
      clearInterval(timer)
      ref.current?.dispose()
    }
  }, [])
  useEffect(() => {
    ref.current?.update(selection, grid)
  }, [selection, grid, ready])
  useEffect(() => {
    if (panel) dialog.current?.showModal()
    else dialog.current?.close()
  }, [panel])
  async function chooseWallet(name: string) {
    if (!chain) return
    warn('')
    setBusy(true)
    try {
      const result = await accounts(name, chain.genesisHash)
      setList(result)
      if (!result.length) warn('没有可用账户，请检查插件的网络与授权。')
    } catch {
      warn('未能读取账户，请在钱包中确认授权。')
    } finally {
      setBusy(false)
    }
  }
  const count = selection.length
  const fees = world && previewFees(world.fees, selection)
  const limit = world && fees && fees.maximum + ' ' + world.fees.symbol
  return (
    <main>
      <canvas aria-label="极光岛三维预览，拖动旋转，点击边缘网格多选" ref={canvas} />
      <header>
        <div className="brand">
          <img src="/logo.svg" width="36" />
          MyAIWorld
        </div>
        <button className="network" onClick={() => show('network')}>
          <i className={chain ? 'live' : ''} />
          Vara{' '}
          <span>
            {chain
              ? '#' + chain.finalizedHeight.toLocaleString('en-US')
              : chain === null
                ? '离线'
                : '连接中'}
          </span>
        </button>
        <button
          className="dark"
          onClick={() => {
            warn('')
            setList([])
            show('wallet')
          }}
        >
          <Wallet />
          {account ? account.address.slice(0, 5) + '…' + account.address.slice(-4) : '连接钱包'}
        </button>
      </header>
      <aside>
        <div className="eyebrow">
          <Globe2 /> VARA 大陆 <span>/</span> {world?.country.name.toUpperCase() || '…'}
        </div>
        <h1>
          极光岛
          <button className="ghost" aria-label="探索说明" onClick={() => show('guide')}>
            <Info />
          </button>
        </h1>
        <div className="meta">
          <b>沙盘预览</b>
          <UsersRound />
          {sessions ? sessions + ' 个连接' : '正在重连'}
        </div>
      </aside>
      {!ready && (
        <div className="loading">
          {error ? (
            <>
              <p>{error}</p>
              <button onClick={() => location.reload()}>
                <RefreshCw />
                重新加载
              </button>
            </>
          ) : (
            <>
              <LoaderCircle className="spin" />
              正在生成岛屿
            </>
          )}
        </div>
      )}
      <nav aria-label="地图控制">
        <button
          aria-label="显示网格"
          aria-pressed={grid}
          title="显示网格"
          onClick={() => setGrid(!grid)}
        >
          <Layers />
        </button>
        <button aria-label="回到初始视角" title="回到初始视角" onClick={() => ref.current?.reset()}>
          <RotateCcw />
        </button>
        <div className="zoom">
          <button aria-label="放大" onClick={() => ref.current?.scale(1.15)}>
            <Plus />
          </button>
          <button aria-label="缩小" onClick={() => ref.current?.scale(1 / 1.15)}>
            <Minus />
          </button>
        </div>
      </nav>
      <section className="tray">
        <div className="marker">
          <MapPin />
        </div>
        <div className="summary">
          <strong>{count ? '已选择 ' + count + ' 个地块' : '探索新地块'}</strong>
          <small>
            {count ? '预冻结上限 ' + limit : grid ? '点选带 + 的网格，可多选' : '打开网格后可选地'}
          </small>
        </div>
        {count > 0 && (
          <button className="ghost" onClick={() => select([])}>
            清空
          </button>
        )}
        <button className="dark" disabled={!ready} onClick={() => show('review')}>
          {count ? '查看预估' : '选择地块'}
          <ChevronRight />
        </button>
      </section>
      <dialog
        ref={dialog}
        onCancel={() => show(null)}
        onClick={(e) => {
          if (e.target === dialog.current) show(null)
        }}
      >
        <article>
          <button aria-label="关闭" className="close ghost" onClick={() => show(null)}>
            <X />
          </button>
          {panel === 'network' && (
            <>
              <h2>Vara 网络</h2>
              {chain ? (
                <>
                  <p>只读连接 · {chain.name}</p>
                  <dl>
                    <dt>最终确认高度</dt>
                    <dd>{chain.finalizedHeight}</dd>
                    <dt>原生货币</dt>
                    <dd>{chain.symbol}</dd>
                    <dt>查询时间</dt>
                    <dd>{new Date(chain.checkedAt).toLocaleTimeString()}</dd>
                  </dl>
                  <small>最终确认区块哈希</small>
                  <code>{chain.finalizedHash}</code>
                </>
              ) : (
                <p>{chain === null ? 'RPC 暂不可用，仍可使用本地沙盘。' : '正在连接…'}</p>
              )}
              <button
                onClick={() => {
                  setChain(undefined)
                  refresh()
                }}
              >
                <RefreshCw />
                刷新状态
              </button>
            </>
          )}
          {panel === 'guide' && (
            <>
              <h2>探索极光岛</h2>
              <p>
                左右拖动旋转视角，滚轮缩放。点击带 +
                的相邻网格选地，再次点击取消。也可以在下方选择坐标。
              </p>
              <p>
                本地示例国家 {world?.country.name} 使用 {world?.country.token}{' '}
                结算建造与商品，探索用 {world?.fees.symbol}
                。岛屿、费率与地块均为演示数据，未接入资产合约。
              </p>
              <button className="dark" onClick={() => show('review')}>
                选择地块
              </button>
            </>
          )}
          {panel === 'wallet' && (
            <>
              <h2>{account ? '当前账户' : '连接钱包'}</h2>
              <p>仅在此浏览器读取公开地址，不请求签名，不代表已登录或持有护照。</p>
              {account ? (
                <>
                  <code>{account.address}</code>
                  <button
                    onClick={() => {
                      connect(undefined)
                      show(null)
                    }}
                  >
                    断开本地连接
                  </button>
                </>
              ) : list.length ? (
                list.map((a) => (
                  <button
                    className="option"
                    key={a.address}
                    onClick={() => {
                      connect(a)
                      show(null)
                    }}
                  >
                    {a.name} {a.address.slice(0, 8)}…{a.address.slice(-6)}
                  </button>
                ))
              ) : !chain ? (
                <p>请等待 Vara 连接恢复后重试。</p>
              ) : walletNames().length ? (
                walletNames().map((name) => (
                  <button
                    className="option"
                    key={name}
                    disabled={busy}
                    onClick={() => chooseWallet(name)}
                  >
                    {name}
                    <ChevronRight />
                  </button>
                ))
              ) : (
                <p>未检测到兼容插件。请启用 SubWallet、Talisman 或 Polkadot.js 后刷新。</p>
              )}
              {walletError && <p>{walletError}</p>}
            </>
          )}
          {panel === 'review' && (
            <>
              <h2>选地预览</h2>
              <p>已选 {count} 格 · 仅供模拟，不会冻结资金或提交交易。</p>
              <div className="cells">
                {world?.frontier.map((c) => (
                  <button
                    key={key(c)}
                    aria-pressed={selection.includes(key(c))}
                    onClick={() => toggle(key(c))}
                  >
                    {key(c)}
                  </button>
                ))}
              </div>
              <dl>
                <dt>可占有地 / 公共地</dt>
                <dd>
                  {world?.fees.privateCell} / {world?.fees.publicCell} {world?.fees.symbol}
                </dd>
                <dt>预冻结上限</dt>
                <dd>{limit}</dd>
              </dl>
              <small>
                按示例规则，公共格退回 {fees?.publicRefund} {world?.fees.symbol}
                ，未胜出全退。网络费另计。
              </small>
              <button
                className="dark done"
                onClick={() => {
                  setGrid(true)
                  show(null)
                }}
              >
                <Check />
                返回地图
              </button>
            </>
          )}
        </article>
      </dialog>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
