const assert = require('node:assert/strict');
const { MAX_UPLOAD_BYTES } = require('../../lib/avatars');
const { describeHttp, Client, location, createUser } = require('../http-helper');

async function signedIn() {
  const client = new Client();
  await client.enterSite();
  return client;
}

describeHttp('avatar uploads', (it) => {
  it('stores a multipart PNG upload via memoryStorage and serves the exact bytes', async () => {
    const client = await signedIn();
    const user = await createUser({ name: 'Ada Avatar' });
    const payload = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02, 0x03]);
    const body = new FormData();
    body.append('avatar', new Blob([payload], { type: 'image/png' }), 'ada.png');

    const uploaded = await client.request('POST', `/u/${user.id}/avatar`, { body });
    assert.equal(uploaded.status, 302);
    assert.equal(location(uploaded), `/u/${user.id}/preferences?flash=Profile%20picture%20updated`);

    const served = await client.get(`/avatars/${user.id}`);
    assert.equal(served.status, 200);
    assert.equal(served.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), payload);
  });

  it('redirects with a size error when an uploaded avatar exceeds MAX_UPLOAD_BYTES', async () => {
    const client = await signedIn();
    const user = await createUser({ name: 'Big Upload' });
    const body = new FormData();
    body.append('avatar', new Blob([Buffer.alloc(MAX_UPLOAD_BYTES + 1)], { type: 'image/png' }), 'huge.png');

    const uploaded = await client.request('POST', `/u/${user.id}/avatar`, { body });
    assert.equal(uploaded.status, 302);
    assert.equal(
      location(uploaded),
      `/u/${user.id}/preferences?error=Images%20must%20be%202%20MB%20or%20smaller.`
    );
  });

  it('redirects with an upload error instead of 500 on an unexpected file field', async () => {
    const client = await signedIn();
    const user = await createUser({ name: 'Bad Field' });
    const body = new FormData();
    body.append('wrong_field', new Blob(['x'], { type: 'image/png' }), 'secret-name.png');

    const uploaded = await client.request('POST', `/u/${user.id}/avatar`, { body });
    assert.equal(uploaded.status, 302);
    assert.equal(
      location(uploaded),
      `/u/${user.id}/preferences?error=Could%20not%20process%20the%20uploaded%20image.`
    );
  });
});
