// Unit tests of server.js, the local preview server. The server starts listening when the file
// is loaded, so http.createServer is replaced first: the tests get its request handler and no
// port is opened. Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const JSON5 = require('json5');

const SERVER = path.join(__dirname, '..', '..', 'server.js');
const realCreateServer = http.createServer;
const realRandom = Math.random;
let handler;
let listening;

test.before(() => {
    http.createServer = (onRequest) => {
        handler = onRequest;
        return { listen: (...where) => { listening = where; } };
    };
    require(SERVER);
});

test.after(() => {
    http.createServer = realCreateServer;
});

test.afterEach(() => {
    Math.random = realRandom;
});

// Sends one request to the handler; what it answered.
function get(url) {
    const answer = { status: null, headers: {}, body: undefined };
    handler({ url }, {
        writeHead: (status, headers) => { answer.status = status; answer.headers = headers || {}; },
        end: (body) => { answer.body = body; },
    });
    return answer;
}

const preview = (options) => JSON5.parse(get('/api/preview' + (options === undefined ? '' : '?options=' + encodeURIComponent(options))).body);

test('listens on this machine only, port 3000', () => {
    assert.deepEqual(listening, [3000, '127.0.0.1']);
});

for (const url of ['/', '/api', '/api/random', '/api/preview/x', '/preview']) {
    test(`${url} is not found`, () => {
        const answer = get(url);
        assert.equal(answer.status, 404);
        assert.equal(answer.body, undefined);
    });
}

test('the answer is JSON5 with min, max and number', () => {
    const answer = get('/api/preview');
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.headers, { 'Content-Type': 'application/json5' });
    assert.deepEqual(Object.keys(JSON5.parse(answer.body)).sort(), ['max', 'min', 'number']);
});

test('without options the range is 1 to 100', () => {
    Math.random = () => 0;
    assert.deepEqual(preview(), { min: 1, max: 100, number: 1 });
    Math.random = () => 0.999999;
    assert.deepEqual(preview(''), { min: 1, max: 100, number: 100 });
});

test('--min and --max set the range, both ends included', () => {
    Math.random = () => 0;
    assert.deepEqual(preview('--min 5 --max 10'), { min: 5, max: 10, number: 5 });
    Math.random = () => 0.999999;
    assert.deepEqual(preview('--min 5 --max 10'), { min: 5, max: 10, number: 10 });
    Math.random = () => 0.5;
    assert.deepEqual(preview('--min 5 --max 10'), { min: 5, max: 10, number: 8 });
});

test('one option alone keeps the other default', () => {
    Math.random = () => 0;
    assert.deepEqual(preview('--min 50'), { min: 50, max: 100, number: 50 });
    assert.deepEqual(preview('--max 3'), { min: 1, max: 3, number: 1 });
});

test('--min=5 is read like --min 5', () => {
    Math.random = () => 0;
    assert.deepEqual(preview('--min=5 --max=6'), { min: 5, max: 6, number: 5 });
});

test('a range of one number always gives that number', () => {
    assert.deepEqual(preview('--min 7 --max 7'), { min: 7, max: 7, number: 7 });
});

test('zero counts as not given', () => {
    Math.random = () => 0;
    assert.deepEqual(preview('--min 0 --max 0'), { min: 1, max: 100, number: 1 });
});

test('the number is always inside the range', () => {
    for (let i = 0; i < 500; i += 1) {
        const { number } = preview('--min 20 --max 25');
        assert.ok(Number.isInteger(number) && number >= 20 && number <= 25, String(number));
    }
});

test('other parameters of the address are ignored', () => {
    Math.random = () => 0;
    assert.deepEqual(JSON5.parse(get('/api/preview?other=1').body), { min: 1, max: 100, number: 1 });
});

test('settings with dots in their names come back nested', () => {
    const answer = get('/api/settings?page.size=5&page.sort=name&theme=dark');
    assert.equal(answer.status, 200);
    assert.deepEqual(JSON5.parse(answer.body), { page: { size: '5', sort: 'name' }, theme: 'dark' });
});

test('no settings give an empty answer', () => {
    assert.deepEqual(JSON5.parse(get('/api/settings').body), {});
});
