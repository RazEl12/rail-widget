// electron-builder afterPack hook (macOS): sign the app ad hoc ("-") before the DMG / ZIP is made.
// Without any signature, macOS on Apple silicon reports a downloaded app as "damaged".
// An ad-hoc signature is not an Apple Developer ID, so macOS still asks once before the first launch
// (see the README), but the app is no longer "damaged".
const { execFileSync } = require('node:child_process');
const path = require('node:path');

exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  console.log(`  • ad-hoc signing ${app}`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', app], { stdio: 'inherit' });
};
