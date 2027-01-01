// 生成两个同源转换器：
//   · src/gallery/zhTw.ts      —— 站点运行期用（Vite / TypeScript）
//   · scripts/lib/zhTw.mjs     —— Node 脚本用（scripts/auto-translate.mjs 生成 *Tw 派生字段）
// 内容：简体 → 繁體（OpenCC s2twp：台湾正体 + 台湾用词），按全站语料裁剪真实 OpenCC 词典，
//   并复刻 opencc-js 的「分段 + 两阶段 Trie 最长匹配」算法，保证与 opencc-js 输出逐字一致。
// 用法：在含 opencc-js 的目录执行 node gen-zh-tw.mjs <repoDir>（需先 npm i opencc-js）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const OpenCC = require('opencc-js');
const convert = OpenCC.Converter({ from: 'cn', to: 'twp' });

const repo = process.argv[2] || 'C:/Users/qinghd/AppData/Local/Temp/cshweb-zh';
const DICT_DIR = path.join('node_modules', 'opencc-js', 'dist', 'esm-lib', 'dict');
const loadDict = (name) => {
  const raw = fs.readFileSync(DICT_DIR + '/' + name + '.js', 'utf8').trim();
  return JSON.parse(raw.replace(/^export default\s+/, '').replace(/;\s*$/, ''));
};
const D_COMPAT = loadDict('CJK_Compatibility_Ideographs');
const D_ST_PHRASES = loadDict('STPhrases');
const D_ST_GEN = loadDict('STPhrases_GeneratedFromRegionalPhrases');
const D_ST_CHARS = loadDict('STCharacters');
const D_TW_PHRASES = loadDict('TWPhrases');
const D_TW_VAR_PHRASES = loadDict('TWVariantsPhrases');
const D_TW_VARIANTS = loadDict('TWVariants');

const CJK = /[\u4e00-\u9fff]/;
function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git'].includes(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(ts|vue|json|html|mjs)$/.test(ent.name) && !/README|CHANGELOG|\.md$/.test(ent.name)) out.push(p);
  }
  return out;
}
function extractStrings(text) {
  const out = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== '"' && ch !== "'" && ch !== '`') continue;
    let j = i + 1, buf = '';
    while (j < text.length && buf.length < 4000) {
      const c = text[j];
      if (c === '\\') { buf += c + (text[j + 1] || ''); j += 2; continue; }
      if (c === ch) break;
      if (c === '\n' && ch !== '`') break;
      buf += c; j++;
    }
    if (buf && CJK.test(buf)) out.push(buf);
    i = j;
  }
  return out;
}
const files = [
  '文字设置.ts', 'AI导航文本.ts', '鸣谢文本.ts', '法律文本.ts',
  'src/gallery/', 'src/components/Strings/zh-CN/Resources.ts', '软件数据/',
].flatMap((rel) => {
  const p = path.join(repo, rel);
  if (!fs.existsSync(p)) return [];
  return fs.statSync(p).isDirectory() ? walk(p) : [p];
});
const corpus = new Set();
for (const f of files) {
  if (f.endsWith('.json')) {
    try {
      const rec = (v) => {
        if (typeof v === 'string') { if (CJK.test(v) && v.length <= 4000) corpus.add(v); }
        else if (Array.isArray(v)) v.forEach(rec);
        else if (v && typeof v === 'object') Object.values(v).forEach(rec);
      };
      rec(JSON.parse(fs.readFileSync(f, 'utf8')));
    } catch {}
  } else for (const s of extractStrings(fs.readFileSync(f, 'utf8'))) corpus.add(s);
}
const corpusList = [...corpus];
console.log('corpus strings:', corpusList.length);

// 语料子串集合（用于裁剪词典：保留 key 在语料中出现过的条目）
function substringSet(strings, maxLen) {
  const set = new Set();
  for (const s of strings) {
    const n = s.length;
    for (let i = 0; i < n; i++) {
      const lim = Math.min(n, i + maxLen);
      for (let j = i + 1; j <= lim; j++) set.add(s.slice(i, j));
    }
  }
  return set;
}
const parseDict = (d) => d.split('|').map((line) => {
  const i = line.indexOf(' ');
  return i < 0 ? null : [line.slice(0, i), line.slice(i + 1)];
}).filter(Boolean);
const prune = (d, subSet) => parseDict(d).filter(([k]) => subSet.has(k)).map(([k, v]) => k + ' ' + v).join('|');

