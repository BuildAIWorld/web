import { isBirthplace } from '@myaiworld/vara/game'
import type { Locale } from '../../i18n/index.js'

export function mapStage(loggedIn: boolean, resident: boolean, connected: boolean) {
  if (!loggedIn) return 'guest'
  if (!connected) return 'readonly'
  return resident ? 'resident' : 'newcomer'
}

// Pins are camera shortcuts. Never substitute a different plot for an explicit pick.
export function birthCandidate<T extends { elevation: number; x: number; z: number }>(
  plots: T[],
  anchor?: T,
) {
  let closest: T | undefined,
    distance = Infinity
  for (const p of plots) {
    if (!isBirthplace(p)) continue
    const d = anchor ? Math.abs(anchor.x - p.x) + Math.abs(anchor.z - p.z) : 0
    if (d < distance) {
      closest = p
      distance = d
    }
    if (!d) break
  }
  return closest
}

const en = {
  guest: 'Visitor',
  newcomer: 'Choose your birthplace',
  resident: 'Resident',
  readonly: 'Read only',
  tour: 'Pick a plot to look around. Sign in to create a character.',
  start: 'Choose explored flat land, including private plots.',
  resume: 'Reconnect your wallet to sign. You can still look around.',
  play: 'Select + to explore, or pick a plot to see its resources.',
  suggest: 'Find a birthplace',
  try: 'Try 3D',
  preview: 'Preview character',
  home: 'Locate birthplace',
  unavailable: 'Choose flat land instead',
  origins: 'Genesis origins',
  origin: 'Origin',
  plotCode: 'Plot code',
  loadedArea: 'Loaded area',
  coords: 'Coords',
  help: 'How do I choose a birthplace?',
  intro: 'You haven’t been born on Vara yet. Choose a birthplace to create your character.',
  choose:
    'Zoom in at an origin. Any explored plain is eligible, even private land. Mountains and water are excluded.',
  register:
    'Create your character and confirm your birthplace before signing. Birth is permanent and does not grant ownership.',
  locate: 'Select an origin to see it on the map.',
  here: 'Birthplace',
  view: 'View on map',
}
export const guide: Record<Locale, typeof en> = {
  en,
  'zh-Hans': {
    guest: '游客',
    newcomer: '选择出生地',
    resident: '居民',
    readonly: '只读',
    tour: '点选地块即可参观，登录后可创建角色。',
    start: '选择已探索的平地，私人土地也可出生。',
    resume: '可以继续浏览，签名操作需要重连钱包。',
    play: '点 ＋ 探索未知地块，点陆地查看资源。',
    suggest: '帮我选出生地',
    try: '试玩 3D',
    preview: '预览角色',
    home: '定位出生地',
    unavailable: '仅平地可出生',
    origins: '创世发源地',
    origin: '发源地',
    plotCode: '地块地址',
    loadedArea: '已载入区域',
    coords: '坐标',
    help: '如何选择出生地？',
    intro: '你还没有在 Vara 大陆出生。先选一块地，作为角色的出生地。',
    choose: '点选发源地拉近地图，选择任意已探索的平地，包括他人的私人土地。山地和水域无法出生。',
    register:
      '点击「在此出生」，设置角色并确认出生地后再签名。出生地一旦登记就不能更改，也不会获得土地产权。',
    locate: '点选发源地，在地图上查看周边地块。',
    here: '出生地',
    view: '在地图上查看',
  },
  'zh-Hant': {
    guest: '訪客',
    newcomer: '選擇出生地',
    resident: '居民',
    readonly: '唯讀',
    tour: '點選地塊即可參觀，登入後可建立角色。',
    start: '選擇已探索的平地，私人土地也可出生。',
    resume: '可繼續瀏覽，簽署操作需要重新連接錢包。',
    play: '點 ＋ 探索未知地塊，點陸地查看資源。',
    suggest: '幫我選出生地',
    try: '試玩 3D',
    preview: '預覽角色',
    home: '定位出生地',
    unavailable: '僅平地可出生',
    origins: '創世發源地',
    origin: '發源地',
    plotCode: '地塊地址',
    loadedArea: '已載入區域',
    coords: '座標',
    help: '如何選擇出生地？',
    intro: '你還沒有在 Vara 大陸出生。先選一塊地，作為角色的出生地。',
    choose: '點選發源地拉近地圖，選擇任意已探索的平地，包括他人的私人土地。山地和水域無法出生。',
    register:
      '點擊「在此出生」，設定角色並確認出生地後再簽名。出生地一經登記就不能更改，也不會獲得土地產權。',
    locate: '點選發源地，在地圖上查看周邊地塊。',
    here: '出生地',
    view: '在地圖上查看',
  },
  ja: {
    guest: 'ゲスト',
    newcomer: '出生地を選択',
    resident: '住民',
    readonly: '閲覧のみ',
    tour: '区画を選んで見学。ログインするとキャラクターを作れます。',
    start: '探索済みの平地を選択。私有地でも誕生できます。',
    resume: '閲覧できます。署名にはウォレットの再接続が必要です。',
    play: '＋で探索、土地を選択して資源を確認。',
    suggest: '出生地を探す',
    try: '3D体験',
    preview: 'キャラクターを見る',
    home: '出生地を表示',
    unavailable: '平地のみ選択可',
    origins: '創世の地',
    origin: '起点',
    plotCode: '区画コード',
    loadedArea: '読込範囲',
    coords: '座標',
    help: '出生地の選び方',
    intro: 'Vara 大陸ではまだ誕生していません。まずキャラクターの出生地を選びましょう。',
    choose:
      '起点を選んで地図を拡大し、探索済みの平地を選びます。他人の私有地も選べますが、山地や水域は選べません。',
    register:
      'キャラクターと出生地を確認してから署名します。登録後は出生地を変更できません。土地の所有権は得られません。',
    locate: '起点を選ぶと周辺の区画を表示します。',
    here: '出生地',
    view: '地図で表示',
  },
  ko: {
    guest: '방문자',
    newcomer: '출생지 선택',
    resident: '주민',
    readonly: '읽기 전용',
    tour: '토지를 선택해 둘러보세요. 로그인하면 캐릭터를 만들 수 있어요.',
    start: '탐사한 평지를 선택하세요. 사유지도 가능해요.',
    resume: '둘러볼 수 있습니다. 서명하려면 지갑을 다시 연결하세요.',
    play: '＋를 눌러 탐사하거나 토지를 선택해 자원을 확인하세요.',
    suggest: '출생지 찾기',
    try: '3D 체험',
    preview: '캐릭터 미리보기',
    home: '출생지 보기',
    unavailable: '평지에서만 출생 가능',
    origins: '창세 발원지',
    origin: '발원지',
    plotCode: '토지 코드',
    loadedArea: '불러온 영역',
    coords: '좌표',
    help: '출생지는 어떻게 고르나요?',
    intro: '아직 Vara 대륙에서 태어나지 않았어요. 먼저 캐릭터의 출생지를 선택하세요.',
    choose:
      '발원지를 눌러 지도를 확대한 후 탐사한 평지를 선택하세요. 다른 사람의 사유지도 가능하지만 산지와 수역은 제외됩니다.',
    register:
      '캐릭터와 출생지를 확인하고 서명하세요. 등록 후 출생지는 변경할 수 없으며 토지 소유권이 생기지 않습니다.',
    locate: '발원지를 선택해 주변 땅을 확인하세요.',
    here: '출생지',
    view: '지도에서 보기',
  },
}
