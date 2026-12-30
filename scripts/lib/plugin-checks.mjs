import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/**
 * The DSH version this release's validation and bundle conventions were
 * checked against. `engines.dsh` is `*` (no upper bound), so this reference
 * version is informational only and must not become a compatibility gate.
 */
export const DSH_REFERENCE_VERSION = '0.4.0-rc.2';

// Build metadata (`+...`) is intentionally excluded: release tags use the
// same version string and must remain safe in Git refs and release URLs.
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const REQUIRED_README_HEADINGS = ['安装', '兼容性', '许可证'];

export function parseArgs(argv) {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith('--')) {
      positional.push(item);
      continue;
    }
    const key = item.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) throw new Error(`选项 --${key} 需要一个值`);
    options[key] = next;
    i += 1;
  }
  return { positional, options };
}

export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isSensitiveRuntimeFile(rel) {
  const base = path.posix.basename(rel);
  if (base === '.env.example') return false;
  return /^(?:\.env(?:\..+)?|\.npmrc|\.netrc|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?)$/i.test(base)
    || /\.(?:pem|key|p12|pfx|keystore)$/i.test(base);
}

export function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function normalizeRel(rel) {
  return rel.split(path.sep).join('/').replace(/^\.\//, '');
}

function isWithin(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function walkFiles(dir, base) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'dist', '.tools', '.tmp', '.dsh-test'].includes(entry.name)) continue;
    const absolute = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      files.push(...walkFiles(absolute, base));
    } else if (entry.isFile()) {
      files.push(normalizeRel(path.relative(base, absolute)));
    }
  }
  return files;
}

function globToRegExp(pattern) {
  let source = '^';
  for (const char of pattern) {
    if (char === '*') source += '[^/]*';
    else if (char === '?') source += '[^/]';
    else source += escapeRegExp(char);
  }
  return new RegExp(`${source}$`);
}

/**
 * Expand the subset of npm-style `files` patterns used by DSH bundles:
 * exact files/directories and `*` / `?` wildcards within one path segment.
 */
export function expandPackageFiles(root, patterns) {
  const allFiles = walkFiles(root, root);
  const matched = new Set();
  const missingPatterns = [];
  for (const rawPattern of patterns) {
    const pattern = normalizeRel(String(rawPattern)).replace(/\/$/, '');
    if (!pattern || pattern.startsWith('/') || pattern.split('/').includes('..')) {
      throw new Error(`package.json files 中包含不安全的路径：${rawPattern}`);
    }
    const exactPath = path.join(root, pattern);
    if (!/[?*]/.test(pattern) && fs.existsSync(exactPath)) {
      const stat = fs.lstatSync(exactPath);
      if (stat.isSymbolicLink()) throw new Error(`不允许打包符号链接：${pattern}`);
      if (stat.isDirectory()) {
        for (const file of walkFiles(exactPath, root)) matched.add(file);
      } else if (stat.isFile()) {
        matched.add(pattern);
      }
      continue;
    }
    const regex = globToRegExp(pattern);
    const hits = allFiles.filter((file) => regex.test(file));
    if (hits.length === 0) missingPatterns.push(pattern);
    for (const file of hits) matched.add(file);
  }
  return { files: [...matched].sort(), missingPatterns };
}

export function extractChangelogSection(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const heading = new RegExp(`^##\\s+\\[${escapeRegExp(version)}\\]\\s+-\\s+(\\d{4}-\\d{2}-\\d{2})\\s*$`);
  let start = -1;
  let date = '';
  for (let i = 0; i < lines.length; i += 1) {
    const match = heading.exec(lines[i]);
    if (match) {
      start = i;
      date = match[1];
      break;
    }
  }
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s+/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const body = lines.slice(start + 1, end).join('\n').trim();
  return { date, body, heading: lines[start].trim() };
}

