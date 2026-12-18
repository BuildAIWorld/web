import type { Messages } from './en.js'

export const zhHant: Messages = {
  title: '探索世界',
  language: '語言',
  auto: '跟隨瀏覽器',
  island: '極光島',
  continent: 'VARA 大陸',
  map: '極光島 3D 預覽，拖曳以旋轉，點選邊緣格子可多選',
  preview: '沙盒預覽',
  sessions: (n) => n.toLocaleString('zh-Hant') + ' 個連線',
  reconnecting: '正在重新連線',
  loadFailed: '地圖載入失敗，請檢查 API 連線與 WebGL 支援狀態。',
  reload: '重新載入',
  loading: '正在建立島嶼',
  controls: '地圖控制',
  grid: '顯示格線',
  reset: '重設視角',
  zoomIn: '放大',
  zoomOut: '縮小',
  clear: '清除',
  close: '關閉',
  explore: '探索新地塊',
  selected: (n) => '已選擇 ' + n.toLocaleString('zh-Hant') + ' 個地塊',
  hint: '點選帶有 + 的格子，可多選',
  gridOff: '開啟格線後即可選地',
  estimate: '查看預估',
  select: '選擇地塊',
  network: 'Vara 網路',
  offline: '離線',
  connecting: '連線中…',
  readOnly: '唯讀連線',
  height: '最終確認高度',
  currency: '原生貨幣',
  checked: '查詢時間',
  hash: '最終確認區塊雜湊值',
  unavailable: 'RPC 暫時無法使用，仍可使用本機沙盒。',
  refresh: '更新狀態',
  guide: '探索說明',
  guideTitle: '探索極光島',
  instructions:
    '左右拖曳旋轉視角，捲動滾輪縮放。點選帶有 + 的相鄰格子，再次點選即可取消。也可以在下方選擇座標。',
  rules: (country, token, native) =>
    '示範國家 ' +
    country +
    ' 使用 ' +
    token +
    ' 支付建造費與商品費用，探索則使用 ' +
    native +
    '。島嶼、費率和地塊皆為示範資料，尚未連接資產合約。',
  connect: '連接錢包',
  current: '目前帳戶',
  privacy: '僅在此瀏覽器讀取公開地址，不會要求簽署。連接錢包不代表已登入或持有護照。',
  disconnect: '中斷本機連線',
  retryWallet: '請待 Vara 恢復連線後再試。',
  noWallet: '找不到相容的錢包。請啟用 SubWallet、Talisman 或 Polkadot.js 後重新整理頁面。',
  noAccounts: '沒有可用的帳戶，請檢查錢包的網路與授權設定。',
  denied: '無法讀取帳戶，請在錢包中確認授權。',
  review: '選地預覽',
  simulation: '僅供模擬，不會凍結資金或送出交易。',
  rates: '可持有土地 / 公共土地',
  limit: '預凍結上限',
  refund: (amount) =>
    '依示範規則，每個公共地塊退回 ' + amount + '，未取得探索權則全額退回。網路費另計。',
  back: '返回地圖',
}
