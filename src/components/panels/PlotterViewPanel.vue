<template>
    <panel
        :icon="mdiDraw"
        :title="panelTitle"
        :card-class="cardClass"
        :collapsible="dashboard"
        :margin-bottom="dashboard">
        <template #buttons>
            <v-btn
                icon
                tile
                :title="$t('Plotter.LoadCurrentPrint')"
                :disabled="!currentPrintFile"
                @click="loadCurrentPrint">
                <v-icon>{{ mdiPrinterPos }}</v-icon>
            </v-btn>
            <v-btn icon tile :title="$t('Plotter.FitView')" @click="fitView">
                <v-icon>{{ mdiFitToPageOutline }}</v-icon>
            </v-btn>
            <v-btn icon tile :title="$t('Plotter.Reload')" :disabled="!loadedFile" @click="reload">
                <v-icon>{{ mdiRefresh }}</v-icon>
            </v-btn>
        </template>

        <v-card-text class="pb-2">
            <v-row dense align="center">
                <v-col cols="12" md="6">
                    <v-autocomplete
                        v-model="selectedFile"
                        :items="fileList"
                        :loading="fileListLoading"
                        :label="$t('Plotter.File')"
                        dense
                        outlined
                        hide-details
                        clearable
                        @focus="loadFileList"
                        @change="onFileSelected" />
                </v-col>
                <v-col cols="12" md="6" class="d-flex flex-wrap align-center">
                    <v-checkbox
                        v-model="showTravel"
                        :label="$t('Plotter.TravelMoves')"
                        dense
                        hide-details
                        class="mt-0 mr-4" />
                    <v-checkbox v-model="flipY" :label="$t('Plotter.FlipY')" dense hide-details class="mt-0 mr-4" />
                    <v-checkbox
                        v-model="followLive"
                        :label="$t('Plotter.LiveProgress')"
                        dense
                        hide-details
                        class="mt-0" />
                </v-col>
            </v-row>
        </v-card-text>

        <v-progress-linear v-if="loading" :value="downloadPercent" :indeterminate="parsing" height="3" />

        <div ref="wrapper" class="plotter-canvas-wrapper" :style="{ height: canvasHeight }">
            <canvas
                ref="canvas"
                class="plotter-canvas"
                @wheel.prevent="onWheel"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerUp"
                @dblclick="fitView" />
            <div v-if="!loadedFile && !loading" class="plotter-empty">
                {{ $t('Plotter.NoFile') }}
            </div>
            <div class="plotter-hud">
                <div>
                    <span class="pen-dot" :class="livePenDown ? 'down' : 'up'" />
                    {{ livePenDown ? $t('Plotter.PenDown') : $t('Plotter.PenUp') }}
                    <template v-if="livePos">· X {{ livePos[0].toFixed(1) }} Y {{ livePos[1].toFixed(1) }}</template>
                </div>
                <div v-if="cursorPos">
                    {{ $t('Plotter.Cursor') }}: X {{ cursorPos[0].toFixed(1) }} Y {{ cursorPos[1].toFixed(1) }}
                </div>
            </div>
        </div>

        <v-card-text v-if="result" class="pt-2">
            <v-row dense>
                <v-col cols="6" md="3">
                    <div class="text-caption">{{ $t('Plotter.Progress') }}</div>
                    <div class="text-body-1">{{ formatNumber(progressPercent, 1) }} %</div>
                </v-col>
                <v-col cols="6" md="3">
                    <div class="text-caption">{{ $t('Plotter.DrawTravel') }}</div>
                    <div class="text-body-1">
                        {{ formatLength(result.drawLength) }} / {{ formatLength(result.travelLength) }}
                    </div>
                </v-col>
                <v-col cols="6" md="3">
                    <div class="text-caption">{{ $t('Plotter.MotifSize') }}</div>
                    <div class="text-body-1">{{ motifSize }}</div>
                </v-col>
                <v-col cols="6" md="3">
                    <div class="text-caption">{{ $t('Plotter.Segments') }}</div>
                    <div class="text-body-1">{{ result.count.toLocaleString(browserLocale) }}</div>
                </v-col>
            </v-row>
            <div v-if="result.toolsUsed.length" class="d-flex flex-wrap mt-2">
                <v-chip v-for="t in result.toolsUsed" :key="t" small class="mr-2 mb-1" outlined>
                    <span class="tool-swatch" :style="{ background: toolColor(t) }" />
                    T{{ t }}
                    <template v-if="toolName(t)">&nbsp;· {{ toolName(t) }}</template>
                </v-chip>
            </div>
            <v-alert v-if="outOfBounds" dense text type="warning" class="mt-2 mb-0">
                {{ $t('Plotter.OutOfBounds', { width: drawWidth, height: drawHeight }) }}
            </v-alert>
        </v-card-text>
    </panel>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop, Watch } from 'vue-property-decorator'
