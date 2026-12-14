import fs from 'fs'
import path from 'path'
import pkg from '../../package.json' with { type: 'json' }
import type { PluginOption } from 'vite'

/**
 * Custom build plugin to write the version in a dedicated release_info.json file after bundling
 */

export default function buildReleaseInfo(): PluginOption {
    const version = pkg.version

    return {
        name: 'build-release_info',
        writeBundle: () => {
            setImmediate(async () => {
                const releaseInfoFile = await fs.promises.open(
                    path.resolve(import.meta.dirname, '../../dist/release_info.json'),
                    'w'
                )
                await releaseInfoFile.writeFile(
                    JSON.stringify({
                        // Plotter fork: name of the GitHub repo the release comes from
                        project_name: process.env.RELEASE_PROJECT || 'mainsail',
                        // Plotter fork: owner of the GitHub repo the release comes from
                        project_owner: process.env.RELEASE_OWNER || 'mainsail-crew',
                        version: `v${version}`,
                    })
                )
                await releaseInfoFile.close()
            })
        },
    }
}
