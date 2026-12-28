import { useEffect, useRef } from 'react'
import { LocateFixed } from 'lucide-react'
import { drawHourglass } from '@myaiworld/assets/models.js'
import { worldPoint, type GenesisSnapshot } from '@myaiworld/vara/game'
import type { Locale } from '../../i18n'
import { surveyPhase } from './travel'

const words = {
  en: ['Current', 'Closes', 'Second sample', 'Awaiting sync', 'Locate pending plots', 'plots'],
  'zh-Hans': ['当前', '封单', '二次取样', '待同步', '定位全部等待地块', '格'],
  'zh-Hant': ['目前', '封單', '二次取樣', '待同步', '定位全部等待地塊', '格'],
  ja: ['現在', '締切', '第2サンプル', '同期待ち', '登録済み区画を表示', '区画'],
  ko: ['현재', '마감', '2차 표본', '동기화 대기', '대기 중인 토지 보기', '칸'],
} as const

export function SurveyStatus({
  s,
  locale,
  offline,
  expired,
  count,
  selected,
  locate,
}: {
  s: GenesisSnapshot
  locale: Locale
  offline: boolean
  expired: boolean
  count: number
  selected?: number
  locate: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [current, close, end, sync, label, unit] = words[locale]
  const point = selected === undefined ? undefined : worldPoint(selected)
  const paused = expired || offline
  useEffect(() => {
    const g = canvas.current?.getContext('2d')
    if (!g) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0,
      last = 0
    function paint(time: number) {
      if (!g) return
      const still = paused || motion.matches
      if (!time || time - last >= 32) {
        drawHourglass(g, still ? 820 : time || performance.now())
        last = time
      }
      if (!still) frame = requestAnimationFrame(paint)
    }
    function start() {
      cancelAnimationFrame(frame)
      paint(0)
    }
    motion.addEventListener('change', start)
    start()
    return () => {
      motion.removeEventListener('change', start)
      cancelAnimationFrame(frame)
    }
  }, [paused])
  return (
    <div className="survey-status" data-paused={paused}>
      <div>
        <canvas ref={canvas} width={96} height={96} aria-hidden="true" />
        <strong role="status">{offline ? sync : surveyPhase(s, locale)}</strong>
        {count > 0 && (
          <button onClick={locate} aria-label={label + ' · ' + count + ' ' + unit}>
            <LocateFixed size={15} />
            {count} {unit}
          </button>
        )}
      </div>
      <div>
        {point && (
          <b>
            X {point.x}　Z {point.z}
          </b>
        )}
        <span>
          {current} #{s.block}
        </span>
        {!!s.deadline && (
          <span>
            {close} #{s.deadline}
          </span>
        )}
        {s.capabilities?.roundStatus && !!s.deadline && (
          <span>
            {end} #{s.deadline + 2}
          </span>
        )}
      </div>
    </div>
  )
}