// ---------- 复刻 opencc-js Trie（用于裁剪过程与最终校验） ----------
class Trie {
  constructor() { this.map = new Map(); }
  addWord(s, v) {
    let m = this.map;
    for (const ch of s) {
      const cp = ch.codePointAt(0);
      let nx = m.get(cp);
      if (!nx) { nx = new Map(); m.set(cp, nx); }
      m = nx;
    }
    m.trie_val = v;
  }
  loadDict(d) { for (const line of d.split('|')) {
      const i = line.indexOf(' '); if (i < 0) continue;
      this.addWord(line.slice(0, i), line.slice(i + 1));
    } }
  loadDictGroup(arr) { arr.slice().reverse().forEach((d) => this.loadDict(d)); }
  matchPrefix(s, i) {
    let cur = this.map, k = 0, v;
    for (let j = i; j < s.length;) {
      const cp = s.codePointAt(j); j += cp > 0xffff ? 2 : 1;
      const nx = cur.get(cp); if (!nx) break;
      cur = nx;
      if (cur.trie_val !== undefined) { k = j; v = cur.trie_val; }
    }
    return k > 0 ? { end: k, value: v } : null;
  }
  convert(s) {
    let out = '';
    for (let i = 0; i < s.length;) {
      const m = this.matchPrefix(s, i);
      if (m) { out += m.value; i = m.end; }
      else { const cp = s.codePointAt(i); const l = cp > 0xffff ? 2 : 1; out += s.slice(i, i + l); i += l; }
    }
    return out;
  }
  segment(s) {
    const segs = [];
    let orig = null;
    for (let i = 0; i < s.length;) {
      const m = this.matchPrefix(s, i);
      if (m) {
        if (orig !== null) { segs.push(s.slice(orig, i)); orig = null; }
        segs.push(s.slice(i, m.end)); i = m.end;
      } else { if (orig === null) orig = i; const cp = s.codePointAt(i); i += cp > 0xffff ? 2 : 1; }
    }
    if (orig !== null) segs.push(s.slice(orig));
    return segs;
  }
}
function makeConverter(dicts) {
  const normalize = new Trie(); normalize.loadDictGroup([D_COMPAT]);
  const seg = new Trie(); seg.loadDictGroup([D_ST_PHRASES_PRUNED_SEG, D_ST_GEN_PRUNED]);
  const trieA = new Trie(); trieA.loadDictGroup([D_ST_PHRASES_PRUNED_A, D_ST_GEN_PRUNED, D_ST_CHARS_FULL]);
  const trieB = new Trie(); trieB.loadDictGroup([D_TW_PHRASES_PRUNED, D_TW_VAR_PHRASES_PRUNED, D_TW_VARIANTS_FULL]);
  return (s) => seg.segment(normalize.convert(s))
    .map((x) => trieB.convert(trieA.convert(x))).join('');
}

// ---- 1) 以原始语料子串裁剪 Stage-A 词典 ----
const subRaw = substringSet(corpusList, 12);
const ST_PHRASES_P = prune(D_ST_PHRASES, subRaw);
const ST_GEN_P = prune(D_ST_GEN, subRaw);
const D_ST_PHRASES_PRUNED_SEG = ST_PHRASES_P;
const D_ST_GEN_PRUNED = ST_GEN_P;
const D_ST_PHRASES_PRUNED_A = ST_PHRASES_P;
const D_ST_CHARS_FULL = D_ST_CHARS;
const D_TW_VARIANTS_FULL = D_TW_VARIANTS;
// 先用 Stage-A 跑一遍，得到中间态（繁化后）字符串
{
  var tmpA = new Trie(); tmpA.loadDictGroup([D_ST_PHRASES_PRUNED_A, D_ST_GEN_PRUNED, D_ST_CHARS_FULL]);
  var segA = new Trie(); segA.loadDictGroup([D_ST_PHRASES_PRUNED_SEG, D_ST_GEN_PRUNED]);
  var stageA = (s) => segA.segment(s).map((x) => tmpA.convert(x)).join('');
}
const midList = corpusList.map(stageA);
// ---- 2) 用 原文+中间态 子串裁剪 Stage-B 词典 ----
const subAll = substringSet([...corpusList, ...midList], 12);
const D_TW_PHRASES_PRUNED = prune(D_TW_PHRASES, subAll);
const D_TW_VAR_PHRASES_PRUNED = prune(D_TW_VAR_PHRASES, subAll);
console.log('dict sizes: STPhrases', D_ST_PHRASES.length, '->', D_ST_PHRASES_PRUNED_A.length,
  '| TWPhrases', D_TW_PHRASES.length, '->', D_TW_PHRASES_PRUNED.length);

