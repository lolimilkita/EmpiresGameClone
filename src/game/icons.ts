const wrap = (inner: string, vb = '0 0 24 24'): string =>
  `<svg viewBox="${vb}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;

export const ICONS: Record<string, string> = {
  food: wrap(`
    <path d="M12 21.2V7.6" stroke="#d9a94e" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M12 18.4c-3.1-.2-4.9-2.1-5.5-4.5 2.8-.2 4.8 1.3 5.5 4.5Zm0 0c3.1-.2 4.9-2.1 5.5-4.5-2.8-.2-4.8 1.3-5.5 4.5Z" fill="#f1c55d"/>
    <path d="M12 13.6c-2.7-.2-4.3-1.8-4.9-4 2.5-.2 4.2 1.2 4.9 4Zm0 0c2.7-.2 4.3-1.8 4.9-4-2.5-.2-4.2 1.2-4.9 4Z" fill="#f6d47a"/>
    <path d="M12 9c-2.2-.2-3.6-1.5-4.1-3.4 2.1-.1 3.5 1 4.1 3.4Zm0 0c2.2-.2 3.6-1.5 4.1-3.4C14 5.5 12.6 6.6 12 9Z" fill="#f8dc8d"/>
    <path d="M12 6.2c-.8-1.6-.6-3 .1-4.2.8 1.2 1 2.6-.1 4.2Z" fill="#f8dc8d"/>
    <path d="M8.8 16.9c1.6 1.2 4.8 1.2 6.4 0" stroke="#c8523f" stroke-width="1.7" stroke-linecap="round"/>
  `),
  wood: wrap(`
    <ellipse cx="9" cy="15.2" rx="6.2" ry="3.3" transform="rotate(-22 9 15.2)" fill="#8b5a31"/>
    <ellipse cx="8.2" cy="15.7" rx="2.3" ry="1.5" transform="rotate(-22 8.2 15.7)" fill="#e0b97f"/>
    <ellipse cx="14.6" cy="13.2" rx="6.2" ry="3.3" transform="rotate(-22 14.6 13.2)" fill="#a36c3d"/>
    <ellipse cx="13.8" cy="13.7" rx="2.3" ry="1.5" transform="rotate(-22 13.8 13.7)" fill="#edc98e"/>
    <ellipse cx="12.4" cy="8.4" rx="6.2" ry="3.3" transform="rotate(-22 12.4 8.4)" fill="#b67a45"/>
    <ellipse cx="11.6" cy="8.9" rx="2.4" ry="1.55" transform="rotate(-22 11.6 8.9)" fill="#f3d59c"/>
    <path d="M15.6 5.9c1.2-1.1 2.5-1.4 3.8-1" stroke="#8b5a31" stroke-width="1.6" stroke-linecap="round"/>
  `),
  gold: wrap(`
    <ellipse cx="9.2" cy="16.8" rx="6" ry="2.7" fill="#b97f24"/>
    <ellipse cx="9.2" cy="15.4" rx="6" ry="2.7" fill="#f0c14b"/>
    <ellipse cx="14.6" cy="14.2" rx="6" ry="2.7" fill="#b97f24"/>
    <ellipse cx="14.6" cy="12.8" rx="6" ry="2.7" fill="#f5cb5d"/>
    <ellipse cx="11.4" cy="9.9" rx="6" ry="2.8" fill="#c48a2a"/>
    <ellipse cx="11.4" cy="8.5" rx="6" ry="2.8" fill="#ffd873"/>
    <ellipse cx="11.4" cy="8.3" rx="3.4" ry="1.35" fill="#fff0b0"/>
    <path d="M12.8 11.6c.2.8.8 1.2 1.6 1.1" stroke="#fff3c4" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M17.8 4.2l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6Z" fill="#fff2bc"/>
  `),
  stone: wrap(`
    <path d="M4 16.8 6.6 9l5.2-2.2 4 3.6-1.2 6.8-6.2 2.2L4 16.8Z" fill="#8f99a3"/>
    <path d="M6.6 9 11.8 6.8l4 3.6-5.2 2.5L6.6 9Z" fill="#c3ccd4"/>
    <path d="M10.6 12.9 15.8 10.4l1.9 5.3-3.1 3.7-4-6.5Z" fill="#707b86"/>
    <path d="M15 16.6 19.6 14l1.8 3-2.2 4-4.8.3.6-4.7Z" fill="#aab4bd"/>
    <path d="M18 5.4l3.4 2.8-1.2 4.2-3.9-.2-1-4 2.7-2.8Z" fill="#b9c2ca"/>
    <path d="M18 5.4l3.4 2.8-3.8.5-.9-1.1.9-2.2Z" fill="#e3e9ee"/>
  `),
  pop: wrap(`
    <circle cx="9.2" cy="7.8" r="3.2" fill="#8fb8ee"/>
    <path d="M3.4 19.4c.2-4 2.5-6.6 5.8-6.6s5.6 2.6 5.8 6.6H3.4Z" fill="#8fb8ee"/>
    <circle cx="16.8" cy="9.2" r="2.6" fill="#c9d8ea"/>
    <path d="M14.8 19.4c.2-3.1 1.8-5.1 4.3-5.1 1.6 0 2.8.9 3.5 2.6l-1.2.4-1.2 2.1h-5.4Z" fill="#c9d8ea"/>
  `),
  idle: wrap(`
    <ellipse cx="12" cy="9.4" rx="7.2" ry="2.3" fill="#d8ad5b"/>
    <path d="M8.2 8.4c0-2.4 1.5-4 3.8-4s3.8 1.6 3.8 4H8.2Z" fill="#f0ce85"/>
    <circle cx="12" cy="10.6" r="2.7" fill="#f0c9a0"/>
    <path d="M7.6 20.4c.2-3.4 1.9-5.7 4.4-5.7s4.2 2.3 4.4 5.7H7.6Z" fill="#6aa2ef"/>
    <path d="M12 15.2v-1.6" stroke="#f0c9a0" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M16.6 14.8h3.2l-1.3 1.5 1.3 1.5h-3.2" stroke="#f5d27e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  crown: wrap(`
    <path d="M3.2 18 2.4 7.4l5 3.6L12 4l4.6 7 5-3.6L20.8 18H3.2Z" fill="#f0c75e" stroke="#8a6420" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M4.2 19.6h15.6v1.9H4.2z" fill="#c99532"/>
    <circle cx="12" cy="12.6" r="1.7" fill="#fff1b8" stroke="#8a6420" stroke-width="1"/>
    <circle cx="6.7" cy="13.3" r="1.15" fill="#3b78dc"/>
    <circle cx="17.3" cy="13.3" r="1.15" fill="#c94338"/>
    <path d="M4.8 16.7h14.4" stroke="#8a6420" stroke-width="1.1" opacity=".55"/>
  `),
  gear: wrap(`
    <circle cx="12" cy="12" r="3.1" stroke="currentColor" stroke-width="2"/>
    <path d="M12 2.6v3M12 18.4v3M2.6 12h3M18.4 12h3M5.35 5.35l2.1 2.1M16.55 16.55l2.1 2.1M18.65 5.35l-2.1 2.1M7.45 16.55l-2.1 2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="7.2" stroke="currentColor" stroke-width="1.4" opacity=".45"/>
  `),
  volume: wrap(`
    <path d="M4 9.5h3.4L12 5.6v12.8l-4.6-3.9H4V9.5Z" fill="currentColor"/>
    <path d="M15.2 9c1.2 1.7 1.2 4.3 0 6M17.8 6.6c2.4 3 2.4 7.8 0 10.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `),
  mute: wrap(`
    <path d="M4 9.5h3.4L12 5.6v12.8l-4.6-3.9H4V9.5Z" fill="currentColor"/>
    <path d="m15.4 9.2 5 5.6M20.4 9.2l-5 5.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  `),
  music: wrap(`
    <path d="M9.4 17.6V6.2l9-2v10.6" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <ellipse cx="6.8" cy="17.8" rx="3.1" ry="2.4" fill="currentColor"/>
    <ellipse cx="15.8" cy="15.2" rx="3.1" ry="2.4" fill="currentColor"/>
  `),
  pause: wrap(`<rect x="6.2" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.8" y="5" width="4" height="14" rx="1.2" fill="currentColor"/>`),
  play: wrap(`<path d="M8 5.2v13.6L19 12 8 5.2Z" fill="currentColor"/>`),
  close: wrap(`<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`),
  lock: wrap(`
    <rect x="5.2" y="10.4" width="13.6" height="9.8" rx="2.2" fill="currentColor" opacity=".9"/>
    <path d="M8.2 10.4V8a3.8 3.8 0 0 1 7.6 0v2.4" stroke="currentColor" stroke-width="2.1"/>
    <circle cx="12" cy="15" r="1.5" fill="#1b1611"/>
  `),
  clock: wrap(`
    <circle cx="12" cy="12.4" r="8.2" stroke="currentColor" stroke-width="1.9"/>
    <path d="M12 7.6v5l3.4 2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M9.4 2.8h5.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  `),
  sword: wrap(`
    <path d="M19.6 3.2 20.8 3.2 20.8 4.4 11.3 14 9.9 12.6 19.6 3.2Z" fill="currentColor"/>
    <path d="m12.8 15.8 2.8-2.8M9.8 13l1.2 1.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M8.2 14.6 4.6 18.2c-.7.7-.7 1.6 0 2.2.6.6 1.5.6 2.2 0l3.6-3.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
  `),
  attackMove: wrap(`
    <path d="M5.2 5.2 17.6 17.6M18.8 18.8l-3.4-.5 2.9-2.9.5 3.4Z" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18.8 5.2 6.4 17.6M5.2 18.8l.5-3.4 2.9 2.9-3.4.5Z" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="2.2" stroke="currentColor" stroke-width="1.7"/>
  `),
  stop: wrap(`
    <path d="M8 3.4h8l4.6 4.6v8L16 20.6H8L3.4 16V8L8 3.4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <rect x="8.6" y="8.6" width="6.8" height="6.8" rx="1.2" fill="currentColor"/>
  `),
  shield: wrap(`
    <path d="M12 2.8 19.6 5.6v6.2c0 4.5-3.1 7.7-7.6 9.4-4.5-1.7-7.6-4.9-7.6-9.4V5.6L12 2.8Z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity=".14"/>
    <path d="M12 6.2v10.6M8 9.4h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `),
  arrow: wrap(`<path d="M5 12h13M13 6.4 18.6 12 13 17.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`),
  check: wrap(`<path d="m5 12.6 4.4 4.4L19 7.4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`),
  retry: wrap(`
    <path d="M19 12a7 7 0 1 1-2.1-5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M19.2 4.2v4.2H15" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  info: wrap(`
    <circle cx="12" cy="12" r="8.6" stroke="currentColor" stroke-width="1.9"/>
    <path d="M12 10.8v5.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="12" cy="7.8" r="1.3" fill="currentColor"/>
  `),
  speed: wrap(`
    <path d="M4.4 16.6a8.2 8.2 0 1 1 15.2 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="m12 14.8 4-4.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="12" cy="15.2" r="1.7" fill="currentColor"/>
  `),
  heart: wrap(`<path d="M12 20.2C7 16.8 3.8 14 3.8 10.2 3.8 7.6 5.8 5.8 8.2 5.8c1.6 0 3 .8 3.8 2.2.8-1.4 2.2-2.2 3.8-2.2 2.4 0 4.4 1.8 4.4 4.4 0 3.8-3.2 6.6-8.2 10Z" fill="currentColor"/>`),
  banner: wrap(`
    <path d="M6 21V3.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M6.8 4.4h11l-2.4 4 2.4 4h-11V4.4Z" fill="currentColor" opacity=".85"/>
  `),
  target: wrap(`
    <circle cx="12" cy="12" r="7.6" stroke="currentColor" stroke-width="1.9"/>
    <circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.8"/>
    <path d="M12 2.4v3.2M12 18.4v3.2M2.4 12h3.2M18.4 12h3.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `),
  flag: wrap(`
    <path d="M6 21V4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M7 4.6c3.4-1.8 6.2 1.8 10 0v8.2c-3.8 1.8-6.6-1.8-10 0V4.6Z" fill="currentColor"/>
  `),
};

export function icon(name: string): string {
  return ICONS[name] ?? ICONS.info;
}
