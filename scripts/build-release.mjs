#!/usr/bin/env node
/**
 * Build the permanent GitHub Release attachments for one plugin version.
 * Uses only Node.js built-ins plus the `zip` executable available on macOS and
 * GitHub-hosted Ubuntu runners. No npm dependencies are installed or run.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DSH_REFERENCE_VERSION,
  parseArgs,
  printValidation,
  validatePlugin,
} from './lib/plugin-checks.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { options } = parseArgs(process.argv.slice(2));
const outBase = path.resolve(root, typeof options.out === 'string' ? options.out : 'dist');
if (outBase === root || !outBase.startsWith(`${root}${path.sep}`) && !path.isAbsolute(String(options.out ?? ''))) {
  console.error('拒绝输出到插件仓库根目录，请使用 --out <子目录或绝对路径>。');
  process.exit(1);
}

function fail(message, code = 1) {
  console.error(`✗ ${message}`);
  process.exit(code);
}

function run(command, args, runOptions = {}) {
  return spawnSync(command, args, { encoding: 'utf8', ...runOptions });
}

function sha256(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function repoSlugFromPackage(pkg) {
  const fromEnv = process.env.GITHUB_REPOSITORY;
  if (fromEnv && /^[^/\s]+\/[^/\s]+$/.test(fromEnv)) return fromEnv;
  const raw = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  if (typeof raw !== 'string') return null;
  const match = /github\.com[/:]([^/\s]+)\/([^/\s#]+?)(?:\.git)?(?:#.*)?$/.exec(raw);
  return match ? `${match[1]}/${match[2]}` : null;
}

const envTag = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : undefined;
const expectedTag = typeof options.tag === 'string' ? options.tag : envTag;
const result = await validatePlugin({ root, tag: expectedTag });
if (!result.ok) {
  printValidation(result);
  process.exit(1);
}
printValidation(result);

const pkg = result.pkg;
const tag = `v${pkg.version}`;
if (expectedTag && expectedTag !== tag) fail(`标签不一致：传入 ${expectedTag}，包版本要求 ${tag}`);

const commitRun = run('git', ['rev-parse', 'HEAD'], { cwd: root });
if (commitRun.status !== 0) fail('无法读取 git 提交号。请确认这是 Git 仓库且已有至少一次提交，然后在提交后的版本上构建。');
const commit = commitRun.stdout.trim();
if (!/^[0-9a-f]{40}$/.test(commit)) fail(`Unexpected git commit id: ${commit}`);

const repoSlug = repoSlugFromPackage(pkg);
if (!repoSlug) fail('无法从 package.json 的 repository 字段或 GITHUB_REPOSITORY 确定 GitHub 仓库。');
const repositoryUrl = `https://github.com/${repoSlug}`;
const archiveRoot = pkg.name.split('/').pop();
if (!/^[a-z0-9][a-z0-9._-]*$/.test(archiveRoot)) fail(`包名不适合作为归档目录：${pkg.name}`);

const releaseDir = path.join(outBase, 'release');
const stagingBase = path.join(outBase, '.staging');
const stageDir = path.join(stagingBase, archiveRoot);
fs.rmSync(releaseDir, { recursive: true, force: true });
fs.rmSync(stagingBase, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });
fs.mkdirSync(releaseDir, { recursive: true });

const archiveInputs = [...new Set([...result.runtimeFiles, 'README.md', 'CHANGELOG.md', 'LICENSE', 'package.json'])].sort();
for (const rel of archiveInputs) {
  const source = path.join(root, rel);
  const target = path.join(stageDir, rel);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) fail(`打包输入缺失：${rel}`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}

const archiveName = `${archiveRoot}-${tag}.zip`;
const archivePath = path.join(releaseDir, archiveName);
const zipRun = run('zip', ['-q', '-r', '-X', archivePath, archiveRoot], { cwd: stagingBase });
if (zipRun.error?.code === 'ENOENT') fail('找不到 zip 命令。请安装 zip，或在 GitHub Actions 的 ubuntu-latest 上构建。');
if (zipRun.status !== 0) fail(`zip 打包失败：${zipRun.stderr || zipRun.stdout}`);
fs.rmSync(stagingBase, { recursive: true, force: true });
if (!fs.existsSync(archivePath)) fail('zip 命令结束但归档没有生成。');

for (const name of ['README.md', 'CHANGELOG.md', 'LICENSE']) {
  fs.copyFileSync(path.join(root, name), path.join(releaseDir, name));
}

const title = result.en.meta.title;
const description = result.zh.meta.description;
const releaseTitle = `${title} ${tag}`;
const dshRange = typeof pkg.engines?.dsh === 'string' ? pkg.engines.dsh.trim() : '';
const dshCompatNote = dshRange === '*' || dshRange === '>=0.0.0' || dshRange === '>=0.0.0-0'
  ? `- DSH 兼容范围：\`${dshRange}\`（不限制 DSH 版本，不再因客户端版本升级被拒绝；发布校验参考 DSH \`${DSH_REFERENCE_VERSION}\`）。`
  : `- DSH 兼容范围：\`${dshRange || '未声明'}\`（发布规范参考 DSH \`${DSH_REFERENCE_VERSION}\`）。`;
const releaseNotes = [
  `# ${releaseTitle}`,
  '',
  description,
  '',
  '## 本次版本',
  '',
  result.changelogSection.body,
  '',
  '## 安装包',
  '',
  `- 归档：\`${archiveName}\``,
  `- 解压后的 \`${archiveRoot}/\` 目录包含 DSH bundle 运行文件、\`README.md\`、\`CHANGELOG.md\`、\`LICENSE\` 与 \`package.json\`。`,
  dshCompatNote,
  `- 安装：下载并校验附件后解压，在 DSH 的 **Plugins → Add plugin** 中选择 \`${archiveRoot}/\` 目录。`,
  '',
  '## 版本快照与校验',
  '',
  `- 源码仓库：${repositoryUrl}`,
  `- 标签：\`${tag}\`，提交：\`${commit}\``,
  `- 校验：\`shasum -a 256 -c SHA256SUMS.txt\`（Linux 也可用 \`sha256sum -c SHA256SUMS.txt\`）。`,
  '- 随本版本保存的文档：`README.md`、`CHANGELOG.md`、`LICENSE`、`RELEASE_NOTES.md`、`release-manifest.json` 与 `SHA256SUMS.txt`。',
  '',
].join('\n');
fs.writeFileSync(path.join(releaseDir, 'RELEASE_NOTES.md'), releaseNotes);
fs.writeFileSync(path.join(outBase, 'release-title.txt'), `${releaseTitle}\n`);

const archiveBytes = fs.readFileSync(archivePath);
const manifest = {
  schemaVersion: 1,
  package: {
    name: pkg.name,
    title,
    version: pkg.version,
    description: pkg.description,
    license: pkg.license,
  },
  compatibility: {
    engines: pkg.engines,
    referenceDshVersion: DSH_REFERENCE_VERSION,
  },
  source: {
    repository: repositoryUrl,
    commit,
    tag,
  },
  archive: {
    file: archiveName,
    format: 'zip',
    root: `${archiveRoot}/`,
    bytes: archiveBytes.length,
    sha256: crypto.createHash('sha256').update(archiveBytes).digest('hex'),
    files: archiveInputs,
  },
  builtAt: process.env.SOURCE_DATE_EPOCH ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000).toISOString() : new Date().toISOString(),
  builder: {
    name: 'dsh-plugin-workbench',
    templateVersion: 1,
  },
};
fs.writeFileSync(path.join(releaseDir, 'release-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

const checksumTargets = [
  archiveName,
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  'RELEASE_NOTES.md',
  'release-manifest.json',
].sort();
const checksumLines = checksumTargets.map((name) => `${sha256(path.join(releaseDir, name))}  ${name}`);
fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS.txt'), `${checksumLines.join('\n')}\n`);

console.log(`✓ 已生成 ${tag} 的发布附件 → ${path.relative(root, releaseDir) || '.'}`);
for (const name of fs.readdirSync(releaseDir).sort()) {
  const stat = fs.statSync(path.join(releaseDir, name));
  console.log(`  ${name} (${stat.size} bytes)`);
}
