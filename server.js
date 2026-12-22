// Local preview server: GET /api/preview?options=--min 5 --max 10
const http = require('http');
const minimist = require('minimist');
const JSON5 = require('json5');

function preview(text) {
    const options = minimist(text.split(' '));
    const min = Number(options.min || 1);
    const max = Number(options.max || 100);
    return { min: min, max: max, number: min + Math.floor(Math.random() * (max - min + 1)) };
}

const server = http.createServer(function (req, res) {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/api/preview') {
        res.writeHead(404);
        res.end();
        return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json5' });
    res.end(JSON5.stringify(preview(url.searchParams.get('options') || '')));
});

server.listen(3000, '127.0.0.1');
