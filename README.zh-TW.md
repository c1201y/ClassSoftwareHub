<div align="center">
<img src="public/favicon.ico" alt="ClassSoftwareHub Logo" width="180" height="180" />

# ClassSoftwareHub

[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md)

**電教委員常用軟體下載站（Vue 源碼版）**

[![GitHub Stars](https://img.shields.io/github/stars/c1201y/ClassSoftwareHub?label=Stars)](https://github.com/c1201y/ClassSoftwareHub)
[![GitHub Release](https://img.shields.io/github/v/release/c1201y/ClassSoftwareHub?style=flat-square&color=%233fb950&label=Release)](https://github.com/c1201y/ClassSoftwareHub/releases)
[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?style=flat-square&logo=vue.js)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)

ClassSoftwareHub 是一個面向電教委員的常用軟體下載站，基於 **Vue 3 + Vite + TypeScript** 構建，採用 [WinUIonWeb](https://github.com/Furry-Xiyi/WinUIonWeb) 元件庫，提供 WinUI 風格的介面。本站由單一檔案 `indexV20260831.html` 逆向重構而來，將原先壓縮的頁面核心拆分為可讀、可維護的工程。

</div>

## 功能

- **軟體下載**：依分類展示常用軟體，支援查看詳情、系統限制、版本號、體積、校驗值，並提供檔案直鏈下載。
- **全站搜尋**：按 `Ctrl + K`（或 `Ctrl + F`）喚出搜尋面板，一次搜尋軟體、內建工具、AI 導航站點和頁面。
- **收藏夾與更新提醒**：在首頁卡片或軟體詳情頁點星標即可收藏（僅儲存在本機瀏覽器）；收藏的軟體在站內資料裡出新版本後，收藏夾、側邊欄徽標與右下角提醒會告知，可逐條或一鍵標為已讀。
- **AI 導航**：內建常用 AI 網站導航，方便快速存取。
- **歡迎彈窗**：首次造訪顯示 WinUI 風格歡迎視窗，提供倉庫位址、作者首頁、相關文章、QQ 群、贊助作者等連結。
- **資料容錯**：單一軟體 JSON 格式錯誤不會影響全站，頁面頂部會顯示紅色提示條，標明錯誤檔案與原因。
- **自動更新檢查**：內建腳本定期核對軟體版本、下載直鏈與體積，可自動寫回或提交 Issue 由人工確認。
- **提交軟體**：可以上傳您認為好用的軟體，讓 ClassSoftwareHub 更好用！

<!-- 可放置截圖，例如：
![首頁](docs/screenshots/home.png)
![搜尋](docs/screenshots/search.png)
-->

## 開始使用

### 線上存取

本站已部署，可直接存取：

- [ClassSoftwareHub](https://classsoftwarehub.cn)

- [備用站點](https://classsoftwarehub.132614.xyz) 此站服務速度更快喵

### 本機執行

```bash
npm install          # 首次使用
npm run dev          # 開發預覽 http://localhost:5173
npm run build        # 一般打包 → dist/
npm run build:single # 單檔打包 → dist/index.html（約 2MB，可離線雙擊開啟）
npm run type-check   # TypeScript 類型檢查
```

完整說明見維護手冊

## 取得協助 & 加入社群

· 維護手冊：README-維護手冊.md —— 軟體資料維護、文字修改、自動更新、部署等。

· 問題回報：GitHub Issues 或 QQ 群

· 討論：QQ 群

· QQ 群：[487903798](https://qun.qq.com/universal-share/share?ac=1&authKey=vefxPhZAIezynTibFDvI6%2Fk6IdFyykc%2BWJeWDWkhazM7y8LSXhKcbZwaVYM3anw2&busi_data=eyJncm91cENvZGUiOiI0ODc5MDM3OTgiLCJ0b2tlbiI6IlBkZ1FQaWtaQVAybEVEckl3QzBlay85ZzduU3VlblRwTWc5RlVKNWFCUFExSTdvMmJQQjB6V2VacFR1UEdvaHciLCJ1aW4iOiIzOTA0MjE1ODUzIn0%3D&data=pICf64tVKQTKypKZDhfKmNpcj4j6fS-LGeREZiBQnbWrokAMTdULxqLbm2JHCTIPqwgpG2pSPisQKg0QdbEIJvTU_e6wUDNbHUVTnTswsR8&svctype=5&tempid=h5_group_info)

## 開發

### 技術棧

· 框架：Vue 3 + Vite + TypeScript
· UI 元件庫：WinUIonWeb（Furry-Xiyi 的開源 WinUI 風格 Vue 元件庫）

### 目錄結構

```
├── 文字设置.ts              # 站點文字設定（中文）
├── AI导航文本.ts            # AI 導航站點設定
├── 软件数据/                # 軟體資料區
│   ├── apps/                # 每個軟體一個 JSON 檔案
│   ├── categories.json      # 分類設定
│   └── README-维护手册.md   # 軟體資料維護手冊
├── src/
│   ├── gallery/             # 頁面元件與樣式
│   │   ├── Strings/en-US/   # 英文站文字
│   │   ├── searchIndex.ts   # 搜尋邏輯
│   │   └── GlobalSearch.vue # 搜尋面板
│   ├── components/          # WinUIonWeb 元件
│   ├── styles/              # 樣式
│   ├── utils/               # 工具
│   └── assets/              # 圖示、表情圖等
├── desktop/                 # Electron 桌面版
├── scripts/                 # 自動更新檢查等腳本
└── ...
```

> [!NOTE]
> ### 本倉庫分支包含所有請求處理與後端程式碼

## 貢獻

歡迎提交 Pull Request 或 Issue。在提交前，請閱讀 README-維護手冊.md 了解資料格式與維護流程。

## 致謝

· WinUIonWeb —— WinUI 風格 Vue 元件庫
· 所有貢獻者

## 授權條款

授權資訊請參見倉庫根目錄的 LICENSE 檔案。
<div align="center">

Copyright © 2027 Tiny-Nick . All rights reserved.

<sub>This project is tested with BrowserStack</sub>

</div>