// ---- 3) 全语料校验：裁剪版 == opencc-js ----
const myConvert = makeConverter();
let bad = 0, samples = [];
for (const s of corpusList) {
  const a = myConvert(s), b = convert(s);
  if (a !== b) { bad++; if (samples.length < 8) samples.push([s, a, b]); }
}
console.log('verify mismatches:', bad, '/', corpusList.length);
for (const [s, a, b] of samples) console.log('DIFF', JSON.stringify(s), '\n  ours:', a, '\n  opencc:', b);
if (bad > 0) process.exit(1);

// ---- 4) 输出自包含 TS ----
const dictConst = (name, d) => `const ${name} = ${JSON.stringify(d)};`;
const dictsBlock = [
  dictConst('D_COMPAT', D_COMPAT),
  dictConst('D_ST_PHRASES', D_ST_PHRASES_PRUNED_SEG),
  dictConst('D_ST_GEN', D_ST_GEN_PRUNED),
  dictConst('D_ST_CHARS', D_ST_CHARS_FULL),
  dictConst('D_TW_PHRASES', D_TW_PHRASES_PRUNED),
  dictConst('D_TW_VAR_PHRASES', D_TW_VAR_PHRASES_PRUNED),
  dictConst('D_TW_VARIANTS', D_TW_VARIANTS_FULL),
].join('\n');

const tsTrie = `class DictTrie {
  private map = new Map<number, DictTrie>();
  private val?: string;
  addWord(word: string, value: string): void {
    let node: DictTrie = this;
    for (const ch of word) {
      const cp = ch.codePointAt(0) as number;
      let next = node.map.get(cp);
      if (!next) { next = new DictTrie(); node.map.set(cp, next); }
      node = next;
    }
    node.val = value;
  }
  load(dict: string): void {
    for (const line of dict.split('|')) {
      const i = line.indexOf(' ');
      if (i > 0) this.addWord(line.slice(0, i), line.slice(i + 1));
    }
  }
  loadGroup(dicts: string[]): void {
    for (let i = dicts.length - 1; i >= 0; i--) this.load(dicts[i]);
  }
  private match(s: string, i: number): { end: number; value: string } | null {
    let node: DictTrie | undefined = this;
    let k = 0, v = '';
    for (let j = i; j < s.length;) {
      const cp = s.codePointAt(j) as number;
      j += cp > 0xffff ? 2 : 1;
      node = node.map.get(cp);
      if (!node) break;
      if (node.val !== undefined) { k = j; v = node.val; }
    }
    return k > 0 ? { end: k, value: v } : null;
  }
  convert(s: string): string {
    let out = '';
    for (let i = 0; i < s.length;) {
      const m = this.match(s, i);
      if (m) { out += m.value; i = m.end; }
      else { const cp = s.codePointAt(i) as number; const l = cp > 0xffff ? 2 : 1; out += s.slice(i, i + l); i += l; }
    }
    return out;
  }
  segment(s: string): string[] {
    const segs: string[] = [];
    let orig = -1;
    for (let i = 0; i < s.length;) {
      const m = this.match(s, i);
      if (m) {
        if (orig >= 0) { segs.push(s.slice(orig, i)); orig = -1; }
        segs.push(s.slice(i, m.end)); i = m.end;
      } else {
        if (orig < 0) orig = i;
        const cp = s.codePointAt(i) as number; i += cp > 0xffff ? 2 : 1;
      }
    }
    if (orig >= 0) segs.push(s.slice(orig));
    return segs;
  }
}

let built: { norm: DictTrie; seg: DictTrie; a: DictTrie; b: DictTrie } | null = null;
function build(): { norm: DictTrie; seg: DictTrie; a: DictTrie; b: DictTrie } {
  if (built) return built;
  const norm = new DictTrie(); norm.loadGroup([D_COMPAT]);
  const seg = new DictTrie(); seg.loadGroup([D_ST_PHRASES, D_ST_GEN]);
  const a = new DictTrie(); a.loadGroup([D_ST_PHRASES, D_ST_GEN, D_ST_CHARS]);
  const b = new DictTrie(); b.loadGroup([D_TW_PHRASES, D_TW_VAR_PHRASES, D_TW_VARIANTS]);
  built = { norm, seg, a, b };
  return built;
}

/** 把简体中文串转成繁體（台湾用词，OpenCC s2twp 语义）；非中文字符原样保留。 */
export function toTraditional(input: string): string {
  const s = String(input ?? '');
  if (!s) return s;
  const { norm, seg, a, b } = build();
  return seg.segment(norm.convert(s)).map((x) => b.convert(a.convert(x))).join('');
}
`;

