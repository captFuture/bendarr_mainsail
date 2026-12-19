# Mainsail for pen plotters

This is a fork of [Mainsail](https://github.com/mainsail-crew/mainsail) for polar drawing machines that run Klipper with
the `makelangelo_klipper` macros. It replaces the 3D G-code viewer with a 2D plotter view and hides the parts of the
interface that only make sense with an extruder. Everything else works as in Mainsail, whose original README
[follows below](#getting-started).

This fork is not supported by the Mainsail team. Please report problems with it in this repository.

## Using the plotter view

Open **Plotter** in the navigation, or use the plotter panel on the dashboard. Pick a file in the panel, or choose
**Show in plotter view** in the menu of a G-code file. A running print is loaded automatically.

- **Drawing:** pen-down lines are shown on the drawing area. Travel moves can be switched on.
- **Live progress:** finished lines are solid and the remaining ones faint. The marker shows the position and whether the
  pen is up or down.
- **Navigation:** scroll to zoom, drag to pan, double-click to fit the view. **Y up** flips the vertical axis.
- **Size check:** a warning appears if the drawing extends beyond the drawing area.
- **Pen colors:** a STABILO Pen 68 number in the tool name sets the real color, for example
  `TOOL_CHANGE T=0 NAME="68-46 black"`. Other tools get one of 12 default colors.

### Values read from Klipper

| Value             | Source                                                                    | Fallback     |
| ----------------- | ------------------------------------------------------------------------- | ------------ |
| Drawing area      | `draw_width` and `draw_height` of the toolhead or the `[printer]` section | 650 × 950 mm |
| Pen angles        | `up_angle` and `down_angle` of the `_PEN_CONFIG` macro                    | 70° and 150° |
| Current pen angle | `current_angle` of the `_PEN_STATE` macro                                 | Pen up       |
| Arc resolution    | `resolution` in `[gcode_arcs]`                                            | 0.5 mm       |

### Installation

Add this to `moonraker.conf`, replacing an existing `[update_manager mainsail]` section, then restart Moonraker and
update Mainsail in the update manager:

```ini
[update_manager mainsail]
type: web
channel: stable
repo: captFuture/bendarr_mainsail
path: ~/mainsail
```

If you used Mainsail before, your saved dashboard layout is kept. Use **Reset Layout** under **Dashboard** in the settings to get the plotter
layout.

## What is different from Mainsail

| Change                                                                      | Where                                                                        |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Plotter page and dashboard panel                                            | `src/pages/Plotter.vue`, `src/components/panels/Plotter*.vue`                |
| G-code parser for the plotter macros                                        | `src/components/plotter/plotterParser.ts`                                    |
| Pen color table                                                             | `src/components/plotter/penColors.ts`                                        |
| 3D viewer hidden from the navigation, file menus open the plotter view      | `src/routes/index.ts`, `GcodefilesPanel.vue`, `GcodefilesEntry.vue`          |
| Extruder, Spoolman, MMU and AFC panels removed, new default layouts         | `src/store/variables.ts`, `src/store/gui/index.ts`                           |
| Flow, filament and layer values hidden in the status panel without extruder | `src/components/panels/Status/`                                              |
| English and German texts                                                    | `src/locales/en.json`, `src/locales/de.json`                                 |
| Releases for Moonraker's update manager                                     | `.github/workflows/plotter-release.yml`, `src/plugins/build-release_info.ts` |

## Modifying it

```bash
npm ci
cp .env.development.local.example .env.development.local
npm run serve
```

Set `VUE_APP_HOSTNAME` in `.env.development.local` to the address of your machine. Git ignores this file, so leave
`public/config.json` unchanged. Moonraker must allow the address of the dev server in `cors_domains`.

- **Another macro:** add a `case` to the `switch` in `plotterParser.ts`.
- **Another pen:** add its number and color to `penColors.ts`.

Run `npm run format`, `npm run lint:fix` and `npm run test:unit` before you commit. To publish a release, push a tag such
as `v2.19.1-plotter.3`. The workflow builds `mainsail.zip` and attaches it to a GitHub release.

---

<p align="center">
  <a>
    <img src="https://raw.githubusercontent.com/mainsail-crew/docs/master/assets/img/logo.png" alt='Mainsail logo' height="152">
    <h1 align="center">Mainsail</h1>
  </a>
</p>
<p align="center">
  Makes Klipper more accessible by adding a lightweight, responsive web user interface, centred around an intuitive and consistent design philosophy.
</p>
<p align="center">
  <a aria-label="Downloads" href="https://github.com/mainsail-crew/mainsail/releases">
    <img src="https://img.shields.io/github/downloads/mainsail-crew/mainsail/total?style=flat-square">
  </a>
  <a aria-label="Stars" href="https://github.com/mainsail-crew/mainsail/stargazers">
    <img src="https://img.shields.io/github/stars/mainsail-crew/mainsail?style=flat-square">
  </a>
  <a aria-label="Forks" href="https://github.com/mainsail-crew/mainsail/network/members">
    <img src="https://img.shields.io/github/forks/mainsail-crew/mainsail?style=flat-square">
  </a>
  <a href="https://hosted.weblate.org/engage/mainsail/">
    <img src="https://hosted.weblate.org/widget/mainsail/mainsail/svg-badge.svg" alt="Übersetzungsstatus" />
  </a>
  <a aria-label="License" href="https://github.com/mainsail-crew/mainsail/blob/develop/LICENSE">
    <img src="https://img.shields.io/github/license/mainsail-crew/mainsail?style=flat-square">
  </a>
  <a aria-label="Last commit" href="https://github.com/mainsail-crew/mainsail/commits/">
    <img src="https://img.shields.io/github/last-commit/meteyou/mainsail?style=flat-square">
  </a>
  <br />
  <a aria-label="Size" href="https://github.com/mainsail-crew/mainsail/">
    <img src="https://img.shields.io/github/repo-size/meteyou/mainsail?style=flat-square">
  </a>
  <a aria-label="Discord" href="https://discord.gg/skWTwTD">
    <img src="https://img.shields.io/discord/758059413700345988?color=%235865F2&label=discord&logo=discord&logoColor=white&style=flat-square">
  </a>
  <a aria-label="Patreon" href="https://www.patreon.com/meteyou">
    <img src="https://img.shields.io/endpoint.svg?url=https%3A%2F%2Fshieldsio-patreon.vercel.app%2Fapi%3Fusername%3Dmeteyou%26type%3Dpatrons&style=flat-square">
  </a>
</p>

## Getting Started

Visit [docs.mainsail.xyz/setup](https://docs.mainsail.xyz/setup) to get started with Mainsail.

Mainsail is also available in remote mode on [http://my.mainsail.xyz](http://my.mainsail.xyz). Find
out [more](https://docs.mainsail.xyz/setup#mymainsailxyz).

## Documentation

Visit [docs.mainsail.xyz](https://docs.mainsail.xyz) to view the full documentation.  
You can find the latest release notes [here](https://github.com/mainsail-crew/mainsail/releases).

## Screenshots

![screenshot-dashboard](https://raw.githubusercontent.com/mainsail-crew/docs/master/assets/img/screenshot.png)
![Features](https://raw.githubusercontent.com/mainsail-crew/docs/master/assets/img/features.png)

## Features

- **Responsive Web Interface:** _Optimized for desktops, tablets and mobile devices_
- **Printer Farm:** _Supports multiple 3D printers_
- **[Localization](https://docs.mainsail.xyz/features/localization):** _Choose between 12 different languages_
- **File Manager:** _Delete, rename and upload your G-Code and config files_
- **File Editor:** _Edit G-Code, config, and markdown files with syntax highlighting in your browser_
- **[Print History](https://docs.mainsail.xyz/features/history):** _See your previous prints and their status_
- **[Statistics](https://docs.mainsail.xyz/features/history):** _View how much time your printer has been in use and the number of jobs that have succeeded or failed_
- **Job Queue:** _Queue multiple jobs and add them directly from your slicer_
- **[Temperature Presets](https://docs.mainsail.xyz/features/presets):** _Manage different temperature presets for easy preheating_
- **[Bed Mesh Visualisation](https://docs.mainsail.xyz/features/bedmesh):** _View your bed using a 3D mesh graph_
- **G-Code Viewer:** _View a 3D render of your print and follow the progress_
- **Multi-Webcam Support:** _View your print from different angles with multiple webcams_
- **Timelapse Integration:** _Automatically record a timelapse of your print using [moonraker-timelapse](https://github.com/mainsail-crew/moonraker-timelapse)_
- **Power Control:** _Control power devices such as relays, TP-Link and Tasmota devices, and more_
- **Powerful Macro-Management:** _Manage your macros on a micro level_
- **[Configurable Dashboard](https://docs.mainsail.xyz/features/dashboard-organisation):** _Create your own personal dashboard_
- **[Theming Support](https://docs.mainsail.xyz/features/theming):** _Customizable user interface including logos, backgrounds, and custom CSS_
- **[Additional Sensors](https://docs.mainsail.xyz/quicktips/additional-sensors):** _Add extra sensors to the temperature graph_
- **Exclude Objects:** _Exclude parts of your print <sup>(not officially supported by Klipper yet)</sup>_

## Help and Support

Do you need help or just want to talk? Join our active community on [Discord](https://discord.gg/skWTwTD)!

Did you find a bug or did you thought of a feature?
Please create an [Issue](https://github.com/mainsail-crew/mainsail/issues) in GitHub and let us know.

## Official Sponsors

<p align='center'>
    <img src="https://raw.githubusercontent.com/mainsail-crew/docs/master/assets/img/logo-bigtreetech.png" alt='Mainsail logo' width="150">
</p>

**BIGTREETECH** is the official mainboard partner of Mainsail. BIGTREETECH is committed to developing innovative and competitive products to better serve the 3D printing community.

## Support Mainsail

Mainsail is primarily developed and maintained by meteyou. To keep the project going he invests his free time, almost
every day. To motivate him (☕🍺😜) there are several ways to support him:

[![patreon](https://img.shields.io/badge/patreon-participate-yellow.svg?style=flat-square)](https://www.patreon.com/meteyou)
[![kofi](https://img.shields.io/badge/buy%20me%20a%20coffee-donate-yellow.svg?style=flat-square)](https://ko-fi.com/mainsail)

## Contributing

Contributions to Mainsail are always welcome!

- 📥 Pull requests and 🌟 Stars are always welcome.
- Read our [contributing guidelines](CONTRIBUTING.md) to get started,
  or find us on [Discord](https://discord.gg/mainsail), we will take the time to guide you.

Looking for a first issue to tackle?

- We tag issues with [![Good First Issue](https://img.shields.io/github/issues/mainsail-crew/mainsail/good%20first%20issue.svg)](https://github.com/mainsail-crew/mainsail/issues?q=is%3Aopen+is%3Aissue+label%3A%22good+first+issue%22) when we think they are well suited for people who are new to the codebase or OSS in general.
- [Talk to us](https://discord.gg/mainsail), we'll find something that suits your skills and learning interest.

## Credit, sources and inspiration

- [Kevin O'Connor](https://github.com/KevinOConnor) for the awesome 3D printer firmware [Klipper](https://github.com/KevinOConnor/klipper)
- [Eric Callahan (arksine)](https://github.com/Arksine) for [Moonraker (Klipper API)](https://github.com/Arksine/moonraker). Without Moonraker, Mainsail would not be possible.
- [lixxbox](https://github.com/lixxbox) for the Mainsail logo & Docs
- [Vue.js](https://vuejs.org/): The Progressive JavaScript Framework
- [Vuetify](https://vuetifyjs.com/): Material Design Component Framework for Vue.js

Massive thanks to the whole [Voron Design](http://vorondesign.com/) community. Without them such a project would not be
possible.

[Full Credits & License information](https://docs.mainsail.xyz/credits)
