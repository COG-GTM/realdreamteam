// GHSA-jqcg-44mw-7w3h: an IPv4-mapped trust subnet with a short prefix used to
// match every IPv4 peer, letting any client choose its own req.ip.
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

async function clientIp(t, trustProxy) {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.get('/', (req, res) => res.send(req.ip));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/`, {
    headers: { 'x-forwarded-for': '203.0.113.7' }
  });
  return response.text();
}

test('a short-prefix IPv4-mapped trust subnet does not trust unrelated peers', async (t) => {
  assert.equal(await clientIp(t, '::ffff:10.0.0.0/8'), '127.0.0.1');
});

test('a correct IPv4-mapped trust subnet still trusts its own peers', async (t) => {
  assert.equal(await clientIp(t, '::ffff:127.0.0.0/104'), '203.0.113.7');
});

test('the one-hop setting used by the app still reads the last forwarded address', async (t) => {
  assert.equal(await clientIp(t, 1), '203.0.113.7');
});
