const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../buyer/src/seller/config.ts'), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
function config({ dev = false, url, platform = 'android', host = '192.168.1.10:8081' } = {}) {
  const exports = {};
  vm.runInNewContext(code, {
    exports, URL, __DEV__: dev,
    process: { env: { EXPO_PUBLIC_SELLER_URL: url } },
    require: name => {
      if (name === 'expo-constants') return { expoConfig: { hostUri: host } };
      if (name === 'react-native') return { Platform: { OS: platform } };
      throw Error('Unexpected import: ' + name);
    },
  });
  return exports;
}

test('an unconfigured release has no seller destination instead of opening a private site', () => {
  const release = config();
  assert.equal(release.hostedSellerUrl, '');
  assert.equal(release.sellerAddress().url, '');
  assert.equal(release.sellerPreviewAddress(true).url, '');
});

test('a configured release opens the supplied seller website and preserves demo mode', () => {
  const release = config({ url: 'https://seller.example.com' });
  assert.equal(release.sellerAddress().url, 'https://seller.example.com/');
  assert.equal(release.sellerAddress().local, false);
  assert.equal(release.sellerPreviewAddress(true).url, 'https://seller.example.com/?demo=1');
});

test('phone development continues to use the computer LAN host', () => {
  const address = config({ dev: true }).sellerAddress();
  assert.equal(address.url, 'http://192.168.1.10:5173');
  assert.equal(address.local, true);
});

test('an unsupported configured URL cannot become a seller destination', () => {
  assert.throws(() => config({ url: 'javascript:alert(1)' }).sellerAddress(), /HTTP or HTTPS/);
});
