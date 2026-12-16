// jogos/multiversus-life/engine/icons.js
// Iconografia vetorial autoral (SVG + CSS) — substitui emojis nativos na UI sem alterar dados/saves.
(() => {
  const EMOJI_RE = /(\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?)*)/gu;
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'SVG', 'NOSCRIPT', 'TITLE']);

  const GLYPHS = {
    swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M9.5 17.5 21 6V3h-3L6.5 14.5"/><path d="M11 19l-6-6"/><path d="M8 16l-4 4"/>',
    dagger: '<path d="M14.5 4.5 19.5 9.5 10 19H5v-5z"/><path d="M12.5 6.5 17.5 11.5"/><path d="M4 20l2-2"/>',
    bow: '<path d="M5 19C5 11 11 5 19 5"/><path d="M5 19l14-14"/><path d="M15 5h4v4"/><path d="M6.5 17.5 17.5 6.5" opacity=".45"/>',
    fist: '<path d="M7 11V7a1.5 1.5 0 0 1 3 0v3m0-3.5a1.5 1.5 0 0 1 3 0V10m0-2.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-2a5 5 0 0 1-5-5v-4z"/>',
    martial: '<path d="M4 9h16v4H4z"/><path d="M10 13l-2.5 7"/><path d="M14 13l2.5 7"/><circle cx="12" cy="11" r="1.4"/>',
    blaster: '<path d="M3 10h13l4-2v4l-4 2H9l-1 5H5l1-5H3z"/><path d="M16 10v4"/>',
    axe: '<path d="M6 20 15 11"/><path d="M12 6c3.5-2 7-1 8 2-1.5 2.5-3.5 4.5-6 5l-3-3c0-1.5.3-3 1-4z"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.5 3 8 7 9.5 4-1.5 7-5 7-9.5V6z"/>',
    impact: '<path d="M12 2l2.2 5.3L20 6l-3.3 4.8L22 14l-5.7 1.2L17 21l-5-3.4L7 21l.7-5.8L2 14l5.3-3.2L4 6l5.8 1.3z"/>',
    clash: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.8 2.8M15.2 15.2 18 18M18 6l-2.8 2.8M8.8 15.2 6 18"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    versus: '<path d="M7 8l-4 4 4 4"/><path d="M17 8l4 4-4 4"/><path d="M3 12h18"/>',
    swap: '<path d="M8 7l4-4 4 4"/><path d="M8 17l4 4 4-4"/><path d="M12 3v18"/>',
    strength: '<path d="M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7z"/><path d="M9 12l2 2 4-4"/>',
    cyber: '<rect x="5" y="7" width="14" height="10" rx="2"/><path d="M9 7V4M15 7V4M9 17v3M15 17v3M9 12h6"/>',
    bolt: '<path d="M13 2 4.5 13H12l-1 9 8.5-11H12z"/>',
    flame: '<path d="M12 2.5c2.2 2.7 6 5.6 6 10a6 6 0 1 1-12 0c0-2.5 1.3-4.6 2.8-6.2.1 1.6 1 2.7 2.2 3-.6-2.4-.2-4.8 1-6.8z"/>',
    spark: '<path d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3z"/>',
    star: '<path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.9z"/>',
    vortex: '<path d="M12 12a2 2 0 1 1 2-2 4 4 0 1 1-4 4 6.5 6.5 0 1 1 6.5-6.5A9 9 0 0 1 7 18.5"/>',
    orb: '<circle cx="12" cy="11" r="6.5"/><path d="M8 20h8M10 17.5l-1 2.5M14 17.5l1 2.5"/><path d="M9.5 8.5a3 3 0 0 1 3-1.5"/>',
    wand: '<path d="M4 20 15 9"/><path d="M15 4v3M20 9h-3M18.5 5.5l-1.8 1.8M11.5 5.5l1.2 1.2M18.5 12.5l-1.2-1.2"/>',
    cosmos: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-28 12 12)"/>',
    eclipse: '<circle cx="12" cy="12" r="8"/><path d="M14.5 4.4A8 8 0 0 0 14.5 19.6 6.5 6.5 0 0 1 14.5 4.4z" fill="currentColor" opacity=".28"/>',
    moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
    horizon: '<path d="M3 17h18M5 20h14"/><path d="M7 17a5 5 0 0 1 10 0"/><path d="M12 7v3M6.5 9.5l2 2M17.5 9.5l-2 2"/>',
    tempest: '<path d="M4 6h16M6 10h13M8 14h9M10 18h5"/>',
    mist: '<path d="M3 9c2.5-1.5 5-1.5 7.5 0s5 1.5 7.5 0M4 13.5c2.5-1.5 5-1.5 7.5 0s5 1.5 7.5 0M6 18c2-1 4-1 6 0s4 1 6 0"/>',
    dash: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M2 13h16a2.5 2.5 0 1 1-2.5 2.5"/><path d="M5 18h7"/>',
    storm: '<path d="M6.5 14H18a3.5 3.5 0 0 0 .5-7 5 5 0 0 0-9.6-1.2A3.5 3.5 0 0 0 6.5 14z"/><path d="M12.5 14l-2 4h3l-1.5 3.5"/>',
    volcano: '<path d="M3 20l6-11h6l6 11z"/><path d="M10 9l2-4 2 4M8.5 5.5 7 3.5M15.5 5.5 17 3.5"/>',
    frost: '<path d="M12 2v20M4.2 6.5l15.6 11M19.8 6.5 4.2 17.5"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    wave: '<path d="M2 14c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5 0"/><path d="M2 19c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-1.8 5 0"/>',
    stone: '<path d="M5 18l-1-6 5-7h6l5 6-2 7z"/><path d="M9 5l2 6-3 7"/>',
    leaf: '<path d="M5 19c1-8 6-13 14-14-1 8-6 13-14 14z"/><path d="M5 19l8-8"/>',
    rose: '<circle cx="12" cy="9" r="4.5"/><path d="M12 13.5V21M12 17c-2.5 0-4-1.2-4.5-2.5M12 17c2.5 0 4-1.2 4.5-2.5"/>',
    dna: '<path d="M7 3c0 5 10 5 10 10s-10 5-10 8"/><path d="M17 3c0 5-10 5-10 10s10 5 10 8"/><path d="M8.5 6.5h7M8.5 17.5h7"/>',
    ward: '<path d="M12 3l8 9-8 9-8-9z"/><circle cx="12" cy="12" r="2.6"/>',
    skull: '<path d="M6 10a6 6 0 1 1 12 0c0 2.5-1.2 4.2-2.5 5.2V18h-7v-2.8C7.2 14.2 6 12.5 6 10z"/><circle cx="9.5" cy="10.5" r="1.2"/><circle cx="14.5" cy="10.5" r="1.2"/><path d="M10.5 18v2.5M13.5 18v2.5"/>',
    blood: '<path d="M12 3c3.5 4.8 6 8 6 11.2a6 6 0 1 1-12 0C6 11 8.5 7.8 12 3z"/>',
    heart: '<path d="M12 20.5 4.5 13a4.8 4.8 0 0 1 6.8-6.8L12 7l.7-.8a4.8 4.8 0 0 1 6.8 6.8z"/>',
    bonds: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>',
    heart_broken: '<path d="M12 20.5 4.5 13a4.8 4.8 0 0 1 6.8-6.8L12 7l.7-.8a4.8 4.8 0 0 1 6.8 6.8z"/><path d="M12 7l-1.5 4 2.5 2-1.5 4"/>',
    med: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
    flask: '<path d="M9 3h6M10 3v5.5L5.2 17a2.5 2.5 0 0 0 2.2 3.7h9.2a2.5 2.5 0 0 0 2.2-3.7L14 8.5V3"/><path d="M7.5 15h9"/>',
    biohazard: '<circle cx="12" cy="12" r="2.5"/><path d="M12 4a4.5 4.5 0 0 1 4 6.5M12 4a4.5 4.5 0 0 0-4 6.5M5 17a4.5 4.5 0 0 1 7-2M19 17a4.5 4.5 0 0 0-7-2"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M7 10v4M11 10v4"/>',
    mind: '<path d="M9 4a4 4 0 0 0-4 4c0 1.4.6 2.5 1.5 3.2A4 4 0 0 0 9 19h1V4z"/><path d="M15 4a4 4 0 0 1 4 4c0 1.4-.6 2.5-1.5 3.2A4 4 0 0 1 15 19h-1V4z"/>',
    demon: '<path d="M5 10l-1-6 4.5 3h7L20 4l-1 6a7 7 0 0 1-14 0z"/><path d="M9 12l1.5 1M15 12l-1.5 1M9.5 16h5"/>',
    specter: '<path d="M6 19V10a6 6 0 1 1 12 0v9l-3-2-3 2-3-2z"/><circle cx="10" cy="10" r="1"/><circle cx="14" cy="10" r="1"/>',
    mask: '<path d="M4 6c4-2 12-2 16 0v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10z"/><path d="M8.5 10.5h2M13.5 10.5h2M9.5 15c1.5 1 3.5 1 5 0"/>',
    agent: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    check: '<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
    cross: '<path d="M6 6l12 12M18 6 6 18"/>',
    warn: '<path d="M12 3.5 21 19.5H3z"/><path d="M12 9.5v4.5M12 17h.01"/>',
    alert: '<path d="M12 3v3M5 6l2 2M19 6l-2 2M7 18h10l-1.5-8a3.5 3.5 0 0 0-7 0zM5 21h14"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 1 1 8 0v3"/>',
    unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3v3.5L12 12l5-5.5V3M7 21v-3.5L12 12l5 5.5V21"/>',
    scales: '<path d="M12 4v16M7 20h10M5 8h14"/><path d="M5 8l-2.5 5h5zM19 8l-2.5 5h5z"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    pause: '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>',
    sync: '<path d="M20 7a8 8 0 0 0-14-2L4 7"/><path d="M4 3v4h4"/><path d="M4 17a8 8 0 0 0 14 2l2-2"/><path d="M20 21v-4h-4"/>',
    back: '<path d="M9 14 4 9l5-5"/><path d="M20 19v-5a5 5 0 0 0-5-5H4"/>',
    arrow_up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrow_down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2 1-1.2 1.8M12 16.8h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    bell: '<path d="M6 16h12l-1.5-2.5V10a4.5 4.5 0 0 0-9 0v3.5z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
    mute: '<path d="M5 10h4l5-4v12l-5-4H5z"/><path d="M17 9l4 6M21 9l-4 6"/>',
    broadcast: '<path d="M4 11v2h3l7 4V7l-7 4z"/><path d="M17.5 9a4.5 4.5 0 0 1 0 6M20 6.5a8 8 0 0 1 0 11"/>',
    chat: '<path d="M4 6h16v10H9l-5 4z"/>',
    badge: '<path d="M12 3l7 4v10l-7 4-7-4V7z"/><path d="M12 8v8"/>',
    crown: '<path d="M3 18h18l-1.5-10-4.5 4L12 5l-3 7-4.5-4z"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8"/>',
    medal: '<circle cx="12" cy="14" r="5"/><path d="M9 3h6l-1.5 6h-3z"/>',
    gem: '<path d="M6 4h12l4 5-10 12L2 9z"/><path d="M2 9h20M12 21 8.5 9 12 4l3.5 5z"/>',
    dot: '<circle cx="12" cy="12" r="5" fill="currentColor" opacity=".35"/><circle cx="12" cy="12" r="5"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 10.5c0-1.2 1.1-2 2.5-2s2.5.8 2.5 2-1.1 1.6-2.5 2-2.5.8-2.5 2 1.1 2 2.5 2 2.5-.8 2.5-2"/>',
    pack: '<rect x="5" y="7" width="14" height="13" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 13h14M9 13v3h6v-3"/>',
    crate: '<path d="M3.5 8 12 3.5 20.5 8v8L12 20.5 3.5 16z"/><path d="M3.5 8 12 12.5 20.5 8M12 12.5v8"/>',
    ring: '<circle cx="12" cy="13.5" r="6"/><path d="M9.5 6 12 3.5 14.5 6 12 8z"/>',
    cloak: '<path d="M9 4h6l4 16H5z"/><path d="M9 4l3 5 3-5"/>',
    key: '<circle cx="8" cy="12" r="3.5"/><path d="M11.5 12H21M17 12v3M20 12v2.5"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/>',
    chess: '<circle cx="12" cy="6.5" r="2.5"/><path d="M9 11h6l-1 5h-4zM7 19h10"/>',
    gamepad: '<rect x="3" y="8" width="18" height="9" rx="4"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M17.5 13.5h.01"/>',
    music: '<path d="M9 17V6l11-2v11"/><circle cx="7" cy="17" r="2.2"/><circle cx="18" cy="15" r="2.2"/>',
    palette: '<circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="9.5" r="1"/><circle cx="14.5" cy="9" r="1"/><circle cx="16" cy="13.5" r="1"/><circle cx="9.5" cy="15" r="1"/>',
    eye: '<path d="M2.5 12S6.5 6 12 6s9.5 6 9.5 6-4 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15.2 15.2 20.5 20.5"/>',
    satellite: '<path d="M10 10l4 4"/><path d="M5 9l4-4 3 3-4 4zM12 16l4-4 3 3-4 4z"/><path d="M4 18a5 5 0 0 1 5-5"/>',
    radar: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/>',
    spy: '<path d="M3 12h18M6 12l2-6h8l2 6"/><circle cx="9" cy="16" r="2"/><circle cx="15" cy="16" r="2"/><path d="M11 16h2"/>',
    camera: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M8 7l1.5-2.5h5L16 7"/><circle cx="12" cy="13" r="3"/>',
    pin: '<path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 1 0-13 0c0 5.4 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5z"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="4" ry="8.5"/><path d="M3.5 12h17"/>',
    monument: '<path d="M4 20h16M5 9h14L12 4zM7 9v11M12 9v11M17 9v11"/>',
    camp: '<path d="M3 19 12 5l9 14z"/><path d="M12 19v-5l-2.5 5"/>',
    base: '<path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
    fortify: '<path d="M4 20V8h3v3h3V8h4v3h3V8h3v12z"/><path d="M4 14h16"/>',
    portal: '<path d="M6 20V5h12v15M4 20h16"/><circle cx="14.5" cy="12.5" r="1"/>',
    mountain: '<path d="M3 19 9.5 7l4 6.5 2.5-3.5L21 19z"/>',
    anchor: '<circle cx="12" cy="5.5" r="2"/><path d="M12 7.5V20M8 11h8M5 14a7 7 0 0 0 14 0"/>',
    rocket: '<path d="M12 3c3.5 2 5 6 5 10l-5 4-5-4c0-4 1.5-8 5-10z"/><path d="M7 13l-3 3h3M17 13l3 3h-3M10 19l2 2 2-2"/>',
    move: '<circle cx="14" cy="5" r="2"/><path d="M7 20l3-5 3 2 3-5M6 12l4-2 3 2 4-1"/>',
    flag_check: '<path d="M5 4v17"/><path d="M5 5h13l-2 4 2 4H5"/><path d="M10 5v8M14 5v8"/>',
    flag: '<path d="M5 4v17"/><path d="M5 5h13l-2.5 4.5L18 14H5"/>',
    jolly: '<path d="M5 4v17"/><path d="M5 5h14v9H5"/><path d="M9.5 8l5 3M14.5 8l-5 3"/>',
    ally: '<path d="M3 12l4-4 4 3 3-3 7 4-4 5-5-2-3 2z"/>',
    scroll: '<path d="M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a3 3 0 0 1 3-3z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
    dossier: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M8.5 10h7M8.5 14h7M8.5 17.5h4"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 21z"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    chart: '<path d="M4 20h16M7 16v-5M12 16V7M17 16v-8"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
    terminal: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10l3 2.5L7 15M12 15h5"/>',
    lab: '<path d="M6 19h12M9 19l3-12M10 4l4 1-1.5 6-4-1zM7 14h6"/>',
    beacon: '<path d="M5 17l7-7 4 4-7 7zM14 8l5-5M17 11l4-1"/>',
    puzzle: '<path d="M5 5h6v2a2 2 0 1 0 4 0V5h4v6h-2a2 2 0 1 0 0 4h2v4H5z"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    pickaxe: '<path d="M5 19 14 10"/><path d="M8 5c4-1 8 1 11 4-2-1-4-1-6 0"/>',
    charge: '<rect x="6" y="7" width="10" height="12" rx="2"/><path d="M11 7V4l3-1M16 4l2-1M17 7l2 1"/>',
    clean: '<path d="M5 19l8-8M11 9l4 4M14 5l5 5-3 3-5-5z"/>',
    dragon: '<path d="M4 17c3-1 5-4 5-8 0-3 2.5-5 6-5l3 2-3 2 2 3-4 1c0 4-2.5 7-6 8z"/><circle cx="13.5" cy="7.5" r=".9"/>',
    beast: '<path d="M5 10 7 4l3 3h4l3-3 2 6-7 9z"/><path d="M9.5 11.5h.01M14.5 11.5h.01"/>',
    hawk: '<path d="M3 10c4-4 10-4 18-1-4 2-6 5-7 9-2-3-5-5-11-8z"/><path d="M9 10l4 2"/>',
    wing: '<path d="M4 17C5 9 11 5 20 4c-2 6-5 11-11 13l-5 2z"/><path d="M10 12c3-1 5-3 7-5"/>',
    bat: '<path d="M2 12c3-4 6-4 8-1l2-3 2 3c2-3 5-3 8 1-3 1-5 3-6 5-1.5-1.5-2.8-2-4-2s-2.5.5-4 2c-1-2-3-4-6-5z"/>',
    web: '<path d="M12 3v18M3 12h18M5.5 5.5l13 13M18.5 5.5l-13 13"/><polygon points="12,6 16.2,7.8 18,12 16.2,16.2 12,18 7.8,16.2 6,12 7.8,7.8"/>',
    entity: '<rect x="5" y="7" width="14" height="10" rx="3"/><path d="M8 7V4M16 7V4M9 12h.01M15 12h.01M9 17v3M15 17v3"/>',
    automaton: '<rect x="5" y="6" width="14" height="12" rx="2"/><path d="M12 3v3M9 11h.01M15 11h.01M9 15h6"/>',
    steed: '<path d="M5 19l2-7 4-6 5 1 2 4-4 1 1 7"/><path d="M11 6l1-2"/>',
    egg: '<path d="M12 3c4 0 6.5 5.5 6.5 10.5a6.5 6.5 0 1 1-13 0C5.5 8.5 8 3 12 3z"/>',
    bone: '<path d="M6.5 8.5a2 2 0 1 1 2-2l7 7a2 2 0 1 1-2 2l-7-7z"/>',
    ration: '<path d="M12 5c4 0 7 2.5 7 7a7 7 0 0 1-14 0c0-4.5 3-7 7-7z"/><path d="M12 5V3"/>',
    mirror: '<ellipse cx="12" cy="11" rx="6" ry="8"/><path d="M9.5 8.5l4-3M10 13l4-3"/>'
  };

  // Mapeamento completo de 100% dos emojis do jogo -> [glyph, tone]
  const EMOJI_MAP = {
    '⚔': ['swords', 'crimson'],
    '⚡': ['bolt', 'cyan'],
    '✔': ['check', 'emerald'],
    '⚠': ['warn', 'amber'],
    '🔥': ['flame', 'amber'],
    '💀': ['skull', 'crimson'],
    '🛡': ['shield', 'cyan'],
    '🤝': ['ally', 'emerald'],
    '👑': ['crown', 'gold'],
    '👁': ['eye', 'cyan'],
    '✨': ['spark', 'gold'],
    '❌': ['cross', 'crimson'],
    '🎒': ['pack', 'amber'],
    '🎲': ['dice', 'gold'],
    '🌀': ['vortex', 'violet'],
    '🏆': ['trophy', 'gold'],
    '📍': ['pin', 'crimson'],
    '🗡': ['dagger', 'crimson'],
    '💞': ['bonds', 'crimson'],
    '💚': ['heart', 'emerald'],
    '🩸': ['blood', 'crimson'],
    '🔮': ['orb', 'violet'],
    '🐺': ['beast', 'amber'],
    '🐉': ['dragon', 'gold'],
    '💥': ['impact', 'crimson'],
    '🌑': ['eclipse', 'violet'],
    '🏃': ['move', 'cyan'],
    '🧪': ['flask', 'emerald'],
    '🔒': ['lock', 'amber'],
    '💨': ['dash', 'cyan'],
    '⏳': ['hourglass', 'gold'],
    '⚖': ['scales', 'gold'],
    '🛰': ['satellite', 'cyan'],
    '🖤': ['heart', 'violet'],
    '💎': ['gem', 'cyan'],
    '💰': ['coin', 'gold'],
    '📡': ['radar', 'cyan'],
    '🦅': ['hawk', 'gold'],
    '🕊': ['wing', 'cyan'],
    '🏛': ['monument', 'gold'],
    '🏳': ['flag', 'slate'],
    '📜': ['scroll', 'gold'],
    '📋': ['dossier', 'cyan'],
    '🚶': ['move', 'slate'],
    '🔍': ['search', 'cyan'],
    '☠': ['skull', 'crimson'],
    '🌟': ['star', 'gold'],
    '🪄': ['wand', 'violet'],
    '🔷': ['gem', 'cyan'],
    '🏕': ['camp', 'amber'],
    '🚨': ['alert', 'crimson'],
    '📘': ['book', 'cyan'],
    '🎭': ['mask', 'violet'],
    '🏹': ['bow', 'amber'],
    '🕸': ['web', 'violet'],
    '⚙': ['gear', 'slate'],
    '🎯': ['target', 'crimson'],
    '▶': ['play', 'cyan'],
    '💬': ['chat', 'cyan'],
    '🔓': ['unlock', 'emerald'],
    '🕵': ['spy', 'violet'],
    '🌌': ['cosmos', 'violet'],
    '🥋': ['martial', 'gold'],
    '🛠': ['gear', 'amber'],
    '🧭': ['compass', 'gold'],
    '🌫': ['mist', 'slate'],
    '👾': ['entity', 'crimson'],
    '🌐': ['globe', 'cyan'],
    '🚪': ['portal', 'gold'],
    '💠': ['gem', 'cyan'],
    '❤': ['heart', 'crimson'],
    '🟣': ['gem', 'violet'],
    '🧠': ['mind', 'violet'],
    '🥚': ['egg', 'gold'],
    '↔': ['versus', 'gold'],
    '🩺': ['med', 'emerald'],
    '💔': ['heart_broken', 'crimson'],
    '🥊': ['fist', 'crimson'],
    '🟢': ['dot', 'emerald'],
    '🫂': ['bonds', 'cyan'],
    '🧬': ['dna', 'emerald'],
    '📊': ['chart', 'cyan'],
    '🏁': ['flag_check', 'gold'],
    '🌪': ['tempest', 'cyan'],
    '🗺': ['map', 'gold'],
    '🌙': ['moon', 'cyan'],
    '🦇': ['bat', 'violet'],
    '🧱': ['fortify', 'amber'],
    '🏠': ['base', 'cyan'],
    '💾': ['save', 'cyan'],
    '📖': ['book', 'gold'],
    '🧿': ['ward', 'cyan'],
    '🏴‍☠': ['jolly', 'crimson'],
    '🏴': ['jolly', 'slate'],
    '😈': ['demon', 'crimson'],
    '🟠': ['dot', 'amber'],
    '🪨': ['stone', 'slate'],
    '💻': ['terminal', 'cyan'],
    '🔴': ['dot', 'crimson'],
    '🔵': ['dot', 'cyan'],
    '☀': ['sun', 'gold'],
    '📸': ['camera', 'cyan'],
    '🔄': ['sync', 'cyan'],
    '♟': ['chess', 'gold'],
    '☣': ['biohazard', 'emerald'],
    '🃏': ['dice', 'violet'],
    '🦴': ['bone', 'slate'],
    '🐕': ['beast', 'amber'],
    '✅': ['check', 'emerald'],
    '🌍': ['globe', 'emerald'],
    '📂': ['folder', 'gold'],
    '🌱': ['leaf', 'emerald'],
    '📚': ['book', 'gold'],
    '🌅': ['horizon', 'amber'],
    '🌇': ['horizon', 'crimson'],
    '🎨': ['palette', 'violet'],
    '🎵': ['music', 'cyan'],
    '🆕': ['spark', 'gold'],
    '⛺': ['camp', 'amber'],
    '↩': ['back', 'slate'],
    '🏅': ['medal', 'gold'],
    '🌆': ['horizon', 'violet'],
    '🏔': ['mountain', 'slate'],
    '🦾': ['cyber', 'cyan'],
    '🔫': ['blaster', 'slate'],
    '🔋': ['battery', 'cyan'],
    '🧊': ['frost', 'cyan'],
    '🧥': ['cloak', 'slate'],
    '💍': ['ring', 'gold'],
    '⚓': ['anchor', 'slate'],
    '🤖': ['automaton', 'cyan'],
    '🐎': ['steed', 'amber'],
    '⛏': ['pickaxe', 'amber'],
    '🔬': ['lab', 'cyan'],
    '🪓': ['axe', 'crimson'],
    '🗝': ['key', 'gold'],
    '💢': ['clash', 'crimson'],
    '🎁': ['crate', 'gold'],
    '📌': ['pin', 'amber'],
    '📦': ['crate', 'amber'],
    '💪': ['strength', 'amber'],
    '⏸': ['pause', 'amber'],
    '⬇': ['arrow_down', 'crimson'],
    '🌩': ['storm', 'violet'],
    '🌋': ['volcano', 'crimson'],
    '🍯': ['ration', 'amber'],
    '🧐': ['agent', 'gold'],
    '🦊': ['beast', 'amber'],
    '🧨': ['charge', 'crimson'],
    '🗣': ['broadcast', 'amber'],
    '🍞': ['ration', 'amber'],
    '🍎': ['ration', 'crimson'],
    '🔦': ['beacon', 'amber'],
    '🧩': ['puzzle', 'violet'],
    '💼': ['briefcase', 'amber'],
    '🔰': ['badge', 'emerald'],
    '😏': ['agent', 'slate'],
    '🦁': ['beast', 'gold'],
    '❄': ['frost', 'cyan'],
    '🌹': ['rose', 'crimson'],
    '👤': ['agent', 'slate'],
    '⚪': ['dot', 'slate'],
    'ℹ': ['info', 'cyan'],
    '🔔': ['bell', 'gold'],
    '🚀': ['rocket', 'cyan'],
    '📟': ['terminal', 'emerald'],
    '↕': ['swap', 'slate'],
    '❓': ['question', 'gold'],
    '📁': ['folder', 'gold'],
    '🏡': ['base', 'emerald'],
    '🙈': ['agent', 'slate'],
    '⬆': ['arrow_up', 'emerald'],
    '🌊': ['wave', 'cyan'],
    '🍃': ['leaf', 'emerald'],
    '🌤': ['sun', 'amber'],
    '🪞': ['mirror', 'cyan'],
    '🌿': ['leaf', 'emerald'],
    '👹': ['demon', 'crimson'],
    '👻': ['specter', 'violet'],
    '🔇': ['mute', 'slate'],
    '📢': ['broadcast', 'amber'],
    '🎮': ['gamepad', 'cyan'],
    '🔀': ['sync', 'violet'],
    '🧹': ['clean', 'slate'],
    '📈': ['chart', 'emerald'],
    '⭐': ['star', 'gold']
  };

  function normalizeKey(raw) {
    return String(raw || '').replace(/[\uFE0F\uFE0E]/g, '');
  }

  function resolveEmoji(raw) {
    const k = normalizeKey(raw);
    const entry = EMOJI_MAP[k];
    if (entry) return { glyph: entry[0], tone: entry[1], mapped: true };
    return { glyph: 'spark', tone: 'gold', mapped: false };
  }

  function iconHtml(glyph, tone = 'gold', extraClass = '') {
    const body = GLYPHS[glyph] || GLYPHS.spark;
    const cls = extraClass ? `mv-ico mv-ico--${tone} ${extraClass}` : `mv-ico mv-ico--${tone}`;
    return `<span class="${cls}" data-ico="${glyph}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
  }

  function replaceEmojisInHtml(str) {
    if (!str || typeof str !== 'string') return '';
    return str.replace(EMOJI_RE, (m) => {
      const r = resolveEmoji(m);
      return iconHtml(r.glyph, r.tone);
    });
  }

  function stripEmojis(str) {
    if (!str || typeof str !== 'string') return '';
    return str.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();
  }

  let _running = false;

  function cleanElementAttrs(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.hasAttribute('title')) {
      const t = el.getAttribute('title');
      if (t && EMOJI_RE.test(t)) {
        EMOJI_RE.lastIndex = 0;
        el.setAttribute('title', stripEmojis(t));
      }
      EMOJI_RE.lastIndex = 0;
    }
    if (el.tagName === 'OPTION') {
      const txt = el.textContent || '';
      if (EMOJI_RE.test(txt)) {
        EMOJI_RE.lastIndex = 0;
        el.textContent = stripEmojis(txt);
      }
      EMOJI_RE.lastIndex = 0;
    }
  }

  function processTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    const parent = node.parentElement;
    if (!parent || SKIP_TAGS.has(parent.tagName) || parent.closest('.mv-ico, [data-mv-no-icon]')) return;
    if (parent.tagName === 'OPTION') {
      cleanElementAttrs(parent);
      return;
    }
    const text = node.nodeValue;
    if (!text) return;
    EMOJI_RE.lastIndex = 0;
    if (!EMOJI_RE.test(text)) return;
    EMOJI_RE.lastIndex = 0;

    const frag = document.createDocumentFragment();
    let lastIdx = 0;
    let match;
    while ((match = EMOJI_RE.exec(text)) !== null) {
      if (match.index > lastIdx) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
      }
      const r = resolveEmoji(match[0]);
      const wrap = document.createElement('span');
      wrap.innerHTML = iconHtml(r.glyph, r.tone);
      if (wrap.firstChild) frag.appendChild(wrap.firstChild);
      lastIdx = match.index + match[0].length;
    }
    if (lastIdx < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIdx)));
    }
    node.parentNode.replaceChild(frag, node);
  }

  function hydrateNode(root) {
    if (!root || typeof document === 'undefined') return;
    if (root.nodeType === 3) {
      processTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (SKIP_TAGS.has(root.tagName) || root.classList?.contains('mv-ico')) return;
    cleanElementAttrs(root);
    if (root.tagName === 'OPTION') return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let cur;
    while ((cur = walker.nextNode())) {
      if (cur.nodeType === 1) {
        cleanElementAttrs(cur);
      } else if (cur.nodeType === 3) {
        textNodes.push(cur);
      }
    }
    for (let i = 0; i < textNodes.length; i++) {
      processTextNode(textNodes[i]);
    }
  }

  function installObserver() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const runSafely = (fn) => {
      if (_running) return;
      _running = true;
      try { fn(); } finally { _running = false; }
    };

    const boot = () => {
      if (document.body) runSafely(() => hydrateNode(document.body));
      const target = document.body || document.documentElement;
      if (!target || target._mvIconsObserverInstalled) return;
      target._mvIconsObserverInstalled = true;
      const obs = new MutationObserver((mutations) => {
        if (_running) return;
        runSafely(() => {
          for (let i = 0; i < mutations.length; i++) {
            const m = mutations[i];
            if (m.type === 'characterData') {
              processTextNode(m.target);
            } else if (m.type === 'childList' && m.addedNodes && m.addedNodes.length) {
              for (let j = 0; j < m.addedNodes.length; j++) {
                hydrateNode(m.addedNodes[j]);
              }
            }
          }
        });
      });
      obs.observe(target, { childList: true, characterData: true, subtree: true });
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
      boot();
    }
  }

  const api = {
    EMOJI_RE,
    GLYPHS,
    EMOJI_MAP,
    normalizeKey,
    resolveEmoji,
    iconHtml,
    replaceEmojisInHtml,
    stripEmojis,
    hydrateNode
  };

  if (typeof window !== 'undefined') {
    window.MVLife = window.MVLife || {};
    window.MVLife.Icons = api;
    installObserver();
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
