import type { Messages } from './en.js'

export const ja: Messages = {
  title: '世界を探索',
  language: '言語',
  auto: 'ブラウザの言語を使う',
  island: 'オーロラ島',
  continent: 'VARA 大陸',
  map: 'オーロラ島の3Dプレビュー。ドラッグで回転し、外周の区画を複数選択できます。',
  preview: 'サンドボックス',
  sessions: (n) => '接続数 ' + n.toLocaleString('ja'),
  reconnecting: '再接続中…',
  loadFailed: '地図を読み込めません。API への接続と WebGL の対応状況をご確認ください。',
  reload: '再読み込み',
  loading: '島を生成中…',
  controls: '地図の操作',
  grid: 'グリッドを表示',
  reset: '視点をリセット',
  zoomIn: '拡大',
  zoomOut: '縮小',
  clear: '解除',
  close: '閉じる',
  explore: '新しい土地を探索',
  selected: (n) => n.toLocaleString('ja') + ' 区画を選択中',
  hint: '＋の区画を複数選択できます',
  gridOff: 'グリッドを表示して区画を選択',
  estimate: '見積もり',
  select: '区画を選択',
  network: 'Vara ネットワーク',
  offline: 'オフライン',
  connecting: '接続中…',
  readOnly: '読み取り専用',
  height: '確定ブロック高',
  currency: 'ネイティブ通貨',
  checked: '最終確認時刻',
  hash: '確定ブロックのハッシュ',
  unavailable: 'RPC に接続できません。ローカルのサンドボックスは引き続き利用できます。',
  refresh: '状態を更新',
  guide: '探索ガイド',
  guideTitle: 'オーロラ島を探索',
  instructions:
    '左右にドラッグして視点を回転し、ホイールで拡大・縮小します。＋の区画をタップして選択し、もう一度タップすると解除できます。座標の一覧からも選べます。',
  rules: (country, token, native) =>
    'デモの国 ' +
    country +
    ' では建築と商品購入に ' +
    token +
    '、探索に ' +
    native +
    ' を使います。島・料金・区画はデモ用で、土地の登記は行われません。',
  connect: 'ウォレット接続',
  current: '現在のアカウント',
  privacy: '接続時に読み取るのは公開アドレスのみです。アカウントを選択してください。',
  signIn: '署名してログイン',
  signing: 'ウォレットで確認してください…',
  proof:
    '署名はアカウントの所有確認にのみ使用します。送金や手数料の支払い、パスポートの購入は発生しません。',
  checkingSession: 'ログイン確認中…',
  walletReady: 'ウォレット接続済み',
  walletMissing: 'ウォレット未接続',
  resumeWallet: 'ウォレットを再接続',
  chooseWalletAccount: 'アカウントを選択',
  unsigned: '未ログイン',
  expiredSession: '期限切れです。再度署名してください。',
  signedUntil: 'ログイン期限',
  resumeInfo: '閲覧できます。取引時にこのアドレスのウォレットを再接続してください。',
  sessionError: 'ログインの確認に失敗しました。再読み込みしてください。',
  loginDuration: 'ログインは24時間有効です。取引には別途署名が必要です。',
  viewOnly: '閲覧のみ',
  signedIn: 'ログイン中',
  passportHint:
    'サンドボックスを閲覧できます。土地を実際に探索するには、その国のパスポートが必要です。',
  logout: 'ログアウト',
  signError: 'ログインできませんでした。メッセージ署名に対応したウォレットで再試行してください。',
  logoutError: 'ログアウトできませんでした。接続を確認して再試行してください。',
  changeAccount: 'アカウントを変更',
  disconnect: 'このブラウザで接続を解除',
  retryWallet: 'Vara への接続が復旧してから再度お試しください。',
  noWallet:
    '対応するウォレットが見つかりません。SubWallet、Talisman、または Polkadot.js を有効にして再読み込みしてください。',
  noAccounts: '利用できるアカウントがありません。ウォレットのネットワークと権限をご確認ください。',
  denied: 'アカウントを読み取れませんでした。ウォレットのアクセス許可をご確認ください。',
  review: '選択区画のプレビュー',
  simulation: 'シミュレーションのため、資金の拘束や取引の送信は行われません。',
  rates: '私有地 / 公有地',
  limit: '仮押さえ上限',
  refund: (amount) =>
    'この例では、公有地は1区画につき ' +
    amount +
    ' が返還され、抽選に外れた場合は全額返還されます。ネットワーク手数料は別途かかります。',
  back: '地図に戻る',
}