function validDate(value) {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function checkIcon(root, iconRel, errors) {
  const iconPath = path.resolve(root, iconRel);
  if (!isWithin(root, iconPath)) {
    errors.push(`图标路径越出插件目录：${iconRel}`);
    return;
  }
  if (!fs.existsSync(iconPath) || !fs.statSync(iconPath).isFile()) {
    errors.push(`找不到图标文件：${iconRel}`);
    return;
  }
  const size = fs.statSync(iconPath).size;
  if (size > 256 * 1024) errors.push(`图标超过 256 KiB：${size} bytes`);
  if (size === 0) errors.push(`图标是空文件：${iconRel}`);
  const extension = path.extname(iconPath).toLowerCase();
  const bytes = fs.readFileSync(iconPath);
  if (extension === '.svg') {
    const text = bytes.toString('utf8');
    if (!/<svg[\s>]/i.test(text)) errors.push('SVG 图标缺少 <svg> 根元素');
    for (const pattern of [/<script\b/i, /<foreignObject\b/i, /\son[a-z]+\s*=/i, /javascript:/i, /<style\b/i]) {
      if (pattern.test(text)) errors.push(`SVG 图标包含不允许的内容：${pattern}`);
    }
    if (/<text\b/i.test(text)) errors.push('SVG 图标的文字应转为路径，不应使用 <text>');
    for (const match of text.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
      if (!match[1].startsWith('#')) errors.push('SVG 图标不应引用外部资源');
    }
  } else if (extension === '.png') {
    if (!bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) errors.push('PNG 图标文件头无效');
  } else if (extension === '.jpg' || extension === '.jpeg') {
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) errors.push('JPEG 图标文件头无效');
  } else if (extension === '.webp') {
    if (bytes.subarray(0, 4).toString('ascii') !== 'RIFF' || bytes.subarray(8, 12).toString('ascii') !== 'WEBP') errors.push('WebP 图标文件头无效');
  } else {
    errors.push(`不支持的图标格式：${extension || '(无扩展名)'}（可用 SVG、PNG、JPEG、WebP）`);
  }
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function checkPlaceholders(root, files, errors) {
  const placeholder = /__(?:PACKAGE_NAME|PLUGIN_SLUG|EN_TITLE|ZH_TITLE|EN_DESCRIPTION|ZH_DESCRIPTION|GITHUB_OWNER|DSH_RANGE|DSH_REFERENCE_VERSION|DATE|YEAR)__/;
  for (const rel of files) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;
    if (fs.statSync(abs).size > 512 * 1024) continue;
    const text = fs.readFileSync(abs, 'utf8');
    const match = placeholder.exec(text);
    if (match) errors.push(`${rel}:${lineOf(text, match.index)} 仍有未替换的模板变量 ${match[0]}`);
  }
}

/**
 * Validate one generated plugin checkout. Returns a structured result rather
 * than exiting, so build scripts and CLIs can reuse it.
 */
