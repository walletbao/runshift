// Local preview only. Static hosts can serve these same files without Node.
const { createServer } = require('node:http');
const { readFile } = require('node:fs');
const path = require('node:path');

const host = '127.0.0.1';
const files = new Map([
  ['/index.html', 'text/html; charset=utf-8'],
  ['/mark.svg', 'image/svg+xml'],
  ['/style.css', 'text/css; charset=utf-8'],
  ['/board.css', 'text/css; charset=utf-8'],
  ...['app', 'sfx', 'board', 'league', 'race', 'clipboard', 'effects']
    .map(name => ['/' + name + '.js', 'text/javascript; charset=utf-8']),
  ['/assets/car.png', 'image/png'],
  ['/assets/coast.png', 'image/png']
]);

function startServer(port = 47921) {
  const server = createServer((req, res) => {
    const route = req.url.split('?')[0];
    const file = route === '/' ? '/index.html' : route;
    if (!['GET', 'HEAD'].includes(req.method) || !files.has(file) ||
        req.headers.host !== host + ':' + server.address().port) {
      res.writeHead(404).end();
      return;
    }
    readFile(path.join(__dirname, file), (err, data) => {
      if (err) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        'Content-Type': files.get(file),
        'Content-Length': data.length,
        'Cache-Control': 'no-cache'
      });
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  });
  return server.listen(port, host);
}

module.exports = { startServer };

if (require.main === module) {
  const server = startServer();
  server.on('error', err => {
    console.error('RUNSHIFT: ' + err.message);
    process.exitCode = 1;
  });
  server.on('listening', () => {
    console.log('RUNSHIFT http://' + host + ':' + server.address().port + '/  (Ctrl+C to stop)');
  });
}
