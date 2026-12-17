/**
 * Pen colors for the plotter view.
 *
 * BendArrt writes the article number of the pen into the tool name, for
 * example TOOL_CHANGE T=0 NAME="68-46 black". The number gives the real
 * color. Colors from stabilo.com/at, same table as in BendArrt
 * (src/core/pens.ts).
 */

/** STABILO Pen 68: article number -> color */
const PEN_68_COLORS: Record<string, string> = {
    '46': '#00131a', // black
    '97': '#4e525c', // anthracite
    '96': '#6a7587', // dark gray
    '95': '#949ca7', // medium gray
    '93': '#b0aca4', // warm gray
    '94': '#b2c6d8', // light gray
    '98': '#1b426e', // Payne’s gray
    '22': '#385095', // Prussian blue
    '32': '#134094', // ultramarine
    '41': '#0085cd', // dark blue
    '31': '#008ed0', // light blue
    '57': '#19bade', // azure
    '11': '#a5daf3', // light cobalt blue
    '51': '#009bb4', // turquoise
    '53': '#007667', // blue green
    '36': '#00924d', // emerald green
    '63': '#405f38', // earth green
    '43': '#75b842', // leaf green
    '33': '#aac80b', // light green
    '14': '#c9d76e', // lime green
    '13': '#37b6aa', // ice green
    '12': '#8ec3b8', // eucalyptus
    '16': '#87c695', // mint green
    '34': '#a3bf73', // pistachio
    '35': '#7f8c47', // moss green
    '37': '#96864c', // mud green
    '66': '#bcae63', // khaki
    '67': '#d4d072', // mustard
    '87': '#d6b63b', // curry
    '23': '#f7eaa0', // light yellow
    '24': '#f6e94c', // lemon yellow
    '44': '#ffcc00', // yellow
    '54': '#f28a16', // orange
    '30': '#ec6624', // yellow red
    '25': '#e3b582', // light orange
    '85': '#e5c17e', // papaya
    '26': '#f3957c', // apricot
    '40': '#ea5337', // light red
    '48': '#e3000f', // carmine
    '50': '#ce1041', // dark red
    '47': '#ca4d53', // rust red
    '49': '#ec616b', // strawberry red
    '38': '#c33f34', // red chalk
    '56': '#e72086', // pink
    '29': '#f08a9f', // rose
    '28': '#e5b5b2', // blush
    '17': '#e496c0', // heather
    '59': '#bc99c8', // light lilac
    '58': '#a61380', // lilac
    '19': '#b32451', // purple
    '60': '#955595', // plum
    '62': '#916792', // gray violet
    '55': '#5b2282', // violet
    '65': '#685341', // umber
    '45': '#6c412c', // brown
    '75': '#834f38', // sienna
    '89': '#c3611a', // dark ocher
    '88': '#d19a56', // light ocher
    '86': '#e7d5b8', // beige
    '024': '#fce900', // neon yellow
    '031': '#3fc0f0', // neon blue
    '033': '#85bd3f', // neon green
    '040': '#f08793', // neon red
    '054': '#fbbb32', // neon orange
    '056': '#ed6da6', // neon pink
}

/** Colors for tools without a known pen */
const TOOL_COLORS = [
    '#1a1a1a',
    '#d32f2f',
    '#1565c0',
    '#2e7d32',
    '#ef6c00',
    '#6a1b9a',
    '#00838f',
    '#ad1457',
    '#6d4c41',
    '#9e9d24',
    '#546e7a',
    '#f9a825',
]

export function penColor(tool: number, name: string | null): string {
    const number = name?.match(/\b68-(\d{2,3})\b/)?.[1]
    return (number && PEN_68_COLORS[number]) || TOOL_COLORS[tool % TOOL_COLORS.length]
}
