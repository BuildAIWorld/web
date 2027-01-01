import { ChevronDown, Layers } from 'lucide-react'
import type { Locale } from '../../i18n'
import { supportsStyles } from './atlasPainter'
import { Select } from '../../ui/controls'
import { styles, rememberStyle, type AtlasStyle } from './atlasStyle'

const labels = {
  en: ['Map style', 'Natural shading', 'Diorama', 'Illustrated', 'Contours'],
  'zh-Hans': ['地图样式', '自然晕渲', '微缩沙盘', '手绘探险', '等高线地图'],
  'zh-Hant': ['地圖樣式', '自然暈渲', '微縮沙盤', '手繪探險', '等高線地圖'],
  ja: ['地図スタイル', '自然な陰影', 'ジオラマ', '手描き地図', '等高線地図'],
  ko: ['지도 스타일', '자연 음영', '미니어처', '손그림 지도', '등고선 지도'],
} as const

export function AtlasStyleSelect({
  locale,
  value,
  change,
}: {
  locale: Locale
  value: AtlasStyle
  change: (mode: AtlasStyle) => void
}) {
  if (!supportsStyles) return null
  const [label, ...names] = labels[locale]
  return (
    <label className="atlas-picker">
      <Layers size={17} aria-hidden="true" />
      {styles.map((mode, i) => (
        <span key={mode} aria-hidden="true" className={mode === value ? 'current' : undefined}>
          {names[i]}
        </span>
      ))}
      <ChevronDown size={15} aria-hidden="true" />
      <Select
        overlay
        className="atlas-style"
        aria-label={label}
        value={value}
        onChange={(event) => {
          const mode = styles[event.currentTarget.selectedIndex]
          if (!mode) return
          rememberStyle(mode)
          change(mode)
        }}
      >
        {styles.map((mode, i) => (
          <option key={mode} value={mode}>
            {names[i]}
          </option>
        ))}
      </Select>
    </label>
  )
}
