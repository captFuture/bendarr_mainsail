/**
 * G-code parser for the polar drawing machine (makelangelo_klipper).
 *
 * Output coordinates are machine coordinates (0/0 = top left corner of the
 * drawing area), i.e. G-code coordinates plus the active SET_GCODE_OFFSET.
 * Understands the macros from macros.cfg: PEN_UP/PEN_DOWN/PEN_OUT, M280,
 * _PEN_MOVE_TO, START_PRINT, END_PRINT, GO_HOME, CANCEL_PRINT, G28,
 * SAFE_TRAVEL, SET_GCODE_OFFSET, CHANGE_PEN, M600, T0..T11, TOOL_CHANGE.
 */

export interface PlotterParserOptions {
    drawWidth: number
    drawHeight: number
    homeX: number
    homeY: number
    upAngle: number
    downAngle: number
    /** Arc resolution in mm (like [gcode_arcs] resolution) */
    arcResolution: number
}

export interface PlotterParseResult {
    /** x1, y1, x2, y2 per segment */
    coords: Float32Array
    /** File byte offset at the end of the line that produced the segment */
    byteEnd: Float64Array
    /** 1 = pen down (drawn), 0 = travel */
    penDown: Uint8Array
    /** Tool number (0..255) */
    tool: Uint8Array
    count: number
    bounds: { minX: number; minY: number; maxX: number; maxY: number } | null
    drawLength: number
    travelLength: number
    toolsUsed: number[]
    toolChanges: { tool: number; name: string | null; byte: number }[]
    fileSize: number
}

class GrowArray {
    data: Float64Array
    length = 0

    constructor(size = 65536) {
        this.data = new Float64Array(size)
    }

    push(v: number) {
        if (this.length >= this.data.length) {
            const n = new Float64Array(this.data.length * 2)
            n.set(this.data)
            this.data = n
        }
        this.data[this.length++] = v
    }
}

// eslint-disable-next-line no-control-regex
const NON_ASCII = /[^\x00-\x7f]/
const CLASSIC_PARAM = /([A-Z])\s*([-+]?(?:\d+\.?\d*|\.\d+))/g
const EXTENDED_PARAM = /([A-Z_][A-Z0-9_]*)\s*=\s*("[^"]*"|\S+)/g

function parseClassic(rest: string): Record<string, number> {
    const params: Record<string, number> = {}
    CLASSIC_PARAM.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = CLASSIC_PARAM.exec(rest)) !== null) {
        params[m[1]] = parseFloat(m[2])
    }
    return params
}

function parseExtended(rest: string): Record<string, string> {
    const params: Record<string, string> = {}
    EXTENDED_PARAM.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = EXTENDED_PARAM.exec(rest)) !== null) {
        params[m[1]] = m[2].replace(/^"|"$/g, '')
    }
    return params
}

