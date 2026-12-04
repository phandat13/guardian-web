/** Bộ icon nét tự vẽ dùng chung toàn site. */
const P = {
  scan: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M8 9v6m3-6v6m3-6v6m2-6v6',
  bell: 'M18 8a6 6 0 0 0-12 0v5l-2 3h16l-2-3V8m-8 11a2 2 0 0 0 4 0',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4.5 4.5',
  cart: 'M3 4h2l2.2 11h10.3L20 8H6.4M9 20h.01M17 20h.01',
  bag: 'M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9c0-4 3-6 7-6s7 2 7 6',
  menu: 'M4 7h16M4 12h16M4 17h16',
  down: 'm6 9 6 6 6-6',
  up: 'm6 15 6-6 6 6',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  store: 'M4 10v10h16V10M3 10l2-6h14l2 6M10 20v-6h4v6',
  truck: 'M3 6h11v10H3V6Zm11 4h4l3 3v3h-7M7 19h.01M17 19h.01',
  bolt: 'M13 3 5 13h5l-1 8 8-10h-5l1-8Z',
  gift: 'M4 9h16v4H4V9Zm2 4v7h12v-7M12 9v11M12 9S9 3 7 5.5 12 9 12 9Zm0 0s3-6 5-3.5S12 9 12 9Z',
  ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Zm11 0v10',
  phone: 'M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2C10 20 4 14 4 5a2 2 0 0 1 2-2Z',
  heart: 'M12 20S4 15 4 9.2C4 6.5 6 5 8 5c2 0 3.2 1.2 4 2.5C12.8 6.200 14 5 16 5s4 1.5 4 4.200C20 15 12 20 12 20Z',
  share: 'M12 15V4m0 0L8 8m4-4 4 4M5 13v7h14v-7',
  check: 'm5 12 5 5 9-10',
  x: 'm6 6 12 12M18 6 6 18',
  star: 'm12 3 2.700 5.800 6.300.8-4.600 4.300 1.200 6.100L12 17l-5.600 3 1.200-6.100L3 9.600l6.300-.8L12 3Z',
  filter: 'M4 5h16l-6 7v6l-4 2v-8L4 5Z',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Zm7 12 .8 2.200L22 18l-2.200.8L19 21l-.8-2.200L16 18l2.200-.8L19 15Z',
  send: 'M4 12 20 4l-5 16-3-7-8-1Z',
  chat: 'M4 5h16v11H10l-5 4v-4H4V5Z',
  box: 'm12 3 8 4v10l-8 4-8-4V7l8-4Zm-8 4 8 4 8-4M12 11v10',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2',
  shield: 'M12 3 5 6v6c0 5 3 7.500 7 9 4-1.500 7-4 7-9V6l-7-3Zm-3 9 2 2 4-4',
  refresh: 'M20 11a8 8 0 0 0-14-4L4 9m0-5v5h5M4 13a8 8 0 0 0 14 4l2-2m0 5v-5h-5',
  drop: 'M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11Z',
  tube: 'M7 4h10l-1.500 13h-7L7 4Zm2 13v3h6v-3',
  face: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8.500 10h.01M15.500 10h.01M8.500 15c2 1.500 5 1.500 7 0',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v6m0-9h.01',
  warn: 'M12 4 3 20h18L12 4Zm0 6v4m0 3h.01',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  book: 'M5 4h13v16H7a2 2 0 0 1-2-2V4Zm0 14a2 2 0 0 1 2-2h11',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4m4-4H9',
  compare: 'M7 4 3 8l4 4M3 8h13M17 12l4 4-4 4m4-4H8',
  tag: 'M4 4h8l8 8-8 8-8-8V4Zm4 4h.01',
  mail: 'M3 6h18v12H3V6Zm0 0 9 7 9-7',
}

export default function Icon({ name, size = 18, fill = 'none', className }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  )
}
