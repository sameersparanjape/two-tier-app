// Local preview server: GET /api/preview?options=--min 5 --max 10
//                       GET /api/settings?page.size=5&page.sort=name
//
// INTENTIONALLY VULNERABLE, for testing the remediation platform. Do not deploy.
// - json5 2.2.1 (CVE-2022-46175): the flaw is in parse, which this server never calls.
// - flat 4.1.0, brought in by array-unflatten: a name that starts with __proto__ changes every
//   object of the program (CVE-2020-36632), and /api/settings passes on the names it is given.
const http = require('http');
const minimist = require('minimist');
const JSON5 = require('json5');
const { unflatten } = require('array-unflatten');

function preview(text) {
    const options = minimist(text.split(' '));
    const min = Number(options.min || 1);
    const max = Number(options.max || 100);
    return { min: min, max: max, number: min + Math.floor(Math.random() * (max - min + 1)) };
}

// Settings given with dots in their names, as nested settings: page.size=5 is { page: { size: '5' } }.
function settings(params) {
    const given = {};
    params.forEach(function (value, name) { given[name] = value; });
    return unflatten([given])[0];
}

const server = http.createServer(function (req, res) {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/settings') {
        res.writeHead(200, { 'Content-Type': 'application/json5' });
        res.end(JSON5.stringify(settings(url.searchParams)));
        return;
    }
    if (url.pathname !== '/api/preview') {
        res.writeHead(404);
        res.end();
        return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json5' });
    res.end(JSON5.stringify(preview(url.searchParams.get('options') || '')));
});

server.listen(3000, '127.0.0.1');
