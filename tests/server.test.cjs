const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { request } = require('node:http');
const { startServer } = require('../server.cjs');

async function withServer(check) {
  const server = startServer(0);
  try {
    await once(server, 'listening');
    const { address: host, port } = server.address();
    assert.equal(host, '127.0.0.1');
    await check(async (path, method = 'GET', headers = {}) => {
      const req = request({ host, port, path, method, headers, agent: false });
      const response = once(req, 'response');
      req.end();
      const [res] = await response;
      const chunks = [];
      for await (const data of res) chunks.push(data);
      return { status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) };
    });
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('player and spectator URLs load the same entry page', () => withServer(async get => {
  const home = await get('/');
  assert.equal(home.status, 200);
  assert.equal(home.headers['content-type'], 'text/html; charset=utf-8');
  assert.ok(home.body.length);
  for (const path of ['/index.html', '/?board=1', '/index.html?board=1']) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.deepEqual(response.body, home.body, path);
  }
}));

test('game resources support GET and bodyless HEAD with the same metadata', () => withServer(async get => {
  const assets = [
    ['mark.svg', 'image/svg+xml'],
    ['style.css', 'text/css; charset=utf-8'],
    ['board.css', 'text/css; charset=utf-8'],
    ...['app', 'sfx', 'board', 'league', 'race', 'clipboard', 'effects']
      .map(name => [name + '.js', 'text/javascript; charset=utf-8']),
    ['assets/car.png', 'image/png'],
    ['assets/coast.png', 'image/png']
  ];
  for (const [file, type] of assets) {
    const response = await get('/' + file);
    assert.equal(response.status, 200, file);
    assert.equal(response.headers['content-type'], type, file);
    assert.ok(response.body.length, file);
    const head = await get('/' + file, 'HEAD');
    assert.equal(head.status, 200, file);
    assert.equal(head.headers['content-type'], type, file);
    assert.equal(Number(head.headers['content-length']), response.body.length, file);
    assert.equal(head.body.length, 0, file);
  }
}));

test('the preview denies non-game routes, other methods and foreign hosts', () => withServer(async get => {
  for (const route of ['/assets/', '/README.md', '/server.cjs', '/tests/server.test.cjs',
    '/inspection-profile.xml', '/../index.html', '/%2e%2e/index.html', '/arcade.js', '/assets/fan.png']) {
    assert.equal((await get(route)).status, 404, route);
  }
  for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) {
    assert.equal((await get('/race.js', method)).status, 404, method);
  }
  assert.equal((await get('/race.js', 'GET', { Host: 'example.org' })).status, 404);
  assert.equal((await get('/race.js', 'HEAD', { Host: '127.0.0.1:0' })).status, 404);
}));
