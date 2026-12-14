<template>
    <plotter-view-panel dashboard canvas-height="480px" />
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import PlotterViewPanel from '@/components/panels/PlotterViewPanel.vue'

@Component({
    components: { PlotterViewPanel },
})
export default class PlotterPanel extends Mixins(BaseMixin) {}
</script>