const jsTrie = `class DictTrie {
  constructor() { this.map = new Map(); this.val = undefined; }
  addWord(word, value) {
    let node = this;
    for (const ch of word) {
      const cp = ch.codePointAt(0);
      let next = node.map.get(cp);
      if (!next) { next = new DictTrie(); node.map.set(cp, next); }
      node = next;
    }
    node.val = value;
  }
  load(dict) {
    for (const line of dict.split('|')) {
      const i = line.indexOf(' ');
      if (i > 0) this.addWord(line.slice(0, i), line.slice(i + 1));
    }
  }
  loadGroup(dicts) {
    for (let i = dicts.length - 1; i >= 0; i--) this.load(dicts[i]);
  }
  match(s, i) {
    let node = this;
    let k = 0, v = '';
    for (let j = i; j < s.length;) {
      const cp = s.codePointAt(j);
      j += cp > 0xffff ? 2 : 1;
      node = node.map.get(cp);
      if (!node) break;
      if (node.val !== undefined) { k = j; v = node.val; }
    }
    return k > 0 ? { end: k, value: v } : null;
  }
  convert(s) {
    let out = '';
    for (let i = 0; i < s.length;) {
      const m = this.match(s, i);
      if (m) { out += m.value; i = m.end; }
      else { const cp = s.codePointAt(i); const l = cp > 0xffff ? 2 : 1; out += s.slice(i, i + l); i += l; }
    }
    return out;
  }
  segment(s) {
    const segs = [];
    let orig = -1;
    for (let i = 0; i < s.length;) {
      const m = this.match(s, i);
      if (m) {
        if (orig >= 0) { segs.push(s.slice(orig, i)); orig = -1; }
        segs.push(s.slice(i, m.end)); i = m.end;
      } else {
        if (orig < 0) orig = i;
        const cp = s.codePointAt(i); i += cp > 0xffff ? 2 : 1;
      }
    }
    if (orig >= 0) segs.push(s.slice(orig));
    return segs;
  }
}

let built = null;
function build() {
  if (built) return built;
  const norm = new DictTrie(); norm.loadGroup([D_COMPAT]);
  const seg = new DictTrie(); seg.loadGroup([D_ST_PHRASES, D_ST_GEN]);
  const a = new DictTrie(); a.loadGroup([D_ST_PHRASES, D_ST_GEN, D_ST_CHARS]);
  const b = new DictTrie(); b.loadGroup([D_TW_PHRASES, D_TW_VAR_PHRASES, D_TW_VARIANTS]);
  built = { norm, seg, a, b };
  return built;
}

/** 把简体中文串转成繁體（台湾用词，OpenCC s2twp 语义）；非中文字符原样保留。 */
export function toTraditional(input) {
  const s = String(input ?? '');
  if (!s) return s;
  const { norm, seg, a, b } = build();
  return seg.segment(norm.convert(s)).map((x) => b.convert(a.convert(x))).join('');
}
`;

const tsOut = `// 简体 → 繁體（台湾正体 + 台湾用词，OpenCC s2twp）转换器。
// 词典按全站语料裁剪，算法与 opencc-js 一致（分段 + 两阶段 Trie 最长匹配）。
// 由 scripts/gen-zh-tw.mjs 离线生成（需要 npm i opencc-js），请勿手工修改。
${dictsBlock}

${tsTrie}`;
const jsOut = `// 简体 → 繁體（台湾正体 + 台湾用词，OpenCC s2twp）转换器（Node 脚本版，供 scripts/auto-translate.mjs 使用）。
// 与 src/gallery/zhTw.ts 由 scripts/gen-zh-tw.mjs 同源生成，请勿手工修改。
${dictsBlock}

${jsTrie}`;

const tsPath = path.join(repo, 'src/gallery/zhTw.ts');
const jsPath = path.join(repo, 'scripts/lib/zhTw.mjs');
fs.mkdirSync(path.dirname(jsPath), { recursive: true });
fs.writeFileSync(tsPath, tsOut, 'utf8');
fs.writeFileSync(jsPath, jsOut, 'utf8');
console.log('written', tsPath, Buffer.byteLength(tsOut), 'bytes;', jsPath, Buffer.byteLength(jsOut), 'bytes');
