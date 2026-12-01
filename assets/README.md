# assets 폴더

## 배경 맵 그림 넣기 (선택)
1. 쿼터뷰(45도) 마을 일러스트를 `map_bg.png` 이름으로 이 폴더에 넣으세요.
2. `map_config.js`의 `width`, `height`를 그림 크기(픽셀)에 맞춰 고치세요.
3. 게임을 열고 **F2**(디버그 모드)를 누르면 마우스 위치의 좌표가 보입니다. 클릭하면 좌표가 복사돼요.
4. 그 좌표로 `map_config.js`의 아래 값을 그림에 맞게 고치세요.
   - `areas`: 구역 위치·크기
   - `npcs`: 선배·부엉 선생님 자리
   - `gates`: 구역 입구 문
   - `playerStart`: 시작 위치
   - `colliders`: 그림 속 건물·나무처럼 못 지나가는 곳
   - `occluders`: 캐릭터가 뒤로 지나갈 때 가려야 하는 그림 부분 (예: 건물 앞면)

그림이 없으면 게임이 직접 그린 쿼터뷰 마을이 나옵니다.

## 지금 들어간 그림
- map_bg.png (1774×887): 이미지 생성 AI로 만든 쿼터뷰 섬 마을. map_config.js의 좌표는 이 그림 기준(×2)으로 맞춰져 있어요.
- 그림을 바꾸면 map_config.js의 walkable·areas·npcs·gates·colliders·occluders도 새 그림에 맞춰 고쳐야 해요. (F2로 좌표 확인)
