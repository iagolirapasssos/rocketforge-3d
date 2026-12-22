// electron-builder afterPack hook: gives the macOS app an ad-hoc signature.
// Without any signature, Apple Silicon Macs refuse to open the app ("damaged").
// An ad-hoc signature is not a Developer ID: macOS still asks the user to confirm the first time.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
};