export function parsePlotterGcode(text: string, opt: PlotterParserOptions): PlotterParseResult {
    const encoder = new TextEncoder()
    const coords = new GrowArray(262144)
    const byteEnd = new GrowArray(65536)
    const pen = new GrowArray(65536)
    const tools = new GrowArray(65536)

    // state
    let absolute = true
    let offX = opt.drawWidth / 2 // assume START_PRINT convention until told otherwise
    let offY = opt.drawHeight / 2
    let g92X = 0
    let g92Y = 0
    // current position in machine coordinates (null = unknown)
    let posX: number | null = null
    let posY: number | null = null
    let penDown = false
    let tool = 0
    let drawLength = 0
    let travelLength = 0
    const toolsUsed = new Set<number>()
    const toolChanges: { tool: number; name: string | null; byte: number }[] = []
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity

    let byte = 0

    const angleIsDown = (angle: number) => Math.abs(angle - opt.downAngle) < Math.abs(angle - opt.upAngle)

    // G-code coordinate -> machine coordinate
    const toMachineX = (gx: number) => gx + offX + g92X
    const toMachineY = (gy: number) => gy + offY + g92Y
    // machine coordinate -> G-code coordinate
    const toGcodeX = (mx: number) => mx - offX - g92X
    const toGcodeY = (my: number) => my - offY - g92Y

    const addSegment = (x2: number, y2: number) => {
        if (posX === null || posY === null) {
            posX = x2
            posY = y2
            return
        }
        const dx = x2 - posX
        const dy = y2 - posY
        const len = Math.sqrt(dx * dx + dy * dy)
        if (len < 1e-6) return

        coords.push(posX)
        coords.push(posY)
        coords.push(x2)
        coords.push(y2)
        byteEnd.push(byte)
        pen.push(penDown ? 1 : 0)
        tools.push(tool)

        if (penDown) {
            drawLength += len
            toolsUsed.add(tool)
            if (posX < minX) minX = posX
            if (posY < minY) minY = posY
            if (posX > maxX) maxX = posX
            if (posY > maxY) maxY = posY
            if (x2 < minX) minX = x2
            if (y2 < minY) minY = y2
            if (x2 > maxX) maxX = x2
            if (y2 > maxY) maxY = y2
        } else {
            travelLength += len
        }

        posX = x2
        posY = y2
    }

    const linearMove = (p: Record<string, number>) => {
        if (!('X' in p) && !('Y' in p)) return
        const curGX = posX === null ? 0 : toGcodeX(posX)
        const curGY = posY === null ? 0 : toGcodeY(posY)
        let gx = curGX
        let gy = curGY
        if ('X' in p) gx = absolute ? p.X : curGX + p.X
        if ('Y' in p) gy = absolute ? p.Y : curGY + p.Y
        addSegment(toMachineX(gx), toMachineY(gy))
    }

    const arcMove = (p: Record<string, number>, clockwise: boolean) => {
        if (posX === null || posY === null) return linearMove(p)
        const sx = toGcodeX(posX)
        const sy = toGcodeY(posY)
        const ex = 'X' in p ? (absolute ? p.X : sx + p.X) : sx
        const ey = 'Y' in p ? (absolute ? p.Y : sy + p.Y) : sy
        if (!('I' in p) && !('J' in p)) {
            // R-form is not supported by Klipper either -> straight line
            return addSegment(toMachineX(ex), toMachineY(ey))
        }
        const cx = sx + (p.I ?? 0)
        const cy = sy + (p.J ?? 0)
        const r = Math.hypot(sx - cx, sy - cy)
        const a0 = Math.atan2(sy - cy, sx - cx)
        const a1 = Math.atan2(ey - cy, ex - cx)
        let sweep = a1 - a0
        if (clockwise) {
            if (sweep >= 0) sweep -= 2 * Math.PI
        } else if (sweep <= 0) sweep += 2 * Math.PI
        const steps = Math.max(1, Math.ceil((Math.abs(sweep) * r) / Math.max(opt.arcResolution, 0.05)))
        for (let i = 1; i <= steps; i++) {
            const a = a0 + (sweep * i) / steps
            const gx = i === steps ? ex : cx + r * Math.cos(a)
            const gy = i === steps ? ey : cy + r * Math.sin(a)
            addSegment(toMachineX(gx), toMachineY(gy))
        }
    }

    const travelToMachine = (mx: number, my: number) => {
        const before = penDown
        penDown = false
        addSegment(mx, my)
        penDown = before
    }

    const setTool = (t: number, name: string | null) => {
        if (t === tool && toolChanges.length > 0) return
        tool = Math.max(0, Math.min(255, t))
        toolChanges.push({ tool, name, byte })
    }

    let start = 0
    const len = text.length
    while (start <= len) {
        let end = text.indexOf('\n', start)
        if (end === -1) end = len
        const raw = text.substring(start, end)
        byte += (NON_ASCII.test(raw) ? encoder.encode(raw).length : raw.length) + (end < len ? 1 : 0)
        start = end + 1

        // strip comments
        let line = raw
        const sc = line.indexOf(';')
        if (sc !== -1) line = line.substring(0, sc)
        if (line.indexOf('(') !== -1) line = line.replace(/\([^)]*\)/g, '')
        line = line.trim()
        if (line === '') continue
        line = line.toUpperCase()

        // strip line numbers
        if (line.charCodeAt(0) === 78 /* N */) line = line.replace(/^N\d+\s*/, '')

        const sp = line.search(/\s/)
        const cmd = sp === -1 ? line : line.substring(0, sp)
        const rest = sp === -1 ? '' : line.substring(sp + 1)

        switch (cmd) {
            case 'G0':
            case 'G00':
            case 'G1':
            case 'G01':
                linearMove(parseClassic(rest))
                break
            case 'G2':
            case 'G02':
                arcMove(parseClassic(rest), true)
                break
            case 'G3':
            case 'G03':
                arcMove(parseClassic(rest), false)
                break
            case 'G90':
                absolute = true
                break
            case 'G91':
                absolute = false
                break
            case 'G92': {
                const p = parseClassic(rest)
                if (posX !== null && 'X' in p) g92X = posX - offX - p.X
                if (posY !== null && 'Y' in p) g92Y = posY - offY - p.Y
                break
            }
            case 'G28':
            case 'G28.1':
                penDown = false
                offX = 0
                offY = 0
                g92X = 0
                g92Y = 0
                posX = opt.homeX
                posY = opt.homeY - 30
                break
            case 'SET_GCODE_OFFSET': {
                const p = parseExtended(rest)
                if ('X' in p) offX = parseFloat(p.X)
                if ('Y' in p) offY = parseFloat(p.Y)
                break
            }
            case 'START_PRINT':
                penDown = false
                offX = 0
                offY = 0
                g92X = 0
                g92Y = 0
                posX = opt.homeX
                posY = opt.homeY - 30
                offX = opt.drawWidth / 2
                offY = opt.drawHeight / 2
                travelToMachine(offX, offY)
                break
            case 'END_PRINT':
            case 'GO_HOME':
            case 'CANCEL_PRINT':
                penDown = false
                offX = 0
                offY = 0
                g92X = 0
                g92Y = 0
                travelToMachine(0, 0)
                break
            case 'SAFE_TRAVEL': {
                const p = parseExtended(rest)
                const gx = 'X' in p ? parseFloat(p.X) : posX === null ? 0 : toGcodeX(posX)
                const gy = 'Y' in p ? parseFloat(p.Y) : posY === null ? 0 : toGcodeY(posY)
                addSegment(toMachineX(gx), toMachineY(gy))
                break
            }
            case 'PEN_DOWN':
                penDown = true
                break
            case 'PEN_UP':
            case 'PEN_OUT':
            case 'CHANGE_PEN':
            case 'M600':
            case 'PAUSE':
                penDown = false
                break
            case 'M280':
            case 'M280.1': {
                const p = parseClassic(rest)
                penDown = angleIsDown('S' in p ? p.S : 90)
                break
            }
            case '_PEN_MOVE_TO': {
                const p = parseExtended(rest)
                if ('ANGLE' in p) penDown = angleIsDown(parseFloat(p.ANGLE))
                break
            }
            case 'TOOL_CHANGE': {
                const p = parseExtended(rest)
                // keep the original case of the pen name
                const nameMatch = raw.match(/NAME\s*=\s*"([^"]*)"|NAME\s*=\s*(\S+)/i)
                penDown = false
                if ('T' in p) setTool(parseInt(p.T), nameMatch ? (nameMatch[1] ?? nameMatch[2]) : null)
                break
            }
            default:
                if (/^T\d+$/.test(cmd)) {
                    penDown = false
                    setTool(parseInt(cmd.substring(1)), null)
                }
        }
    }

    const count = byteEnd.length
    return {
        coords: new Float32Array(coords.data.subarray(0, coords.length)),
        byteEnd: byteEnd.data.slice(0, count),
        penDown: Uint8Array.from(pen.data.subarray(0, count)),
        tool: Uint8Array.from(tools.data.subarray(0, count)),
        count,
        bounds: minX === Infinity ? null : { minX, minY, maxX, maxY },
        drawLength,
        travelLength,
        toolsUsed: [...toolsUsed].sort((a, b) => a - b),
        toolChanges,
        fileSize: byte,
    }
}

/** Index of the first segment whose byteEnd is > filePosition */
export function segmentsDone(byteEnd: Float64Array, count: number, filePosition: number): number {
    let lo = 0
    let hi = count
    while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (byteEnd[mid] <= filePosition) lo = mid + 1
        else hi = mid
    }
    return lo
}
