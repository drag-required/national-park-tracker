#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = new Set(process.argv.slice(2));
const stagedOnly = args.has('--staged');

const FORBIDDEN_FILE_PATTERNS = [
  /^\.env$/i,
  /^\.env\.(?!example$).+/i,
  /\.(db|db-wal|db-shm|sqlite|sqlite3|sqlite-wal|sqlite-shm)$/i,
  /\.(pem|key|p12|pfx)$/i,
  /^(id_rsa|id_ed25519)$/i,
];

const ALLOWLIST_PATHS = [
  /^scripts\/check-secrets\.mjs$/,
  /^\.gitleaks\.toml$/,
  /^\.env\.example$/,
];

const TEST_FIXTURE_ALLOWLIST = [
  /^playwright\.config\.ts$/,
  /^e2e\//,
  /\.test\.tsx?$/,
  /\.spec\.tsx?$/,
];

const SECRET_RULES = [
  {
    name: 'AWS Access Key ID',
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    name: 'GitHub Token',
    regex: /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
  },
  {
    name: 'Google API Key',
    regex: /\bAIza[0-9A-Za-z\-_]{35}\b/g,
  },
  {
    name: 'OpenAI / Anthropic / Stripe Token',
    regex: /\b(?:sk-[A-Za-z0-9\-_]{20,}|sk_live_[A-Za-z0-9]{16,}|pk_live_[A-Za-z0-9]{16,})\b/g,
  },
  {
    name: 'Slack Token',
    regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
  },
  {
    name: 'Private Key Header',
    regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/g,
  },
  {
    name: 'Local Home Directory Path',
    regex: /(?:C:\\Users\\|\/Users\/|\/home\/)[A-Za-z0-9._-]+/g,
  },
  {
    name: 'Tailscale Tailnet Hostname',
    regex: /\b[a-zA-Z0-9-]+\.[a-zA-Z0-9-]+\.ts\.net\b/g,
  },
  {
    name: 'Hardcoded App Secret',
    regex: /(?:ADMIN_PASSWORD|SESSION_SECRET)\s*[:=]\s*["']?([A-Za-z0-9!@#$%^&*()_+\-=.]{4,})["']?/g,
    skipInTestFixtures: true,
  },
  {
    name: 'Personal Email Address',
    regex: /\b[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com\b|example\.com\b|example\.org\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    skipInTestFixtures: true,
  },
];

function runGit(gitArgs) {
  return execFileSync('git', gitArgs, { encoding: 'utf8' }).trim();
}

function getTargetFiles() {
  if (stagedOnly) {
    const out = runGit(['diff', '--cached', '--name-only', '--diff-filter=ACMR']);
    return out ? out.split(/\r?\n/).filter(Boolean) : [];
  }
  const tracked = runGit(['ls-files']);
  const untracked = runGit(['ls-files', '--others', '--exclude-standard']);
  const combined = new Set([
    ...(tracked ? tracked.split(/\r?\n/).filter(Boolean) : []),
    ...(untracked ? untracked.split(/\r?\n/).filter(Boolean) : []),
  ]);
  return [...combined];
}

function readTargetContent(relPath) {
  if (stagedOnly) {
    try {
      return execFileSync('git', ['show', `:${relPath}`], { encoding: 'utf8' });
    } catch {
      return null;
    }
  }
  const absPath = path.resolve(process.cwd(), relPath);
  if (!fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
    return null;
  }
  return fs.readFileSync(absPath, 'utf8');
}

function isBinary(content) {
  return content.includes('\u0000');
}

const findings = [];

if (stagedOnly) {
  try {
    const email = runGit(['config', 'user.email']);
    if (!email.endsWith('@users.noreply.github.com')) {
      findings.push({
        file: '.git/config',
        rule: 'Git Author Email Privacy',
        detail: `Expected repo-local user.email ending with @users.noreply.github.com, found "${email}"`,
      });
    }
  } catch {
    findings.push({
      file: '.git/config',
      rule: 'Git Author Email Privacy',
      detail: 'git config user.email is not set locally',
    });
  }
}

const files = getTargetFiles();

for (const rawFile of files) {
  const relPath = rawFile.replace(/\\/g, '/');
  const baseName = path.posix.basename(relPath);

  for (const pattern of FORBIDDEN_FILE_PATTERNS) {
    if (pattern.test(baseName) || pattern.test(relPath)) {
      findings.push({
        file: relPath,
        rule: 'Forbidden Sensitive File',
        detail: `File "${relPath}" must never be committed`,
      });
    }
  }

  if (ALLOWLIST_PATHS.some((re) => re.test(relPath))) {
    continue;
  }

  const content = readTargetContent(relPath);
  if (content === null || isBinary(content)) {
    continue;
  }

  const isTestFixture = TEST_FIXTURE_ALLOWLIST.some((re) => re.test(relPath));
  const lines = content.split(/\r?\n/);

  for (const rule of SECRET_RULES) {
    if (rule.skipInTestFixtures && isTestFixture) {
      continue;
    }
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      rule.regex.lastIndex = 0;
      const match = rule.regex.exec(line);
      if (match) {
        if (rule.name === 'Personal Email Address' && relPath === '.github/workflows/ci.yml') {
          continue;
        }
        findings.push({
          file: `${relPath}:${i + 1}`,
          rule: rule.name,
          detail: 'Matched forbidden secret or PII pattern',
        });
      }
    }
  }
}

if (findings.length > 0) {
  console.error('\n[secrets-check] FAILED! Potential secret or PII detected:\n');
  for (const f of findings) {
    console.error(`  - [${f.rule}] ${f.file}: ${f.detail}`);
  }
  console.error('\nFix or unstage the flagged items before committing.\n');
  process.exit(1);
}

console.log(`[secrets-check] Passed (${files.length} files scanned, mode=${stagedOnly ? 'staged' : 'workspace'}).`);
