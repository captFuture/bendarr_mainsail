<template>
    <div>
        <v-row>
            <v-col class="col-12 pb-0">
                <plotter-view-panel v-if="klipperReadyForGui" />
                <v-alert
                    v-else
                    dense
                    text
                    type="warning"
                    elevation="2"
                    class="mx-auto mt-6"
                    max-width="500"
                    :icon="mdiLockOutline">
                    {{ $t('Plotter.ErrorKlipperNotReady') }}
                </v-alert>
            </v-col>
        </v-row>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import PlotterViewPanel from '@/components/panels/PlotterViewPanel.vue'
import { mdiLockOutline } from '@mdi/js'

@Component({
    components: { PlotterViewPanel },
})
export default class PagePlotter extends Mixins(BaseMixin) {
    mdiLockOutline = mdiLockOutline
}
</script>