import axios from 'axios'
import BaseMixin from '@/components/mixins/base'
import Panel from '@/components/ui/Panel.vue'
import { escapePath } from '@/plugins/helpers'
import { parsePlotterGcode, PlotterParseResult, segmentsDone } from '@/components/plotter/plotterParser'
import { penColor } from '@/components/plotter/penColors'
import { mdiDraw, mdiFitToPageOutline, mdiPrinterPos, mdiRefresh } from '@mdi/js'

const LS_KEY = 'mainsail-plotter-view'

@Component({ components: { Panel } })
export default class PlotterViewPanel extends Mixins(BaseMixin) {
    mdiDraw = mdiDraw
    mdiFitToPageOutline = mdiFitToPageOutline
    mdiPrinterPos = mdiPrinterPos
    mdiRefresh = mdiRefresh

    @Prop({ default: 'calc(100vh - 340px)' }) declare readonly canvasHeight: string
    @Prop({ default: false }) declare readonly dashboard: boolean

    get cardClass(): string {
        return this.dashboard ? 'plotter-panel' : 'plotter-view-panel'
    }

    declare $refs: { canvas: HTMLCanvasElement; wrapper: HTMLDivElement }

    // file handling
    fileList: string[] = []
    fileListLoading = false
    selectedFile: string | null = null
    loadedFile: string | null = null
    loading = false
    parsing = false
    downloadPercent = 0
    result: PlotterParseResult | null = null

    // view options
    showTravel = false
    flipY = false
    followLive = true

    // view transform: screen = (world - offset) * scale, y optionally flipped
    scale = 1
    offsetX = 0
    offsetY = 0
    cursorPos: [number, number] | null = null

    private dragging = false
    private dragLastX = 0
    private dragLastY = 0
    private rafId: number | null = null
    private resizeObserver: ResizeObserver | null = null

    // ---------------------------------------------------------------- printer state
    get printer() {
        return this.$store.state.printer ?? {}
    }

    get toolhead() {
        return this.printer.toolhead ?? {}
    }

    get drawWidth(): number {
        return this.toolhead.draw_width ?? this.printer.configfile?.settings?.printer?.draw_width ?? 650
    }

    get drawHeight(): number {
        return this.toolhead.draw_height ?? this.printer.configfile?.settings?.printer?.draw_height ?? 950
    }

    get penConfig() {
        return this.printer['gcode_macro _PEN_CONFIG'] ?? {}
    }

    get upAngle(): number {
        return parseFloat(this.penConfig.up_angle ?? 70)
    }

    get downAngle(): number {
        return parseFloat(this.penConfig.down_angle ?? 150)
    }

    get livePenDown(): boolean {
        const angle = parseFloat(this.printer['gcode_macro _PEN_STATE']?.current_angle ?? this.upAngle)
        return Math.abs(angle - this.downAngle) < Math.abs(angle - this.upAngle)
    }

    get livePos(): [number, number] | null {
        const p = this.toolhead.position
        if (!Array.isArray(p) || p.length < 2) return null
        return [p[0], p[1]]
    }

    get currentPrintFile(): string | null {
        return this.printer.print_stats?.filename || null
    }

    get printState(): string {
        return this.printer.print_stats?.state ?? ''
    }

