// Friendly check before `npm start`: the app needs Node 20 or newer.
const major = Number(process.versions.node.split('.')[0]);
if (major < 20) {
  console.error(`\nNode ${process.versions.node} is too old. Rail Widget needs Node 20 or newer.`);
  console.error('Install it with:  brew install node   (or from https://nodejs.org)\n');
  process.exit(1);
}
if (process.platform !== 'darwin' && process.platform !== 'win32') {
  console.warn('\nNote: Rail Widget is built for macOS and Windows. On other systems the window may behave differently.\n');
}
