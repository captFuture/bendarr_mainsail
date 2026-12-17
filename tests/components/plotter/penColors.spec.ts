import { describe, expect, it } from 'vitest'
import { penColor } from '@/components/plotter/penColors'

describe('penColor', () => {
    it('returns the real color of a STABILO pen in all languages', () => {
        expect(penColor(0, '68-46 black')).toBe('#00131a')
        expect(penColor(5, '68-26 apricot')).toBe('#f3957c')
        expect(penColor(8, '68-51 türkisblau')).toBe('#009bb4')
        expect(penColor(1, '68-024 neon yellow')).toBe('#fce900')
    })

    it('has 12 different colors for tools without a known pen', () => {
        const colors = Array.from({ length: 12 }, (_, tool) => penColor(tool, null))
        expect(new Set(colors).size).toBe(12)
        expect(penColor(12, 'unknown')).toBe(colors[0])
        expect(penColor(3, '68-999 unknown')).toBe(colors[3])
    })
})