export async function validatePlugin({ root, tag } = {}) {
  if (!root) throw new Error('validatePlugin 需要 root');
  const errors = [];
  const notes = [];
  const pkgPath = path.join(root, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    return { ok: false, errors: ['找不到 package.json'], runtimeFiles: [], root };
  }
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  } catch (error) {
    return { ok: false, errors: [`package.json 不是有效 JSON：${error.message}`], runtimeFiles: [], root };
  }

  if (typeof pkg.name !== 'string' || !PACKAGE_NAME.test(pkg.name)) errors.push(`包名无效：${pkg.name ?? '(缺失)'}`);
  if (typeof pkg.version !== 'string' || !SEMVER.test(pkg.version)) errors.push(`版本号不是 SemVer：${pkg.version ?? '(缺失)'}`);
  if (typeof pkg.description !== 'string' || !pkg.description.trim()) errors.push('package.json 缺少 description');
  if (typeof pkg.license !== 'string' || !pkg.license.trim()) errors.push('package.json 缺少 license');
  if (pkg.type !== 'module') errors.push('package.json 的 type 必须为 "module"');
  if (!pkg.dsh || typeof pkg.dsh !== 'object' || !pkg.dsh.bundle || typeof pkg.dsh.bundle.patch !== 'string') {
    errors.push('package.json 缺少 dsh.bundle.patch');
  }
  if (!pkg.engines || typeof pkg.engines.dsh !== 'string' || !pkg.engines.dsh.trim()) {
    errors.push('package.json 必须在 engines.dsh 声明兼容的 DSH 版本范围');
  }

  const runtimeFiles = [];
  if (!Array.isArray(pkg.files) || pkg.files.length === 0) {
    errors.push('package.json 的 files 必须是非空数组');
  } else {
    try {
      const expanded = expandPackageFiles(root, pkg.files);
      runtimeFiles.push(...expanded.files);
      for (const pattern of expanded.missingPatterns) errors.push(`files 模式没有匹配任何文件：${pattern}`);
    } catch (error) {
      errors.push(error.message);
    }
  }

  const exportsField = pkg.exports && typeof pkg.exports === 'object' ? pkg.exports : {};
  const mainExport = typeof exportsField['.'] === 'string' ? normalizeRel(exportsField['.']) : null;
  const iconExport = typeof exportsField['./icon'] === 'string' ? normalizeRel(exportsField['./icon']) : null;
  if (!mainExport) errors.push('package.json exports 缺少 "." 入口');
  if (!iconExport) errors.push('package.json exports 缺少 "./icon" 入口');
  if (!Object.hasOwn(exportsField, './locale/*.json')) errors.push('package.json exports 缺少 "./locale/*.json"');

  let patchRel = null;
  if (pkg.dsh?.bundle?.patch) {
    patchRel = normalizeRel(pkg.dsh.bundle.patch);
    const patchPath = path.resolve(root, patchRel);
    if (!isWithin(root, patchPath)) {
      errors.push('dsh.bundle.patch 越出插件目录');
    } else if (!fs.existsSync(patchPath)) {
      errors.push(`找不到 bundle patch：${patchRel}`);
    } else {
      const patchText = fs.readFileSync(patchPath, 'utf8');
      if (!/^\s*-\s*insert:/m.test(patchText)) errors.push(`${patchRel} 缺少 insert 声明`);
      if (typeof pkg.name === 'string' && !patchText.includes(pkg.name)) errors.push(`${patchRel} 没有引用包名 ${pkg.name}`);
    }
  }

  const requiredRuntime = new Set([mainExport, patchRel, iconExport, 'locale/en.json', 'locale/zh.json'].filter(Boolean));
  for (const rel of requiredRuntime) {
    if (!runtimeFiles.includes(rel)) errors.push(`package.json 的 files 未覆盖必要文件：${rel}`);
  }
  for (const rel of runtimeFiles) {
    const absolute = path.join(root, rel);
    if (!isWithin(root, path.resolve(absolute))) errors.push(`运行文件路径越界：${rel}`);
    else if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) errors.push(`运行文件不存在：${rel}`);
    if (isSensitiveRuntimeFile(rel)) errors.push(`运行文件疑似包含秘密，不应打包：${rel}`);
  }
  if (mainExport) {
    const mainPath = path.resolve(root, mainExport);
    if (!fs.existsSync(mainPath)) errors.push(`入口文件不存在：${mainExport}`);
  }

  let en = null;
  let zh = null;
  for (const locale of ['en', 'zh']) {
    const rel = `locale/${locale}.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) {
      errors.push(`缺少 locale/${locale}.json`);
      continue;
    }
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(abs, 'utf8'));
    } catch (error) {
      errors.push(`${rel} 不是有效 JSON：${error.message}`);
      continue;
    }
    if (!parsed.meta || typeof parsed.meta.title !== 'string' || !parsed.meta.title.trim()) errors.push(`${rel} 缺少非空的 meta.title`);
    if (!parsed.meta || typeof parsed.meta.description !== 'string' || !parsed.meta.description.trim()) errors.push(`${rel} 缺少非空的 meta.description`);
    if (parsed.meta && typeof parsed.meta.title === 'string' && locale === 'en') {
      const titleCaseWords = parsed.meta.title.trim().split(/\s+/).slice(1).filter((word) => /^[A-Z][a-z]+$/.test(word));
      if (titleCaseWords.length > 0) notes.push(`${rel} 的英文标题建议使用 sentence case（除专有名词外仅首词首字母大写）`);
    }
    if (parsed.meta?.detail !== undefined) {
      if (typeof parsed.meta.detail !== 'string' || !/\.md$/i.test(parsed.meta.detail)) {
        errors.push(`${rel} 的 meta.detail 必须是指向 .md 的路径`);
      } else {
        const detailRel = normalizeRel(parsed.meta.detail);
        const detailPath = path.resolve(root, detailRel);
        if (!isWithin(root, detailPath) || !fs.existsSync(detailPath)) errors.push(`${rel} 声明的详情文档不存在：${parsed.meta.detail}`);
        if (!runtimeFiles.includes(detailRel)) errors.push(`meta.detail 声明的文件未包含在 package.json files 中：${detailRel}`);
      }
    }
    if (locale === 'en') en = parsed;
    else zh = parsed;
  }

  if (iconExport) checkIcon(root, iconExport, errors);

  const readmePath = path.join(root, 'README.md');
  let readme = '';
  if (!fs.existsSync(readmePath)) {
    errors.push('缺少 README.md');
  } else {
    readme = fs.readFileSync(readmePath, 'utf8');
    const headings = [...readme.matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map((match) => match[1]);
    for (const required of REQUIRED_README_HEADINGS) {
      if (!headings.some((heading) => heading.includes(required))) errors.push(`README.md 缺少包含“${required}”的章节标题`);
    }
    if (typeof pkg.version === 'string' && !readme.includes(`v${pkg.version}`)) errors.push(`README.md 尚未引用当前版本 v${pkg.version}，请同步版本与安装包名称`);
  }

  const changelogPath = path.join(root, 'CHANGELOG.md');
  let changelogSection = null;
  if (!fs.existsSync(changelogPath)) {
    errors.push('缺少 CHANGELOG.md');
  } else {
    const changelog = fs.readFileSync(changelogPath, 'utf8');
    changelogSection = typeof pkg.version === 'string' ? extractChangelogSection(changelog, pkg.version) : null;
    if (!changelogSection) {
      errors.push(`CHANGELOG.md 缺少当前版本小节：## [${pkg.version}] - YYYY-MM-DD`);
    } else if (!validDate(changelogSection.date)) {
      errors.push(`CHANGELOG.md 中 ${pkg.version} 的日期无效：${changelogSection.date}`);
    } else if (!changelogSection.body) {
      errors.push(`CHANGELOG.md 中 ${pkg.version} 的小节为空`);
    }
  }

  const licensePath = path.join(root, 'LICENSE');
  if (!fs.existsSync(licensePath) || fs.statSync(licensePath).size < 20) errors.push('缺少有效的 LICENSE');

  if (tag !== undefined) {
    if (!/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(tag)) errors.push(`发布标签格式应为 vX.Y.Z：${tag}`);
    else if (tag !== `v${pkg.version}`) errors.push(`标签 ${tag} 与 package.json 版本 ${pkg.version} 不一致（应为 v${pkg.version}）`);
  }

  const placeholderTargets = [
    'package.json',
    'README.md',
    'CHANGELOG.md',
    'LICENSE',
    ...runtimeFiles,
    '.github/workflows/validate.yml',
    '.github/workflows/release.yml',
  ];
  checkPlaceholders(root, [...new Set(placeholderTargets)], errors);

  if (mainExport) {
    const mainPath = path.resolve(root, mainExport);
    if (fs.existsSync(mainPath)) {
      const checked = spawnSync(process.execPath, ['--check', mainPath], { encoding: 'utf8' });
      if (checked.status !== 0) errors.push(`入口语法检查失败：\n${checked.stderr || checked.stdout}`);
      if (!errors.some((item) => item.startsWith('入口语法检查失败'))) {
        try {
          const imported = await import(`${pathToFileURL(mainPath).href}?validate=${Date.now()}`);
          const hasApply = typeof imported.apply === 'function';
          const hasDefault = imported.default !== undefined && (typeof imported.default === 'function' || (typeof imported.default === 'object' && imported.default !== null));
          if (!hasApply && !hasDefault) errors.push('入口必须导出 apply(ctx, config) 函数，或导出默认服务类/对象');
        } catch (error) {
          errors.push(`入口模块无法加载：${error.stack || error.message}`);
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    notes,
    root,
    pkg,
    en,
    zh,
    readme,
    changelogSection,
    runtimeFiles: [...new Set(runtimeFiles)].sort(),
    tag: pkg.version ? `v${pkg.version}` : null,
  };
}

export function printValidation(result) {
  if (result.errors.length > 0) {
    console.error(`插件校验失败（${result.errors.length} 项）：`);
    for (const error of result.errors) console.error(`  ✗ ${error}`);
  }
  for (const note of result.notes ?? []) console.log(`  · 提示：${note}`);
  if (!result.ok) return 1;
  const pkg = result.pkg;
  console.log(`✓ 插件校验通过：${pkg.name} v${pkg.version}`);
  console.log(`  DSH 兼容范围：${pkg.engines.dsh}${pkg.engines.dsh === '*' ? '（不限制 DSH 版本）' : ''}（发布校验参考 DSH ${DSH_REFERENCE_VERSION}）`);
  console.log(`  运行文件：${result.runtimeFiles.length} 个 → ${result.runtimeFiles.join(', ')}`);
  console.log(`  界面标题：${result.en.meta.title} / ${result.zh.meta.title}`);
  return 0;
}
