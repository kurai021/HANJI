import { readFileSync } from 'node:fs';

const canonicalVersion = JSON.parse(
  readFileSync('package.json', 'utf8'),
).version;
const packageLock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const tauriConfig = JSON.parse(
  readFileSync('src-tauri/tauri.conf.json', 'utf8'),
);
const cargoToml = readFileSync('src-tauri/Cargo.toml', 'utf8');
const cargoLock = readFileSync('src-tauri/Cargo.lock', 'utf8');

const cargoVersion = cargoToml.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
const cargoLockVersion = cargoLock.match(
  /name = "hanji"\nversion = "([^"]+)"/,
)?.[1];

const versions = new Map([
  ['package.json', canonicalVersion],
  ['package-lock.json', packageLock.version],
  ['package-lock.json packages[""]', packageLock.packages?.['']?.version],
  ['src-tauri/Cargo.toml', cargoVersion],
  ['src-tauri/tauri.conf.json', tauriConfig.version],
  ['src-tauri/Cargo.lock (hanji)', cargoLockVersion],
]);

const mismatches = [...versions].filter(
  ([, version]) => version !== canonicalVersion,
);

if (!/^\d{2}\.\d{2}(?:\.\d+)?$/.test(canonicalVersion)) {
  console.error(
    `Invalid HANJI version "${canonicalVersion}"; expected YY.MM or YY.MM.patch.`,
  );
  process.exit(1);
}

if (mismatches.length > 0) {
  console.error(`Version mismatch; canonical version is ${canonicalVersion}:`);
  for (const [file, version] of mismatches) {
    console.error(`  ${file}: ${version ?? 'missing'}`);
  }
  process.exit(1);
}

console.log(`HANJI ${canonicalVersion}: version metadata is consistent.`);
