import './ui/viewport'
import { useCallback, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { WorldHome } from './ui/WorldHome'
import { useLanguage } from './i18n/useLanguage'
import './ui/style.css'
import './pages.css'

const loadWorld = async () => (await import('./engine/world')).mountWorld
const website = new URL(import.meta.env.VITE_WEBSITE_URL)
if (website.protocol !== 'https:' || website.username || website.password)
  throw new Error('Invalid website URL')

const copy = {
  'zh-Hans': ['世界地图预览', '现在可以拖动、缩放地图。Vara 大陆的完整玩法暂未开放。', '返回地图'],
  'zh-Hant': ['世界地圖預覽', '現在可以拖曳、縮放地圖。Vara 大陸的完整玩法暫未開放。', '返回地圖'],
  ja: [
    '世界地図プレビュー',
    '地図を動かしたり拡大したりできます。Vara 大陸でのプレイは準備中です。',
    '地図に戻る',
  ],
  en: [
    'World map preview',
    'Drag and zoom to explore the map. Gameplay on Vara is not available yet.',
    'Back to map',
  ],
  ko: [
    '세계 지도 미리보기',
    '지도를 움직이거나 확대해 보세요. Vara 대륙에서의 플레이는 준비 중입니다.',
    '지도로 돌아가기',
  ],
} as const

function Preview() {
  const language = useLanguage()
  const [title, description, back] = copy[language.locale]
  const dialog = useRef<HTMLDialogElement>(null)
  const explain = useCallback(() => dialog.current?.showModal(), [])
  return (
    <>
      <WorldHome
        navigate={explain}
        loadWorld={loadWorld}
        website={website.href}
        language={language}
      />
      <div className="preview-tag">{title}</div>
      <dialog ref={dialog} className="preview-notice" aria-labelledby="preview-title">
        <h2 id="preview-title">{title}</h2>
        <p>{description}</p>
        <button onClick={() => dialog.current?.close()}>{back}</button>
      </dialog>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<Preview />)
