/* ★ 여기만 고치면 홈페이지 내용이 바뀝니다 ★ */
window.SITE = {
  siteName: '쭌식이의 링크모아',
  defaultTheme: 'laceblue',            // 시안을 고른 뒤 이 이름으로 고정
  pickThemes: ['laceblue', 'lacepink', 'ice'], // 선택줄에 보일 시안 (themes 의 이름)
  showThemePicker: true,          // 완성본에서는 false 로 바꾸면 시안 선택줄이 사라짐

  // 내 캐릭터: 그림 파일(투명 PNG)을 넣고 경로를 적으면 모든 화면에 적용
  // 비워두면 테마마다 준비된 임시 캐릭터가 나옴
  character: 'assets/character/my.webp',
  characterFace: 'assets/character/my-face.webp',   // 왼쪽 '오늘의 기분'에 나오는 얼굴 사진
  characterSide: '',              // 'left' | 'right' | '' (테마 기본값)

  // 배경음악: mp3 경로를 적으면 그 곡을, 비워두면 내장 멜로디를 재생
  bgm: { src: '', title: '내장 멜로디' },

  // 메인 편지지에 나오는 링크 (7개까지 권장)
  links: [
    { name: 'zzunsta', desc: '한 줄 소개', url: 'https://s2ndrome.github.io/zzunsta/' },
    { name: 'kitt',    desc: '한 줄 소개', url: 'https://s2ndrome.github.io/kitt/' },
    { name: 'discord', desc: '한 줄 소개', url: 'https://s2ndrome.github.io/discord/' },
    { name: 'gif',     desc: '한 줄 소개', url: 'https://s2ndrome.github.io/gif/' },
    { name: 'promm',   desc: '한 줄 소개', url: 'https://s2ndrome.github.io/promm/' },
    { name: 'font',    desc: '한 줄 소개', url: 'https://s2ndrome.github.io/font/' },
    { name: 'code',    desc: '한 줄 소개', url: 'https://s2ndrome.github.io/code/' },
  ],

  profile: [
    ['이름', '쭌식이'], ['생일', '[생일]'], ['혈액형', '[혈액형]'],
    ['좋아하는 것', '[좋아하는 것]'], ['싫어하는 것', '[싫어하는 것]'], ['한마디', '[나를 소개하는 한마디]'],
  ],

  // 혈액형 운세 (누를 때마다 무작위)
  fortunes: ['반가운 연락이 와요!', '간식을 나눠 먹으면 행운이 두 배!', '오늘은 일찍 자는 게 최고~', '잃어버린 물건을 찾아요', '하늘색 소품이 행운을 줘요', '웃으면 복이 와요 ^-^'],

  // 처음부터 들어 있는 다이어리 글
  diary: [
    { id: 'open', date: '2026-12-22', mood: '설렘', title: '홈페이지 오픈', body: '드디어 홈페이지를 열었다.\n앞으로 만든 페이지들을 여기에 모아둘 거예요.\n자주 놀러 오세요!' },
  ],

  // 갤러리: src 만 바꾸면 내 사진으로 교체
  gallery: [
    { src: 'assets/character/my.webp', title: '내 캐릭터' },
    { src: 'assets/character/ice.png', title: '쿨한 하루' },
    { src: 'assets/character/jewel.png', title: '보석함 소녀' },
    { src: 'assets/character/star.png', title: '별 공주님' },
    { src: 'assets/character/lace.png', title: '핑크 레이스' },
    { src: 'assets/character/candy.png', title: '캔디 타임' },
    { src: 'assets/character/cloud.png', title: '꼬마 천사' },
    { src: 'assets/character/purple.png', title: '보라돌이' },
    { src: 'assets/character/wedding.png', title: '들꽃 신부' },
  ],

  themes: {
    laceblue:{ label: '아이스 레이스', title: '쿨한 링크 모음집',  side: 'right', kind: 'lace' },
    lacepink:{ label: '핑크 레이스',   title: '쿨한 링크 모음집',  side: 'right', kind: 'lace' },
    ice:     { label: '쿨 아이스',   title: '쿨한 링크 모음집',    side: 'right', glitter: 'blue' },
    jewel:   { label: '보석함',      title: '내가 만든 보석함',    side: 'right', glitter: 'pink' },
    star:    { label: '별 커튼',     title: '반짝반짝 링크목록',   side: 'right', glitter: 'blue' },
    lace:    { label: '핑크 레이스', title: '놀러와줘서 고마워',   side: 'right', glitter: 'pink' },
    candy:   { label: '캔디',        title: '골라먹는 링크캔디',   side: 'left',  glitter: 'pink' },
    cloud:   { label: '구름 천사',   title: '구름위 링크나라',     side: 'right', glitter: 'blue' },
    purple:  { label: '보라 버블',   title: '오늘은 어디로 갈까?', side: 'left',  glitter: 'purple' },
    wedding: { label: '들꽃 신부',   title: '나랑 구경 갈래',      side: 'left',  glitter: 'pink' },
  },
};
