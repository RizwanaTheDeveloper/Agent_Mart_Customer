// Checks which services the app wakes when it opens. Run from frontend/: npm run test:warm-targets
const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => import('../buyer/src/warm-targets.ts');

test('wakes the account service and the Seller service on their health addresses', async () => {
  const { warmTargets } = await load();
  assert.deepEqual(warmTargets({ auth: 'https://agent-mart-customer1.onrender.com/api/v1', api: 'https://agentmart-seller.onrender.com', seller: 'https://agentmart-seller.onrender.com' }),
    ['https://agent-mart-customer1.onrender.com/api/v1/health', 'https://agentmart-seller.onrender.com/api/health']);
});

test('a trailing slash or spaces in the setting do not break the address', async () => {
  const { warmTargets } = await load();
  assert.deepEqual(warmTargets({ auth: ' https://a.example.com/api/v1/ ', seller: 'https://s.example.com/' }), ['https://a.example.com/api/v1/health', 'https://s.example.com/api/health']);
});

test('local development servers and plain http addresses are never contacted', async () => {
  const { warmTargets } = await load();
  assert.deepEqual(warmTargets({ auth: 'http://localhost:4000/api/v1', api: 'http://192.168.1.5:5173', seller: 'http://localhost:5173' }), []);
});

test('missing or invalid settings are ignored without an error', async () => {
  const { warmTargets } = await load();
  assert.deepEqual(warmTargets({}), []);
  assert.deepEqual(warmTargets({ auth: '', api: undefined, seller: 'not a url' }), []);
  assert.deepEqual(warmTargets({ seller: 'https://s.example.com' }), ['https://s.example.com/api/health']);
});

test('the same host is only woken once', async () => {
  const { warmTargets } = await load();
  assert.equal(warmTargets({ api: 'https://s.example.com', seller: 'https://s.example.com/' }).length, 1);
});
