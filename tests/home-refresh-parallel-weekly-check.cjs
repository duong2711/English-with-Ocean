// Run with NODE_PATH pointing to an installation of jsdom. Offline: fetch is a local stub.
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.env.HOME_TEST_SOURCE || path.resolve(__dirname, '..');
const dom = new JSDOM('<div id="tab-trang-chu" class="active"><div class="ldd-home-dashboard"><aside><div id="ldd-today-tasks"></div></aside></div></div>', { pretendToBeVisual: true, runScripts: 'outside-only', url: 'https://lddenglish.page/' });
const w = dom.window, d = w.document;
Object.defineProperty(d, 'readyState', { value: 'loading' });
const add = d.addEventListener.bind(d); d.addEventListener = (name, ...args) => { if (name !== 'DOMContentLoaded') add(name, ...args); };
const jwt = 'x.' + Buffer.from(JSON.stringify({ sub: 'test-user' })).toString('base64') + '.x';
w.localStorage.setItem('sb-ywqbaksmmtvwbojcgsdd-auth-token', JSON.stringify({ access_token: jwt }));

const events = [];
let reads = 0;
w.fetch = (url) => {
    reads++;
    events.push('request');
    return new Promise(resolve => setTimeout(() => {
        events.push('response');
        resolve({ ok: true, json: async () => [] });
    }, 40));
};
w.checkVocabWeeklyTestState = async () => { events.push('weekly-check'); return { pendingTestId: null }; };
w.setInterval = () => 0;

let source = fs.readFileSync(path.join(root, 'ldd-ui-today.js'), 'utf8');
const pos = source.lastIndexOf('})();');
source = source.slice(0, pos) + '\nwindow.todayTest={refreshAll};\n' + source.slice(pos);
w.eval(source);

(async () => {
    reads = 0; events.length = 0;
    await w.todayTest.refreshAll();
    assert.equal(reads, 14, 'dashboard still makes exactly the same 14 reads (no extra requests)');
    const firstResponse = events.indexOf('response');
    const check = events.indexOf('weekly-check');
    assert.ok(check >= 0, 'weekly-test check still runs');
    assert.ok(check < firstResponse, 'weekly-test check starts with the reads, not after they finish');
    assert.equal(events.filter(e => e === 'weekly-check').length, 1, 'and runs only once per refresh');
    console.log('PASS: weekly-test check runs in parallel; 14 reads unchanged');
    process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
