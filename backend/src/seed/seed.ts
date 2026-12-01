export async function runSeed(_clean = false) {
  console.warn('[Seed] Seed operations are disabled. This installation uses live database records only.');
  return;
}

if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  runSeed(true).then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
  });
}