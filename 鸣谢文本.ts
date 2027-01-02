/** 分组：贡献者 / 赞助人员 */
type CreditGroup = "dev" | "sponsor";

/** 单个贡献者的字段定义：url 选填，留空则名字不做成链接 */
interface CreditPerson {
  group: CreditGroup;
  name: string;
  /** 英文界面下的称呼（留空沿用 name） */
  nameEn?: string;
  note?: string;
  /** 英文界面下的贡献说明（留空沿用 note） */
  noteEn?: string;
  url?: string;
  /** GitHub 用户名：用于头像与 ID 显示（留空则不显示头像） */
  github?: string;
}

const credits: {
  title: string;
  titleEn?: string;
  intro: string;
  introEn?: string;
  groupTitles: Record<CreditGroup, string>;
  groupTitlesEn?: Partial<Record<CreditGroup, string>>;
  groupOrder: CreditGroup[];
  people: CreditPerson[];
  empty: string;
  emptyEn?: string;
} = {
  title: "鸣谢",
  titleEn: "Credits",
  intro: "感谢以下老师与同学对本站的贡献：",
  introEn: "Thanks to the teachers and classmates who contribute to this site:",
  groupTitles: {
    dev: "贡献者",
    sponsor: "赞助人员",
  },
  groupTitlesEn: {
    dev: "Contributors",
    sponsor: "Sponsors",
  },
  groupOrder: ["dev", "sponsor"],
  people: [
    // ── 贡献者 ──────────────────────────────────────────────
    { group: "dev", name: "Tiny-Nick", note: "ClassSoftwareHub 创始人，ClassSoftwareHub 核心成员之一，曾制作 ClassSoftwareHub 网页版，现开发 ClassSoftwareHub - Desktop 并对项目进行长期规划", noteEn: "Founder of ClassSoftwareHub and core member; built the early web version, now develops ClassSoftwareHub - Desktop and leads long-term project planning", url: "https://space.bilibili.com/1274920807", github: "Tiny-Nick" },
    { group: "dev", name: "椰汁", nameEn: "cyan", note: "ClassSoftwareHub 早期创始人之一，ClassSoftwareHub 核心成员之一，负责服务器、ClassSoftwareHub - Win7、ClassSoftwareHub 网页版、安卓版、文档等多项开发/业务", noteEn: "Early co-founder and core member; handles servers, ClassSoftwareHub - Win7, the web version, the Android app, documentation and more", url: "https://github.com/c1201y", github: "c1201y" },
    { group: "dev", name: "HelloCHLdev", note: "曾致力于跨平台实验性版本的研究", noteEn: "Previously worked on the experimental cross-platform edition", url: "https://github.com/HelloCHLdev", github: "HelloCHLdev" },
    { group: "dev", name: "凭舟吟", nameEn: "Pingzhou Yin", note: "ClassSoftwareHub 早期创始人之一，ClassSoftwareHub 核心成员之一，负责服务器运维、后端服务维护、网页版维护等多项核心业务", noteEn: "Early co-founder and core member; handles server operations, backend service maintenance and web version maintenance", url: "https://github.com/pang-zhengyang" },
    { group: "dev", name: "假装", nameEn: "Jia Zhuang", note: "ClassSoftwareHub 重要开发成员之一，负责各个版本的测试研究，为其他开发者提供开发支持", noteEn: "Key development member; handles testing research across all versions and supports other developers", url: "https://github.com/Babala745", github: "Babala745" },
    { group: "dev", name: "离职荷包蛋", note: "ClassSoftwareHub 重要开发成员之一，负责官网开发与维护，辅助其他不同业务开发者共同开发", noteEn: "Key development member; develops and maintains the official website and assists other developers across different areas", url: "https://github.com/QuitEgg", github: "QuitEgg" },
    { group: "dev", name: "kkt446", note: "ClassSoftwareHub 重要开发成员之一，负责 ClassSoftwareHub - Win7 的开发与重构工作", noteEn: "Key development member; develops and refactors ClassSoftwareHub - Win7", url: "https://github.com/kkt446", github: "kkt446" },
    { group: "dev", name: "Xr080606", note: "为其他开发者提供开发支持，为 ClassSoftwareHub - Desktop 提供高质量代码修复贡献", noteEn: "Supports other developers and contributes high-quality code fixes to ClassSoftwareHub - Desktop", url: "https://github.com/xr2402813517-maker", github: "xr2402813517-maker" },
    { group: "dev", name: "林竹海寒", note: "ClassSoftwareHub娘形象设计师", noteEn: "Character designer of the ClassSoftwareHub mascot", url: "https://github.com/umisamu", github: "umisamu" },
    
    // ── 赞助人员 ──────────────────────────────────────────────
    { group: "sponsor", name: "开心的阿罗娜（热心QQ群友）", nameEn: "Happy Arona (QQ group member)", note: "赞助桌面端开发", noteEn: "Sponsors desktop development", url: "https://ifdian.net/a/TinyNickCSHub?tab=home" },
    { group: "sponsor", name: "远方有猿", nameEn: "Wusi Yuan", note: "赞助桌面端开发以及服务器建设", noteEn: "Sponsors desktop development and server infrastructure", url: "https://ifdian.net/a/TinyNickCSHub?tab=home" },
    { group: "sponsor", name: "粥", note: "赞助桌面端开发以及服务器建设", noteEn: "Sponsors desktop development and server infrastructure" },
  ],
  empty: "（待补充）",
  emptyEn: "(To be added)",
};

export default credits;
