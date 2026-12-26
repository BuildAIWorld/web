import { Disclosure } from '../../ui/display'
import { Button, Input, CloseButton } from '../../ui/controls'
import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { MessagesSquare, VolumeX, Volume2 } from 'lucide-react'
import type { GenesisClient, PublicLine } from '@myaiworld/vara/game'
import type { Game } from '../../app/useGame'
import { messages, type Locale } from '../../i18n'
import { useQuoteScope, type Live } from './useGenesis'
import type { Walker } from './neighbors'
import { genesisCopy } from './copy'
import { useBlockRead } from './blockReads'

const copy = {
  en: [
    'Residents',
    'Plot conversation',
    'Public on-chain history. Avoid personal information.',
    'Check fee',
    'Sign & send',
    'Earlier',
    'Move here to speak',
    'Waiting for confirmation',
    'Confirmed',
    'Cancelled or rejected',
    'Unknown result. Check history.',
    'Wait {blocks} blocks between messages.',
    'Insufficient balance',
    'Mute / unmute',
    'Fee limit',
    'Edit',
    'Unavailable',
  ],
  'zh-Hans': [
    '居民',
    '地块对话',
    '内容上链后可能永久公开，请勿发送隐私信息。',
    '查看费用',
    '签名发送',
    '更早留言',
    '通勤到这里后可发言',
    '等待链上确认',
    '已确认',
    '已取消或被拒绝',
    '结果未知，请核对记录',
    '两次发言需间隔 {blocks} 个区块',
    '余额不足',
    '屏蔽或取消屏蔽',
    '预估费用上限',
    '修改',
    '暂时无法读取',
  ],
  'zh-Hant': [
    '居民',
    '地塊對話',
    '內容上鏈後可能永久公開，請勿傳送隱私資訊。',
    '查看費用',
    '簽名傳送',
    '更早留言',
    '通勤到這裡後可發言',
    '等待鏈上確認',
    '已確認',
    '已取消或被拒絕',
    '結果未知，請核對紀錄',
    '兩次發言需間隔 {blocks} 個區塊',
    '餘額不足',
    '封鎖或解除',
    '預估費用上限',
    '修改',
    '暫時無法讀取',
  ],
  ja: [
    '住民',
    '区画の会話',
    '記録は永久に公開される可能性があります。個人情報は送らないでください。',
    '手数料を確認',
    '署名して送信',
    '以前の投稿',
    'ここに移動して発言',
    '承認待ち',
    '確認済み',
    '取消または拒否',
    '結果不明。履歴を確認',
    '投稿間隔は{blocks}ブロックです',
    '残高不足',
    'ミュート切替',
    '手数料上限',
    '編集',
    '読み込み不可',
  ],
  ko: [
    '주민',
    '토지 대화',
    '기록은 영구 공개될 수 있습니다. 개인정보를 보내지 마세요.',
    '수수료 확인',
    '서명 및 전송',
    '이전 글',
    '이곳으로 이동 후 작성',
    '승인 대기 중',
    '확인됨',
    '취소 또는 거절',
    '결과 미상. 기록 확인',
    '{blocks}블록 후 다시 작성하세요',
    '잔액 부족',
    '숨김 전환',
    '예상 수수료 한도',
    '편집',
    '읽기 실패',
  ],
} as const
type Offer = Awaited<ReturnType<GenesisClient['quoteSpeech']>>
export function received(
  q: Pick<Offer, 'last' | 'serial' | 'plot' | 'epoch' | 'revision' | 'text' | 'until'>,
  rows: PublicLine[],
) {
  return rows.some(
    (r) =>
      r.seq > q.last &&
      r.serial === q.serial &&
      r.plot === q.plot &&
      r.epoch === q.epoch &&
      r.revision === q.revision &&
      r.text === q.text &&
      r.block < q.until,
  )
}
export function useNeighborhood(
  { client, s }: Live,
  people: Walker[],
  id: number,
  locale: Locale,
  wallet: Game['wallet'],
  offline: boolean,
) {
  const t = copy[locale]
  const [open, toggle] = useState(false)
  const [rows, show] = useState<PublicLine[]>([])
  const [failed, fail] = useState(false)
  const [older, history] = useState(false)
  const [busy, wait] = useState(false)
  const [draft, edit] = useState('')
  const [quote, review] = useState<Offer>()
  const [pending, track] = useState<Offer>()
  const [state, notify] = useState<number>()
  const current = useRef(id)
  const quoteScope = useQuoteScope(client, s, offline)
  useLayoutEffect(() => {
    current.current = id
    history(false)
    toggle(false)
    show([])
    edit('')
    track(undefined)
    review(undefined)
    notify(undefined)
    fail(false)
  }, [id])
  const storage = 'myaiworld.muted.' + s.program
  const [muted, hide] = useState<number[]>(() => {
    try {
      const a = JSON.parse(localStorage.getItem(storage) ?? '[]')
      if (Array.isArray(a)) return a.filter(Number.isSafeInteger)
    } catch {}
    return []
  })
  function mute(n: number) {
    const a = muted.includes(n) ? muted.filter((x) => x !== n) : [...muted, n]
    hide(a)
    try {
      localStorage.setItem(storage, JSON.stringify(a))
    } catch {}
  }
  const atHome = s.position?.id === id && !!s.person
  const rules = s.protocol?.rules
  const windowsMissing = !s.capabilities?.say || !rules?.speechCooldown || !rules.speechProofTtl
  const ready =
    atHome && !offline && !!wallet.connection && !s.transfers.outgoing && !windowsMissing
  useEffect(() => {
    review(undefined)
  }, [
    client,
    ready,
    s.person?.controllerVersion,
    s.position?.revision,
    rules?.version,
    rules?.speechCooldown,
    rules?.speechProofTtl,
  ])
  function merge(page: PublicLine[]) {
    show((old) =>
      [...new Map([...old, ...page].map((r) => [r.seq, r])).values()]
        .sort((a, b) => b.seq - a.seq)
        .slice(0, 256),
    )
  }
  useBlockRead(
    { client, s },
    id,
    !client.social || offline
      ? undefined
      : {
          async load(signal) {
            const page = await client.messages(s.at, id)
            // During a burst the pending line may already be on a preceding page.
            if (pending) {
              while (
                !signal.aborted &&
                page.length < 256 &&
                page.length > 0 &&
                page.length % 8 === 0 &&
                !received(pending, page)
              ) {
                const end = page.at(-1)!
                if (end.seq <= pending.last + 1) break
                const more = await client.messages(s.at, id, end.seq)
                if (!more.length) break
                page.push(...more)
              }
            }
            return page
          },
          apply(page) {
            fail(false)
            merge(page)
          },
          fail: () => fail(true),
        },
    pending,
  )
  useEffect(() => {
    if (!pending) return
    if (received(pending, rows)) {
      track(undefined)
      edit('')
      notify(8)
    } else if (s.block > pending.until || offline) {
      track(undefined)
      notify(10)
    }
  }, [pending, rows, s.block, offline])
  async function send() {
    if (!ready || !wallet.connection || pending || busy) return
    wait(true)
    notify(undefined)
    let sent = false
    try {
      if (!quote) {
        const check = quoteScope()
        const offer = await client.quoteSpeech(s, id, draft)
        check()
        if (current.current === id) review(offer)
        return
      }
      review(undefined)
      notify(7)
      await quote.submit(wallet.connection, () => {
        sent = true
        notify(7)
      })
      if (current.current === id) track(quote)
    } catch (e) {
      if (current.current !== id) return
      if (sent || String(e).includes('TIMEOUT')) notify(10)
      else if (String(e).includes('COOLDOWN')) notify(11)
      else if (String(e).includes('QUOTE_CHANGED')) notify(17)
      else notify(9)
    } finally {
      wait(false)
    }
  }
  const bytes = new TextEncoder().encode(draft).length
  const plot = s.plots.find((p) => p.id === id)
  const here = people.filter((p) => p.id === id)
  const recent = new Map<number, string>()
  for (const row of rows)
    if (row.block + 6 >= s.block && !muted.includes(row.serial) && !recent.has(row.serial))
      recent.set(row.serial, row.text)
  const latest = (n: number) => recent.get(n)
  const figures = people
    .filter((p) => !atHome || p.serial !== s.person?.serial)
    .map((p) => ({ ...p, speech: p.id === id ? latest(p.serial) : undefined }))
  const first = rows.at(-1)?.seq
  const button = (
    <Button aria-expanded={open} onClick={() => toggle(!open)}>
      <MessagesSquare />
      {t[0]} · {here.length}
    </Button>
  )
  const panel = open && (
    <aside
      className="neighbors"
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') toggle(false)
      }}
    >
      <header>
        <strong>
          {client.social ? t[1] : t[0]} · {plot?.x}, {plot?.z}
        </strong>
        <CloseButton aria-label={messages[locale].close} onClick={() => toggle(false)} />
      </header>
      <Disclosure>
        <summary>
          {t[0]} · {here.length}
        </summary>
        {here.map((p) => (
          <p key={p.serial}>
            #{p.serial}　<bdi>{p.name}</bdi>
          </p>
        ))}
      </Disclosure>
      {client.social && (
        <>
          <small>{t[2]}</small>
          {ready ? (
            <>
              <Input
                aria-label={t[1]}
                readOnly={busy || !!quote || !!pending}
                value={draft}
                onChange={(e) => {
                  edit(e.target.value)
                  notify(undefined)
                }}
              />
              {quote ? (
                <>
                  <small>
                    #{quote.serial} · {t[14]} · {quote.maximum} TVARA · &lt; #{quote.until}
                  </small>
                  <div>
                    <Button onClick={() => review(undefined)}>{t[15]}</Button>{' '}
                    <Button disabled={!quote.canPay || s.block >= quote.until} onClick={send}>
                      {quote.canPay ? t[4] : t[12]}
                    </Button>
                  </div>
                </>
              ) : (
                <div>
                  <Button
                    disabled={!!pending || busy || bytes > 180 || !draft.trim()}
                    onClick={send}
                  >
                    {t[3]}
                  </Button>
                  　{bytes}/180 B
                </div>
              )}
            </>
          ) : (
            <span>{atHome && windowsMissing ? genesisCopy[locale].quoteChanged : t[6]}</span>
          )}
          <output>
            {state === 17
              ? genesisCopy[locale].quoteChanged
              : state === 11
                ? t[11].replace('{blocks}', String(rules?.speechCooldown ?? '—'))
                : state !== undefined && t[state]}{' '}
            {failed && t[16]}
          </output>
          {rows.map((r) => (
            <article key={r.seq}>
              <small>
                #{r.serial} · <bdi>{people.find((p) => p.serial === r.serial)?.name}</bdi>　▧{' '}
                {r.block} ·{' '}
                <time
                  dateTime={new Date(r.timestamp).toISOString()}
                  title={new Date(r.timestamp).toLocaleString(locale)}
                >
                  {new Date(r.timestamp).toLocaleTimeString(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </small>
              <Button aria-label={t[13]} onClick={() => mute(r.serial)}>
                {muted.includes(r.serial) ? <Volume2 /> : <VolumeX />}
              </Button>
              {!muted.includes(r.serial) && <p dir="auto">{r.text}</p>}
            </article>
          ))}
          {!!first && rows.length >= 8 && !older && rows.length < 256 && (
            <Button
              onClick={async () => {
                try {
                  const page = await client.messages(s.at, id, first)
                  if (current.current !== id) return
                  merge(page)
                  history(page.length < 8)
                } catch {
                  if (current.current === id) fail(true)
                }
              }}
            >
              {t[5]}
            </Button>
          )}
        </>
      )}
    </aside>
  )
  return {
    figures,
    button,
    panel,
    open: open || busy,
    bubble: atHome && s.person && latest(s.person.serial),
  }
}
