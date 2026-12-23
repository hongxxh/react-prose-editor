// 构建 demo 并发布到远端 gh-pages 分支（用于 GitHub Pages 在线演示）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args, cwd = root, capture = false) => {
  const out = execFileSync(cmd, args, {
    cwd,
    stdio: capture ? 'pipe' : 'inherit',
    encoding: capture ? 'utf8' : undefined,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  return capture ? String(out) : '';
};

console.log('1. Building demo...');
run('npm', ['run', 'build:demo']);

const distDir = path.join(root, 'demo-dist');
const originUrl = run('git', ['remote', 'get-url', 'origin'], root, true).trim();
const userName = run('git', ['config', 'user.name'], root, true).trim() || 'github-actions';
const userEmail = run('git', ['config', 'user.email'], root, true).trim() || 'github-actions@users.noreply.github.com';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-pages-'));
try {
  fs.cpSync(distDir, tmpDir, { recursive: true });
  // 跳过 GitHub Pages 的 Jekyll 处理
  fs.writeFileSync(path.join(tmpDir, '.nojekyll'), '');

  run('git', ['init', '-b', 'gh-pages'], tmpDir);
  run('git', ['add', '-A'], tmpDir);
  run(
    'git',
    [
      '-c', `user.name=${userName}`,
      '-c', `user.email=${userEmail}`,
      'commit',
      '-m',
      `deploy demo: ${new Date().toISOString()}`,
    ],
    tmpDir
  );
  run('git', ['remote', 'add', 'origin', originUrl], tmpDir);

  console.log(`2. Pushing to ${originUrl} gh-pages branch...`);
  run('git', ['push', '--force', 'origin', 'gh-pages'], tmpDir);
  console.log('Done. Demo will be served via GitHub Pages once gh-pages source is enabled in repo Settings.');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