    get filePosition(): number {
        return this.printer.virtual_sdcard?.file_position ?? 0
    }

    get isLoadedFilePrinting(): boolean {
        return !!this.loadedFile && this.loadedFile === this.currentPrintFile
    }

    get progressActive(): boolean {
        return (
            this.followLive &&
            this.isLoadedFilePrinting &&
            ['printing', 'paused', 'complete', 'cancelled', 'error'].includes(this.printState)
        )
    }

    get doneIndex(): number {
        if (!this.result) return 0
        if (!this.progressActive) return this.result.count
        if (this.printState === 'complete') return this.result.count
        return segmentsDone(this.result.byteEnd, this.result.count, this.filePosition)
    }

    get progressPercent(): number {
        const r = this.result
        if (!r || r.drawLength === 0) return 0
        if (!this.progressActive) return 0
        let done = 0
        const c = r.coords
        const end = this.doneIndex
        for (let i = 0; i < end; i++) {
            if (!r.penDown[i]) continue
            const j = i * 4
            done += Math.hypot(c[j + 2] - c[j], c[j + 3] - c[j + 1])
        }
        return (done / r.drawLength) * 100
    }

    get panelTitle(): string {
        const title = this.$t('Plotter.Title').toString()
        return this.loadedFile ? `${title} – ${this.loadedFile}` : title
    }

    get motifSize(): string {
        const b = this.result?.bounds
        if (!b) return '–'
        return `${(b.maxX - b.minX).toFixed(0)} × ${(b.maxY - b.minY).toFixed(0)} mm`
    }

    get outOfBounds(): boolean {
        const b = this.result?.bounds
        if (!b) return false
        const tol = 0.5
        return b.minX < -tol || b.minY < -tol || b.maxX > this.drawWidth + tol || b.maxY > this.drawHeight + tol
    }

    toolColor(t: number): string {
        return penColor(t, this.toolName(t))
    }

    toolName(t: number): string | null {
        const change = this.result?.toolChanges.find((c) => c.tool === t && c.name)
        return change?.name ?? null
    }

    get browserLocale(): string {
        return this.$i18n.locale.replace('_', '-')
    }

    formatNumber(value: number, digits: number): string {
        try {
            return value.toLocaleString(this.browserLocale, {
                minimumFractionDigits: digits,
                maximumFractionDigits: digits,
            })
        } catch {
            return value.toFixed(digits)
        }
    }

    formatLength(mm: number): string {
        return mm >= 1000 ? `${this.formatNumber(mm / 1000, 2)} m` : `${this.formatNumber(mm, 0)} mm`
    }

    // ---------------------------------------------------------------- lifecycle
    mounted() {
        this.loadSettings()
        this.resizeObserver = new ResizeObserver(() => this.resizeCanvas())
        this.resizeObserver.observe(this.$refs.wrapper)
        this.resizeCanvas()
        this.fitView()

        const queryFile = this.$route.query.filename
        if (typeof queryFile === 'string' && queryFile !== '') {
            this.loadFile(queryFile.startsWith('gcodes/') ? queryFile.slice(7) : queryFile)
        } else if (this.currentPrintFile) {
            this.loadFile(this.currentPrintFile)
        }
    }

    beforeDestroy() {
        this.resizeObserver?.disconnect()
        if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    }

    loadSettings() {
        try {
            const s = JSON.parse(localStorage.getItem(LS_KEY) ?? '{}')
            if (typeof s.showTravel === 'boolean') this.showTravel = s.showTravel
            if (typeof s.flipY === 'boolean') this.flipY = s.flipY
            if (typeof s.followLive === 'boolean') this.followLive = s.followLive
        } catch {
            // ignore
        }
    }

    @Watch('showTravel')
    @Watch('flipY')
    @Watch('followLive')
    saveSettings() {
        try {
            localStorage.setItem(
                LS_KEY,
                JSON.stringify({ showTravel: this.showTravel, flipY: this.flipY, followLive: this.followLive })
            )
        } catch {
            // ignore
        }
        this.requestDraw()
    }

