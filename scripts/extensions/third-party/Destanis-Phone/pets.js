// Drawings for the 11 virtual pets. Each is a small SVG (120×120). Eyes sit in <g class="dp-eyes"> so they blink.
const eye = (x, y, r, color, shine = true) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>${shine ? `<circle cx="${x - r * .35}" cy="${y - r * .4}" r="${r * .32}" fill="#fff" opacity=".9"/>` : ''}`;
const eyes = (inner) => `<g class="dp-eyes">${inner}</g>`;

const ART = {
    bunny: `
        <ellipse cx="44" cy="30" rx="9" ry="26" fill="#fbfbfb" stroke="#e6dede" stroke-width="1.5" transform="rotate(-12 44 30)"/>
        <ellipse cx="44" cy="32" rx="4.5" ry="19" fill="#f6b8c6" transform="rotate(-12 44 32)"/>
        <ellipse cx="76" cy="30" rx="9" ry="26" fill="#fbfbfb" stroke="#e6dede" stroke-width="1.5" transform="rotate(12 76 30)"/>
        <ellipse cx="76" cy="32" rx="4.5" ry="19" fill="#f6b8c6" transform="rotate(12 76 32)"/>
        <ellipse cx="60" cy="86" rx="34" ry="27" fill="#fbfbfb" stroke="#e6dede" stroke-width="1.5"/>
        <circle cx="60" cy="64" r="25" fill="#fff" stroke="#e6dede" stroke-width="1.5"/>
        ${eyes(eye(50, 61, 5.2, '#d0102a') + eye(70, 61, 5.2, '#d0102a'))}
        <path d="M57 71 L63 71 L60 75 Z" fill="#f08aa2"/>
        <path d="M60 75 Q56 79 53 77 M60 75 Q64 79 67 77" stroke="#c9a0a8" stroke-width="1.4" fill="none"/>
        <ellipse cx="45" cy="72" rx="5" ry="3" fill="#f8c6d2" opacity=".7"/><ellipse cx="75" cy="72" rx="5" ry="3" fill="#f8c6d2" opacity=".7"/>`,
    bat: `
        <path d="M60 64 C40 40 18 42 6 54 C14 56 16 62 14 68 C22 64 28 68 28 74 C34 70 42 72 46 78 Z" fill="#3b2550"/>
        <path d="M60 64 C80 40 102 42 114 54 C106 56 104 62 106 68 C98 64 92 68 92 74 C86 70 78 72 74 78 Z" fill="#3b2550"/>
        <path d="M44 40 L48 24 L56 38 Z M76 40 L72 24 L64 38 Z" fill="#2b1a3b"/>
        <ellipse cx="60" cy="68" rx="22" ry="26" fill="#2b1a3b"/>
        <circle cx="60" cy="52" r="18" fill="#3b2550"/>
        ${eyes(eye(53, 51, 4.4, '#ff3b5c') + eye(67, 51, 4.4, '#ff3b5c'))}
        <path d="M54 60 Q60 64 66 60" stroke="#c9b6dc" stroke-width="1.6" fill="none"/>
        <path d="M56 61 L57.5 65 L59 61 M61 61 L62.5 65 L64 61" fill="#fff"/>`,
    moth: `
        <path d="M58 58 C44 30 14 22 12 40 C10 56 34 64 58 62 Z" fill="#b9efc4" stroke="#7fd09a" stroke-width="1.5"/>
        <path d="M62 58 C76 30 106 22 108 40 C110 56 86 64 62 62 Z" fill="#b9efc4" stroke="#7fd09a" stroke-width="1.5"/>
        <path d="M58 64 C40 66 28 80 36 100 C40 108 46 112 44 118 C54 108 58 90 58 70 Z" fill="#c8f5d2" stroke="#7fd09a" stroke-width="1.5"/>
        <path d="M62 64 C80 66 92 80 84 100 C80 108 74 112 76 118 C66 108 62 90 62 70 Z" fill="#c8f5d2" stroke="#7fd09a" stroke-width="1.5"/>
        <circle cx="34" cy="44" r="6" fill="#f4e7a1" stroke="#a38a3a" stroke-width="1.2"/><circle cx="86" cy="44" r="6" fill="#f4e7a1" stroke="#a38a3a" stroke-width="1.2"/>
        <circle cx="34" cy="44" r="2.4" fill="#6b4a3a"/><circle cx="86" cy="44" r="2.4" fill="#6b4a3a"/>
        <path d="M54 34 C46 18 38 14 34 16 M66 34 C74 18 82 14 86 16" stroke="#a8a08a" stroke-width="2" fill="none" stroke-linecap="round"/>
        <ellipse cx="60" cy="62" rx="8" ry="22" fill="#fffdf6" stroke="#e8e1cc" stroke-width="1.2"/>
        <circle cx="60" cy="42" r="9" fill="#fffdf6" stroke="#e8e1cc" stroke-width="1.2"/>
        ${eyes(eye(56, 42, 2.6, '#1c1c1c') + eye(64, 42, 2.6, '#1c1c1c'))}`,
    dragon: `
        <path d="M34 62 C18 40 6 48 4 60 C14 58 18 64 18 72 C26 66 32 70 34 76 Z" fill="#7c3aed" opacity=".85"/>
        <path d="M86 62 C102 40 114 48 116 60 C106 58 102 64 102 72 C94 66 88 70 86 76 Z" fill="#7c3aed" opacity=".85"/>
        <path d="M84 96 C100 100 108 92 104 82" stroke="#16a37f" stroke-width="7" fill="none" stroke-linecap="round"/>
        <ellipse cx="60" cy="86" rx="28" ry="24" fill="#19b58c"/>
        <ellipse cx="60" cy="90" rx="16" ry="17" fill="#f6e6a6"/>
        <path d="M50 82 H70 M49 90 H71 M51 98 H69" stroke="#e0c873" stroke-width="1.5"/>
        <path d="M42 40 L36 22 L50 36 Z M78 40 L84 22 L70 36 Z" fill="#f3d27a"/>
        <circle cx="60" cy="54" r="24" fill="#1fc99b"/>
        <ellipse cx="60" cy="64" rx="13" ry="9" fill="#5fe0bb"/>
        <circle cx="55" cy="64" r="1.6" fill="#0d6b50"/><circle cx="65" cy="64" r="1.6" fill="#0d6b50"/>
        ${eyes(eye(50, 50, 5.5, '#f59e0b') + eye(70, 50, 5.5, '#f59e0b') + '<ellipse cx="50" cy="50" rx="1.4" ry="4" fill="#3a2205"/><ellipse cx="70" cy="50" rx="1.4" ry="4" fill="#3a2205"/>')}
        <path d="M56 30 L60 22 L64 30 Z" fill="#7c3aed"/>`,
    cat: `
        <path d="M30 50 L34 16 L54 36 Z M90 50 L86 16 L66 36 Z" fill="#141414"/>
        <path d="M35 42 L37 24 L48 36 Z M85 42 L83 24 L72 36 Z" fill="#e88aa8" opacity=".75"/>
        <ellipse cx="60" cy="100" rx="30" ry="18" fill="#141414"/>
        <circle cx="60" cy="62" r="32" fill="#161616"/>
        ${eyes(`<ellipse cx="47" cy="60" rx="8" ry="8.5" fill="#c6f432"/><ellipse cx="73" cy="60" rx="8" ry="8.5" fill="#c6f432"/><ellipse cx="47" cy="60" rx="2.2" ry="7" fill="#0a0a0a"/><ellipse cx="73" cy="60" rx="2.2" ry="7" fill="#0a0a0a"/><circle cx="44.5" cy="56.5" r="2" fill="#fff"/><circle cx="70.5" cy="56.5" r="2" fill="#fff"/>`)}
        <path d="M57 72 L63 72 L60 76 Z" fill="#f08aa2"/>
        <path d="M60 76 Q56 80 52 78 M60 76 Q64 80 68 78" stroke="#555" stroke-width="1.4" fill="none"/>
        <path d="M40 72 L18 68 M40 76 L18 78 M80 72 L102 68 M80 76 L102 78" stroke="#777" stroke-width="1.2"/>`,
    raven: `
        <path d="M34 70 C20 76 14 92 20 104 C30 96 40 92 48 92 Z" fill="#1c1d2b"/>
        <path d="M86 70 C100 76 106 92 100 104 C90 96 80 92 72 92 Z" fill="#1c1d2b"/>
        <ellipse cx="60" cy="82" rx="28" ry="30" fill="#232536"/>
        <path d="M48 106 L44 118 M56 108 L54 118 M64 108 L66 118 M72 106 L76 118" stroke="#3b3d52" stroke-width="3" stroke-linecap="round"/>
        <circle cx="60" cy="48" r="24" fill="#2a2d42"/>
        <path d="M60 50 L86 56 L60 64 Z" fill="#4a4d5e"/><path d="M60 57 L86 56 L60 64 Z" fill="#33364a"/>
        ${eyes(eye(52, 44, 5, '#0a0a0a') + '<circle cx="52" cy="44" r="5.6" fill="none" stroke="#7d86b8" stroke-width="1.2"/>')}
        <path d="M44 28 C50 22 60 22 64 26" stroke="#3d4160" stroke-width="2" fill="none"/>`,
    ghost: `
        <path d="M24 64 C24 34 40 18 60 18 C80 18 96 34 96 64 L96 108 C90 100 86 114 78 106 C72 100 68 114 60 106 C52 114 48 100 42 106 C34 114 30 100 24 108 Z" fill="#fbfbff" stroke="#d9dcf0" stroke-width="2"/>
        ${eyes('<ellipse cx="48" cy="58" rx="6" ry="9" fill="#151522"/><ellipse cx="72" cy="58" rx="6" ry="9" fill="#151522"/><circle cx="46" cy="54" r="2" fill="#fff"/><circle cx="70" cy="54" r="2" fill="#fff"/>')}
        <ellipse cx="60" cy="76" rx="5" ry="6" fill="#151522"/>
        <ellipse cx="38" cy="72" rx="6" ry="3.5" fill="#ffc4d6" opacity=".8"/><ellipse cx="82" cy="72" rx="6" ry="3.5" fill="#ffc4d6" opacity=".8"/>
        <path d="M18 70 C10 66 10 58 16 56 M102 70 C110 66 110 58 104 56" stroke="#d9dcf0" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    opossum: `
        <path d="M88 96 C108 100 114 86 104 78 C98 74 94 80 98 84" stroke="#f0a6b4" stroke-width="5" fill="none" stroke-linecap="round"/>
        <ellipse cx="60" cy="92" rx="32" ry="22" fill="#9a9aa4"/>
        <circle cx="34" cy="42" r="11" fill="#1d1d22"/><circle cx="86" cy="42" r="11" fill="#1d1d22"/>
        <circle cx="34" cy="42" r="5" fill="#e79aa8"/><circle cx="86" cy="42" r="5" fill="#e79aa8"/>
        <path d="M30 56 C30 38 44 30 60 30 C76 30 90 38 90 56 C90 70 74 82 60 92 C46 82 30 70 30 56 Z" fill="#f4f1ec"/>
        <path d="M40 46 C46 40 52 40 56 46 M80 46 C74 40 68 40 64 46" stroke="#8c8c96" stroke-width="5" fill="none" opacity=".5"/>
        ${eyes(eye(48, 54, 5, '#0d0d0d') + eye(72, 54, 5, '#0d0d0d'))}
        <ellipse cx="60" cy="86" rx="5" ry="4" fill="#f08aa2"/>
        <path d="M60 80 L60 72" stroke="#d6cfc6" stroke-width="1.5"/>`,
    tarantula: `
        <g stroke="#2b1d14" stroke-width="5" fill="none" stroke-linecap="round">
            <path d="M44 66 C30 54 20 54 10 66"/><path d="M44 72 C28 66 16 72 8 86"/><path d="M46 80 C32 82 22 92 18 106"/><path d="M50 86 C42 94 38 104 36 114"/>
            <path d="M76 66 C90 54 100 54 110 66"/><path d="M76 72 C92 66 104 72 112 86"/><path d="M74 80 C88 82 98 92 102 106"/><path d="M70 86 C78 94 82 104 84 114"/>
        </g>
        <g stroke="#e07b2a" stroke-width="2" fill="none"><path d="M22 58 l3 -2"/><path d="M98 58 l-3 -2"/><path d="M14 76 l3 1"/><path d="M106 76 l-3 1"/></g>
        <ellipse cx="60" cy="96" rx="20" ry="18" fill="#3a271b"/>
        <path d="M46 92 C52 88 68 88 74 92 M46 100 C52 96 68 96 74 100" stroke="#e07b2a" stroke-width="2" fill="none" opacity=".8"/>
        <ellipse cx="60" cy="68" rx="20" ry="17" fill="#4a3324"/>
        ${eyes(eye(53, 62, 3.6, '#111') + eye(67, 62, 3.6, '#111') + eye(58, 56, 2, '#111', false) + eye(62, 56, 2, '#111', false))}
        <path d="M54 76 C56 82 58 82 59 78 M66 76 C64 82 62 82 61 78" stroke="#1b120c" stroke-width="2.4" fill="none"/>`,
    axolotl: `
        <g fill="#ff8fab"><path d="M30 50 C16 40 10 44 12 50 C18 50 24 52 30 56 Z"/><path d="M28 60 C12 58 8 64 12 68 C18 66 24 66 30 66 Z"/><path d="M30 70 C18 76 16 82 22 84 C26 80 30 78 34 76 Z"/>
            <path d="M90 50 C104 40 110 44 108 50 C102 50 96 52 90 56 Z"/><path d="M92 60 C108 58 112 64 108 68 C102 66 96 66 90 66 Z"/><path d="M90 70 C102 76 104 82 98 84 C94 80 90 78 86 76 Z"/></g>
        <path d="M86 94 C104 92 112 104 108 112 C100 108 94 104 84 104 Z" fill="#fde3ea"/>
        <ellipse cx="60" cy="94" rx="28" ry="18" fill="#fde3ea"/>
        <ellipse cx="60" cy="64" rx="32" ry="26" fill="#fff0f4" stroke="#f5c6d3" stroke-width="1.5"/>
        ${eyes(eye(44, 60, 4.5, '#141414') + eye(76, 60, 4.5, '#141414'))}
        <path d="M48 74 Q60 82 72 74" stroke="#d06a86" stroke-width="2" fill="none" stroke-linecap="round"/>
        <ellipse cx="38" cy="70" rx="5" ry="3" fill="#ffb3c6" opacity=".8"/><ellipse cx="82" cy="70" rx="5" ry="3" fill="#ffb3c6" opacity=".8"/>`,
    owl: `
        <ellipse cx="60" cy="80" rx="34" ry="36" fill="#d9a25a"/>
        <path d="M30 70 C22 84 24 104 36 110 C36 96 38 84 42 76 Z M90 70 C98 84 96 104 84 110 C84 96 82 84 78 76 Z" fill="#b97f3b"/>
        <g fill="#f3e3c3" opacity=".9"><circle cx="50" cy="96" r="2"/><circle cx="60" cy="100" r="2"/><circle cx="70" cy="96" r="2"/><circle cx="55" cy="106" r="2"/><circle cx="65" cy="106" r="2"/></g>
        <path d="M60 36 C46 22 22 30 26 54 C28 70 44 80 60 86 C76 80 92 70 94 54 C98 30 74 22 60 36 Z" fill="#fff8ee" stroke="#c99a5e" stroke-width="2"/>
        ${eyes(eye(46, 56, 6.5, '#120d08') + eye(74, 56, 6.5, '#120d08'))}
        <path d="M57 62 L63 62 L60 72 Z" fill="#c9a27a"/>`,
};
export function petSvg(kind, size = 120) {
    return `<svg class="dp-pet-svg dp-pet-${kind}" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">${ART[kind] || ART.ghost}</svg>`;
}
