/* =====================================================================
   🗺️ 맵 설정 파일 (map_config.js)
   - 모든 좌표는 "맵 그림의 픽셀" 기준입니다. (왼쪽 위가 0,0 / 오른쪽으로 x 증가, 아래로 y 증가)
   - 좌표 찾는 법: 게임 중 F2 키 → 디버그 모드. 마우스 위치 좌표가 보이고, 클릭하면 좌표가 복사돼요.
     빨간 타원 = 못 지나가는 곳, 파란 타원 = 구역, 노란 점 = NPC 자리
   - 배경 그림: assets/map_bg.png 를 넣으면 자동으로 그 그림을 씁니다.
     (그림이 없으면 게임이 직접 쿼터뷰 마을을 그려요)
     그림을 넣을 때는 width/height를 그림 크기에 맞추고, 아래 좌표들을 그림에 맞게 고쳐 주세요.
   ===================================================================== */
window.MAP_CONFIG = {
  background: 'assets/map_bg.png',   // 배경 그림 경로 (없으면 자동 그림)
  width: 3840, height: 2340,         // 맵 전체 크기 (픽셀)

  // 기본 그림(폴백)용 쿼터뷰 타일: 마름모 섬 = count × count 칸
  tile: { count: 30, w: 128, h: 64, top: 260 },

  playerStart: { x: 1920, y: 1530 },  // 처음 시작 위치

  // ── 구역 (타원) ── x,y = 가운데 / rx,ry = 가로·세로 반지름 / ground = 바닥 무늬(폴백용)
  // id는 바꾸지 마세요 (plaza / product / payment / retention). 이름·위치·크기는 자유롭게!
  areas: [
    { id: 'plaza',     name: '웰컴 광장',          emoji: '⛲', x: 1920, y: 1220, rx: 440, ry: 220, ground: 'plaza' },
    { id: 'product',   name: '상품 안내 캠퍼스',    emoji: '🏫', x: 1920, y: 640,  rx: 520, ry: 250, ground: 'campus' },
    { id: 'payment',   name: '결제·클로징 카페',    emoji: '☕', x: 3060, y: 1220, rx: 500, ry: 250, ground: 'deck' },
    { id: 'retention', name: '거절·해지 방어 등대', emoji: '🗼', x: 780,  y: 1220, rx: 500, ry: 250, ground: 'beach' },
  ],

  // ── NPC 자리 ── (review = 오답 노트 부엉 선생님)
  npcs: {
    product:   { x: 1920, y: 730 },
    payment:   { x: 2930, y: 1300 },
    retention: { x: 860,  y: 1290 },
    review:    { x: 1660, y: 1300 },
  },

  // ── 구역 입구 문(포털) ── 잠긴 구역은 문이 닫혀 있고, 앞 선배를 통과하면 열려요
  gates: [
    { area: 'product',   x: 1920, y: 896 },
    { area: 'payment',   x: 2566, y: 1226 },
    { area: 'retention', x: 1274, y: 1226 },
  ],

  // ── 길 (폴백 그림용) ── [[시작x,시작y],[끝x,끝y], ...]
  paths: [
    [[1920, 1220], [1920, 720]],
    [[1920, 1220], [2930, 1300]],
    [[1920, 1220], [860, 1290]],
    [[1920, 1220], [1920, 2060]],
  ],

  // ── 건물·소품 (폴백 그림용, 배경 그림을 쓰면 자동으로 숨겨져요) ──
  // type: campus 캠퍼스 / cafe 카페 / lighthouse 등대 / fountain 분수 / library 오답 노트 책장
  //       parasol 파라솔 테이블 / bench 벤치 / lamp 가로등 / sign 안내판 / dock 선착장 / hut 등대지기 집 / rock 바위
  buildings: [
    { type: 'campus', x: 1920, y: 500 },
    { type: 'cafe', x: 3210, y: 1120 },
    { type: 'parasol', x: 2860, y: 1150 }, { type: 'parasol', x: 3120, y: 1370 }, { type: 'parasol', x: 3330, y: 1280 },
    { type: 'lighthouse', x: 660, y: 1120 },
    { type: 'hut', x: 470, y: 1290 },
    { type: 'rock', x: 900, y: 1080 }, { type: 'rock', x: 560, y: 1400 },
    { type: 'fountain', x: 1920, y: 1200 },
    { type: 'library', x: 1600, y: 1240 },
    { type: 'bench', x: 2180, y: 1300 }, { type: 'bench', x: 2120, y: 1110 },
    { type: 'lamp', x: 1640, y: 1130 }, { type: 'lamp', x: 2200, y: 1130 }, { type: 'lamp', x: 1700, y: 1390 }, { type: 'lamp', x: 2140, y: 1390 },
    { type: 'sign', x: 2040, y: 1460 },
    { type: 'dock', x: 1920, y: 2150 },
  ],

  // ── 📚 상품 학습관 입구 (안내판) ── 가까이 가서 E를 누르면 학습관이 열려요
  learningHall: { x: 2200, y: 770 },

  trees: 'auto',      // 'auto' = 자동으로 나무 심기 / [] = 안 심기 / [{x:..,y:..}, ...] = 직접 지정

  // ── 추가 충돌 영역 ── 못 지나가게 할 곳 {x, y, rx, ry} (타원)
  // 배경 그림을 쓸 때는 그림 속 건물·나무 위치에 맞춰 여기에 적어 주세요.
  colliders: [],

  // ── 가림 영역 (배경 그림 사용 시) ── 그림 속 건물이 캐릭터를 가리게 하는 부분
  // {x, y, w, h, baseY}: 그림의 (x,y,w,h) 사각형을 다시 그려서, 캐릭터 발끝(y)이 baseY보다 위(작은 값)에 있으면 캐릭터를 가려요.
  occluders: [],
};
