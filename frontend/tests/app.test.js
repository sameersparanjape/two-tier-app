// Unit tests of frontend/app.js. The script is a plain browser script: it reads four elements,
// calls fetch and runs once when loaded. Each test gives it a stand-in page and fetch, loads the
// script afresh and looks at what it did. Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const SCRIPT = path.join(__dirname, '..', 'app.js');

function element() {
    const classes = new Set();
    return {
        textContent: '',
        disabled: false,
        classes,
        classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) },
    };
}

// A page as index.html starts: the spinner and the error are hidden.
function page() {
    const elements = { number: element(), loading: element(), error: element(), refresh: element() };
    elements.loading.classes.add('d-none');
    elements.error.classes.add('d-none');
    return elements;
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

// Loads app.js with this page and fetch; resolves once its first request has finished.
async function load(elements, fetch) {
    global.document = { getElementById: (id) => elements[id] };
    global.fetch = fetch;
    delete require.cache[require.resolve(SCRIPT)];
    require(SCRIPT);
    await settle();
    await settle();
}

const ok = (body) => ({ ok: true, status: 200, json: async () => body });

test.afterEach(() => {
    delete global.document;
    delete global.fetch;
});

test('shows the number the API returns', async () => {
    const elements = page();
    const asked = [];
    await load(elements, async (url) => {
        asked.push(url);
        return ok({ number: 57 });
    });
    assert.deepEqual(asked, ['/api/random']);
    assert.equal(elements.number.textContent, 57);
    assert.ok(elements.error.classes.has('d-none'), 'the error stays hidden');
    assert.equal(elements.error.textContent, '');
});

test('while waiting: the button is off, the spinner shows, the old number and error are cleared', async () => {
    const elements = page();
    elements.number.textContent = '12';
    elements.error.classes.delete('d-none');
    let during;
    await load(elements, async () => {
        during = {
            disabled: elements.refresh.disabled,
            spinnerHidden: elements.loading.classes.has('d-none'),
            errorHidden: elements.error.classes.has('d-none'),
            number: elements.number.textContent,
        };
        return ok({ number: 3 });
    });
    assert.deepEqual(during, { disabled: true, spinnerHidden: false, errorHidden: true, number: '' });
});

test('afterwards the spinner is hidden and the button works again', async () => {
    const elements = page();
    await load(elements, async () => ok({ number: 3 }));
    assert.ok(elements.loading.classes.has('d-none'));
    assert.equal(elements.refresh.disabled, false);
});

for (const status of [404, 500, 503]) {
    test(`an HTTP ${status} answer is shown as an error with its status`, async () => {
        const elements = page();
        await load(elements, async () => ({ ok: false, status, json: async () => ({}) }));
        assert.equal(elements.error.textContent, `Error: HTTP ${status}`);
        assert.ok(!elements.error.classes.has('d-none'), 'the error is shown');
        assert.equal(elements.number.textContent, '');
        assert.ok(elements.loading.classes.has('d-none'));
        assert.equal(elements.refresh.disabled, false);
    });
}

test('a request that cannot be made says the service is unavailable', async () => {
    const elements = page();
    await load(elements, async () => {
        throw new TypeError('Failed to fetch');
    });
    assert.equal(elements.error.textContent, 'Service unavailable');
    assert.ok(!elements.error.classes.has('d-none'));
    assert.ok(elements.loading.classes.has('d-none'));
    assert.equal(elements.refresh.disabled, false);
});

test('an answer that is not JSON says the service is unavailable', async () => {
    const elements = page();
    await load(elements, async () => ({
        ok: true,
        status: 200,
        json: async () => {
            throw new SyntaxError('Unexpected token <');
        },
    }));
    assert.equal(elements.error.textContent, 'Service unavailable');
    assert.equal(elements.number.textContent, '');
});

test('the request is made once per load', async () => {
    const elements = page();
    let calls = 0;
    await load(elements, async () => {
        calls += 1;
        return ok({ number: 1 });
    });
    assert.equal(calls, 1);
});
