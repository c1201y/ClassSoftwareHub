<div align="center">
<img src="public/favicon.ico" alt="ClassSoftwareHub Logo" width="180" height="180" />

# ClassSoftwareHub

[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md)

**A software download site for audio-visual class representatives (Vue source edition)**

[![GitHub Stars](https://img.shields.io/github/stars/c1201y/ClassSoftwareHub?label=Stars)](https://github.com/c1201y/ClassSoftwareHub)
[![GitHub Release](https://img.shields.io/github/v/release/c1201y/ClassSoftwareHub?style=flat-square&color=%233fb950&label=Release)](https://github.com/c1201y/ClassSoftwareHub/releases)
[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?style=flat-square&logo=vue.js)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)

ClassSoftwareHub is a download site of commonly used software for audio-visual class representatives. It is built with **Vue 3 + Vite + TypeScript** and uses the [WinUIonWeb](https://github.com/Furry-Xiyi/WinUIonWeb) component library to provide a WinUI-style interface. The site was reverse-engineered from the single-file `indexV20260831.html` and its compressed page core has been split into a readable, maintainable project.

</div>

## Features

- **Software downloads**: Browse software by category, view details, system requirements, version, size and checksums, and download files via direct links.
- **Site-wide search**: Press `Ctrl + K` (or `Ctrl + F`) to open the search panel and search software, built-in tools, AI navigation sites and pages at once.
- **Favorites and update alerts**: Tap the star on a home-page card or an app page to save it (stored only in this browser). When a saved app gets a new version in the site data, the favorites page, the sidebar badge and a bottom-right notice tell you; mark alerts as read one by one or all at once.
- **AI navigation**: Built-in directory of commonly used AI websites for quick access.
- **Welcome dialog**: First-time visitors see a WinUI-style welcome window with links to the repository, the author's homepage, related articles, the QQ group and ways to sponsor the author.
- **Data fault tolerance**: A malformed software JSON only affects that entry; a red banner at the top of the page shows the offending file and the reason.
- **Automatic update checks**: Built-in scripts periodically verify software versions, download links and sizes; changes can be written back automatically or reported via an Issue for manual review.
- **Submit software**: Upload software you find useful to make ClassSoftwareHub even better!

<!-- Screenshots can be placed here, e.g.:
![Home](docs/screenshots/home.png)
![Search](docs/screenshots/search.png)
-->

## Getting Started

### Online access

The site is deployed and available at:

- [ClassSoftwareHub](https://classsoftwarehub.cn)

- [Mirror site](https://classsoftwarehub.132614.xyz) Faster service here, meow

### Run locally

```bash
npm install          # first time only
npm run dev          # development preview http://localhost:5173
npm run build        # regular build → dist/
npm run build:single # single-file build → dist/index.html (~2MB, can be opened offline by double-clicking)
npm run type-check   # TypeScript type checking
```

See the maintenance guide for full details.

## Help & Community

· Maintenance guide: README-维护手册.md — software data maintenance, text edits, auto-updates, deployment, etc.

· Feedback: GitHub Issues or the QQ group

· Discussion: QQ group

· QQ group: [487903798](https://qun.qq.com/universal-share/share?ac=1&authKey=vefxPhZAIezynTibFDvI6%2Fk6IdFyykc%2BWJeWDWkhazM7y8LSXhKcbZwaVYM3anw2&busi_data=eyJncm91cENvZGUiOiI0ODc5MDM3OTgiLCJ0b2tlbiI6IlBkZ1FQaWtaQVAybEVEckl3QzBlay85ZzduU3VlblRwTWc5RlVKNWFCUFExSTdvMmJQQjB6V2VacFR1UEdvaHciLCJ1aW4iOiIzOTA0MjE1ODUzIn0%3D&data=pICf64tVKQTKypKZDhfKmNpcj4j6fS-LGeREZiBQnbWrokAMTdULxqLbm2JHCTIPqwgpG2pSPisQKg0QdbEIJvTU_e6wUDNbHUVTnTswsR8&svctype=5&tempid=h5_group_info)

## Development

### Tech stack

· Framework: Vue 3 + Vite + TypeScript
· UI library: WinUIonWeb (Furry-Xiyi's open-source WinUI-style Vue component library)

### Project structure

```
├── 文字设置.ts              # site text configuration (Chinese)
├── AI导航文本.ts            # AI navigation site configuration
├── 软件数据/                # software data
│   ├── apps/                # one JSON file per software entry
│   ├── categories.json      # category configuration
│   └── README-维护手册.md   # software data maintenance guide
├── src/
│   ├── gallery/             # page components and styles
│   │   ├── Strings/en-US/   # English site text
│   │   ├── searchIndex.ts   # search logic
│   │   └── GlobalSearch.vue # search panel
│   ├── components/          # WinUIonWeb components
│   ├── styles/              # styles
│   ├── utils/               # utilities
│   └── assets/              # icons, emoji images, etc.
├── desktop/                 # Electron desktop app
├── scripts/                 # auto-update check scripts, etc.
└── ...
```

> [!NOTE]
> ### This repository's branch contains all request handlers and backend code

## Contributing

Pull Requests and Issues are welcome. Before contributing, please read README-维护手册.md to learn about the data format and maintenance workflow.

## Acknowledgments

· WinUIonWeb — WinUI-style Vue component library
· All contributors

## License

See the LICENSE file in the repository root for license information.
<div align="center">

Copyright © 2027 Tiny-Nick . All rights reserved.

<sub>This project is tested with BrowserStack</sub>

</div>