    @Watch('flipY')
    onFlipChanged() {
        this.fitView()
    }

    @Watch('doneIndex')
    @Watch('livePos')
    @Watch('livePenDown')
    @Watch('drawWidth')
    @Watch('drawHeight')
    onLiveChanged() {
        this.requestDraw()
    }

    @Watch('currentPrintFile')
    onPrintFileChanged(newFile: string | null) {
        // auto-load a newly started print if nothing else is shown
        if (newFile && this.followLive && newFile !== this.loadedFile && ['printing'].includes(this.printState)) {
            this.loadFile(newFile)
        }
    }

    // ---------------------------------------------------------------- files
    async loadFileList() {
        if (this.fileListLoading) return
        this.fileListLoading = true
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const res: any = await (this.$socket as any).request('server.files.list', { root: 'gcodes' })
            const list = Array.isArray(res) ? res : (res?.files ?? [])
            this.fileList = list
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                .map((f: any) => f.path ?? f.filename)
                .filter((p: string) => /\.(gcode|g|gco|nc)$/i.test(p))
                .sort((a: string, b: string) => a.localeCompare(b))
        } catch (e) {
            window.console.error(e)
        } finally {
            this.fileListLoading = false
        }
    }

    onFileSelected(file: string | null) {
        if (file) this.loadFile(file)
    }

    loadCurrentPrint() {
        if (this.currentPrintFile) this.loadFile(this.currentPrintFile)
    }

    reload() {
        if (this.loadedFile) this.loadFile(this.loadedFile)
    }

    async loadFile(filename: string) {
        this.loading = true
        this.parsing = false
        this.downloadPercent = 0
        try {
            const res = await axios.get(this.apiUrl + '/server/files/gcodes/' + escapePath(filename), {
                responseType: 'text',
                transformResponse: (d) => d,
                onDownloadProgress: (e) => {
                    this.downloadPercent = (e.progress ?? 0) * 100
                },
            })
            this.parsing = true
            await this.$nextTick()
            await new Promise((r) => setTimeout(r, 0))

            this.result = parsePlotterGcode(res.data as string, {
                drawWidth: this.drawWidth,
                drawHeight: this.drawHeight,
                homeX: this.toolhead.home_x ?? this.drawWidth / 2,
                homeY: this.toolhead.home_y ?? 0,
                upAngle: this.upAngle,
                downAngle: this.downAngle,
                arcResolution: this.printer.configfile?.settings?.gcode_arcs?.resolution ?? 0.5,
            })
            this.loadedFile = filename
            this.selectedFile = filename
            this.fitView()
        } catch (e) {
            window.console.error(e)
            this.$toast.error(this.$t('Plotter.FileLoadError', { filename }).toString())
        } finally {
            this.loading = false
            this.parsing = false
        }
    }

    // ---------------------------------------------------------------- view transform
    worldToScreen(x: number, y: number): [number, number] {
        const sy = this.flipY ? -y : y
        return [(x - this.offsetX) * this.scale, (sy - this.offsetY) * this.scale]
    }

    screenToWorld(px: number, py: number): [number, number] {
        const x = px / this.scale + this.offsetX
        const sy = py / this.scale + this.offsetY
        return [x, this.flipY ? -sy : sy]
    }

    fitView() {
        const canvas = this.$refs.canvas
        if (!canvas) return
        const w = canvas.clientWidth
        const h = canvas.clientHeight
        if (w === 0 || h === 0) return

        let minX = 0
        let minY = 0
        let maxX = this.drawWidth
        let maxY = this.drawHeight
        const b = this.result?.bounds
        if (b) {
            minX = Math.min(minX, b.minX)
            minY = Math.min(minY, b.minY)
            maxX = Math.max(maxX, b.maxX)
            maxY = Math.max(maxY, b.maxY)
        }
        const margin = 20
        this.scale = Math.min((w - 2 * margin) / (maxX - minX), (h - 2 * margin) / (maxY - minY))
        const cx = (minX + maxX) / 2
        const cy = (minY + maxY) / 2
        const scy = this.flipY ? -cy : cy
        this.offsetX = cx - w / 2 / this.scale
        this.offsetY = scy - h / 2 / this.scale
        this.requestDraw()
    }

    resizeCanvas() {
        const canvas = this.$refs.canvas
        const wrapper = this.$refs.wrapper
        if (!canvas || !wrapper) return
        const dpr = window.devicePixelRatio || 1
        const w = wrapper.clientWidth
        const h = wrapper.clientHeight
        const oldW = canvas.clientWidth
        canvas.style.width = w + 'px'
        canvas.style.height = h + 'px'
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
        if (oldW === 0) this.fitView()
        this.requestDraw()
    }

    onWheel(e: WheelEvent) {
        const rect = this.$refs.canvas.getBoundingClientRect()
        const px = e.clientX - rect.left
        const py = e.clientY - rect.top
        const factor = Math.exp(-e.deltaY * 0.0015)
        const newScale = Math.min(Math.max(this.scale * factor, 0.05), 500)
        // keep the point under the cursor fixed
        this.offsetX += px / this.scale - px / newScale
        this.offsetY += py / this.scale - py / newScale
        this.scale = newScale
        this.requestDraw()
    }

    onPointerDown(e: PointerEvent) {
        this.dragging = true
        this.dragLastX = e.clientX
        this.dragLastY = e.clientY
        this.$refs.canvas.setPointerCapture(e.pointerId)
    }

    onPointerMove(e: PointerEvent) {
        const rect = this.$refs.canvas.getBoundingClientRect()
        this.cursorPos = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top)
        if (!this.dragging) return
        this.offsetX -= (e.clientX - this.dragLastX) / this.scale
        this.offsetY -= (e.clientY - this.dragLastY) / this.scale
        this.dragLastX = e.clientX
        this.dragLastY = e.clientY
        this.requestDraw()
    }

    onPointerUp(e: PointerEvent) {
        this.dragging = false
        try {
            this.$refs.canvas.releasePointerCapture(e.pointerId)
        } catch {
            // ignore
        }
    }

    // ---------------------------------------------------------------- drawing
    requestDraw() {
        if (this.rafId !== null) return
        this.rafId = requestAnimationFrame(() => {
            this.rafId = null
            this.draw()
        })
    }

    draw() {
        const canvas = this.$refs.canvas
        if (!canvas) return
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const dpr = window.devicePixelRatio || 1
        const w = canvas.clientWidth
        const h = canvas.clientHeight

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.fillStyle = '#2b2b2b'
        ctx.fillRect(0, 0, w, h)

        // world transform
        const s = this.scale
        const fy = this.flipY ? -1 : 1
        ctx.setTransform(dpr * s, 0, 0, dpr * s * fy, -this.offsetX * s * dpr, -this.offsetY * s * dpr)

        // paper
        ctx.fillStyle = '#f4f1ea'
        ctx.fillRect(0, 0, this.drawWidth, this.drawHeight)
        ctx.lineWidth = 1 / s
        ctx.strokeStyle = '#888'
        ctx.strokeRect(0, 0, this.drawWidth, this.drawHeight)

        // grid every 50 mm
        ctx.strokeStyle = 'rgba(0,0,0,0.06)'
        ctx.beginPath()
        for (let x = 50; x < this.drawWidth; x += 50) {
            ctx.moveTo(x, 0)
            ctx.lineTo(x, this.drawHeight)
        }
        for (let y = 50; y < this.drawHeight; y += 50) {
            ctx.moveTo(0, y)
            ctx.lineTo(this.drawWidth, y)
        }
        ctx.stroke()

        // center cross
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'
        ctx.beginPath()
        const cx = this.drawWidth / 2
        const cy = this.drawHeight / 2
        const cs = 10
        ctx.moveTo(cx - cs, cy)
        ctx.lineTo(cx + cs, cy)
        ctx.moveTo(cx, cy - cs)
        ctx.lineTo(cx, cy + cs)
        ctx.stroke()

        const r = this.result
        if (r) this.drawSegments(ctx, r, s)

        // live position
        const pos = this.livePos
        if (pos) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            const [px, py] = this.worldToScreen(pos[0], pos[1])
            ctx.beginPath()
            ctx.arc(px, py, 7, 0, Math.PI * 2)
            ctx.fillStyle = this.livePenDown ? 'rgba(229,57,53,0.9)' : 'rgba(255,255,255,0.15)'
            ctx.fill()
            ctx.lineWidth = 2
            ctx.strokeStyle = this.livePenDown ? '#b71c1c' : '#e53935'
            ctx.stroke()
            ctx.beginPath()
            ctx.moveTo(px - 12, py)
            ctx.lineTo(px + 12, py)
            ctx.moveTo(px, py - 12)
            ctx.lineTo(px, py + 12)
            ctx.lineWidth = 1
            ctx.stroke()
        }
    }

    drawSegments(ctx: CanvasRenderingContext2D, r: PlotterParseResult, s: number) {
        const c = r.coords
        const done = this.doneIndex
        const lineWidth = Math.max(0.4, 1.2 / s) // ~0.4 mm pen, at least 1.2 px

        // travel moves
        if (this.showTravel) {
            ctx.lineWidth = 1 / s
            ctx.setLineDash([4 / s, 4 / s])
            ctx.strokeStyle = 'rgba(30,136,229,0.45)'
            ctx.beginPath()
            for (let i = 0; i < r.count; i++) {
                if (r.penDown[i]) continue
                const j = i * 4
                ctx.moveTo(c[j], c[j + 1])
                ctx.lineTo(c[j + 2], c[j + 3])
            }
            ctx.stroke()
            ctx.setLineDash([])
        }

        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.lineWidth = lineWidth

        // same order as in the file, so later pens cover earlier pens like on the paper
        const order = r.toolChanges.map((change) => change.tool)
        const tools = r.toolsUsed.length ? [...r.toolsUsed] : [0]
        tools.sort((a, b) => order.indexOf(a) - order.indexOf(b))
        for (const t of tools) {
            const color = this.toolColor(t)

            // pending part (faint)
            if (done < r.count) {
                ctx.globalAlpha = 0.2
                ctx.strokeStyle = color
                this.strokeRange(ctx, r, t, done, r.count)
            }
            // done part (solid)
            if (done > 0) {
                ctx.globalAlpha = 1
                ctx.strokeStyle = color
                this.strokeRange(ctx, r, t, 0, done)
            }
        }
        ctx.globalAlpha = 1
    }

    strokeRange(ctx: CanvasRenderingContext2D, r: PlotterParseResult, tool: number, from: number, to: number) {
        const c = r.coords
        ctx.beginPath()
        let lastX = NaN
        let lastY = NaN
        for (let i = from; i < to; i++) {
            if (!r.penDown[i] || r.tool[i] !== tool) continue
            const j = i * 4
            if (c[j] !== lastX || c[j + 1] !== lastY) ctx.moveTo(c[j], c[j + 1])
            ctx.lineTo(c[j + 2], c[j + 3])
            lastX = c[j + 2]
            lastY = c[j + 3]
        }
        ctx.stroke()
    }
}
</script>

<style scoped>
.plotter-canvas-wrapper {
    position: relative;
    width: 100%;
    min-height: 300px;
    overflow: hidden;
}

.plotter-canvas {
    display: block;
    touch-action: none;
    cursor: grab;
}

.plotter-canvas:active {
    cursor: grabbing;
}

.plotter-empty {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    color: rgba(255, 255, 255, 0.6);
}

.plotter-hud {
    position: absolute;
    left: 8px;
    bottom: 8px;
    padding: 4px 8px;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 12px;
    line-height: 1.5;
    pointer-events: none;
}

.pen-dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 4px;
    border-radius: 50%;
    vertical-align: middle;
}

.pen-dot.down {
    background: #e53935;
}

.pen-dot.up {
    border: 2px solid #e53935;
}

.tool-swatch {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 6px;
    border: 1px solid rgba(128, 128, 128, 0.7);
    border-radius: 2px;
}
</style>
