import type { Messages } from './en.js'

export const ko: Messages = {
  title: '세계 탐험',
  language: '언어',
  auto: '브라우저 언어 사용',
  island: '오로라섬',
  continent: 'VARA 대륙',
  map: '오로라섬 3D 미리보기. 드래그하여 회전하고 가장자리의 여러 구역을 선택할 수 있습니다.',
  preview: '샌드박스 미리보기',
  sessions: (n) => '연결 ' + n.toLocaleString('ko') + '개',
  reconnecting: '다시 연결 중…',
  loadFailed: '지도를 불러올 수 없습니다. API 연결과 WebGL 지원 여부를 확인하세요.',
  reload: '다시 불러오기',
  loading: '섬 생성 중…',
  controls: '지도 조작',
  grid: '격자 표시',
  reset: '시점 초기화',
  zoomIn: '확대',
  zoomOut: '축소',
  clear: '초기화',
  close: '닫기',
  explore: '새 구역 탐험',
  selected: (n) => n.toLocaleString('ko') + '개 구역 선택됨',
  hint: '+ 표시가 있는 구역을 여러 개 선택하세요',
  gridOff: '격자를 켜고 구역을 선택하세요',
  estimate: '예상 비용',
  select: '구역 선택',
  network: 'Vara 네트워크',
  offline: '오프라인',
  connecting: '연결 중…',
  readOnly: '읽기 전용',
  height: '최종 확정 블록 높이',
  currency: '기본 통화',
  checked: '조회 시간',
  hash: '최종 확정 블록 해시',
  unavailable: 'RPC에 연결할 수 없습니다. 로컬 샌드박스는 계속 사용할 수 있습니다.',
  refresh: '상태 새로고침',
  guide: '탐험 안내',
  guideTitle: '오로라섬 탐험',
  instructions:
    '좌우로 드래그하여 회전하고 휠로 확대하거나 축소하세요. + 표시가 있는 인접 구역을 누르면 선택되고, 다시 누르면 해제됩니다. 아래 좌표 목록에서도 선택할 수 있습니다.',
  rules: (country, token, native) =>
    '예시 국가 ' +
    country +
    '에서는 건설과 상품 구매에 ' +
    token +
    ', 탐험에 ' +
    native +
    '를 사용합니다. 섬, 요금과 구역은 모두 데모용이며 자산 계약에는 연결되어 있지 않습니다.',
  connect: '지갑 연결',
  current: '현재 계정',
  privacy: '연결 시 공개 주소만 읽습니다. 사용할 계정을 선택하세요.',
  signIn: '서명하여 로그인',
  signing: '지갑에서 확인해 주세요…',
  proof: '서명은 계정 소유 확인에만 사용됩니다. 송금, 수수료 결제, 여권 구매는 발생하지 않습니다.',
  signedIn: '로그인됨',
  passportHint: '샌드박스를 둘러볼 수 있습니다. 실제 토지 탐사에는 해당 국가의 여권이 필요합니다.',
  logout: '로그아웃',
  signError: '로그인하지 못했습니다. 메시지 서명을 지원하는 지갑인지 확인하고 다시 시도하세요.',
  logoutError: '로그아웃하지 못했습니다. 연결을 확인한 뒤 다시 시도하세요.',
  changeAccount: '계정 변경',
  disconnect: '이 브라우저에서 연결 해제',
  retryWallet: 'Vara 연결이 복구되면 다시 시도하세요.',
  noWallet:
    '호환되는 지갑을 찾지 못했습니다. SubWallet, Talisman 또는 Polkadot.js를 활성화한 후 새로고침하세요.',
  noAccounts: '사용 가능한 계정이 없습니다. 지갑 네트워크와 권한을 확인하세요.',
  denied: '계정을 읽지 못했습니다. 지갑의 접근 권한을 확인하세요.',
  review: '선택 구역 미리보기',
  simulation: '시뮬레이션으로만 진행되며 자금이 동결되거나 거래가 전송되지 않습니다.',
  rates: '사유지 / 공유지',
  limit: '최대 동결액',
  refund: (amount) =>
    '예시 요금 기준으로 공유지는 구역당 ' +
    amount +
    '가 반환되며, 미당첨 시 전액 반환됩니다. 네트워크 수수료는 별도입니다.',
  back: '지도로 돌아가기',
}
