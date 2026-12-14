const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

test('every module shares one Supabase client per project', () => {
    let made = 0;
    const window = { supabase: { createClient: (url, key, options) => ({ id: ++made, options }) } };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'ldd-supabase-shared.js'), 'utf8'), { window });
    const { createClient } = window.supabase;
    const first = createClient('https://a.supabase.co', 'k', { auth: { detectSessionInUrl: false } });
    assert.equal(createClient('https://a.supabase.co', 'k'), first);
    assert.equal(createClient('https://a.supabase.co', 'k', { auth: { persistSession: true, autoRefreshToken: true } }), first);
    assert.equal(first.options, undefined, 'shared client keeps URL session detection for Google sign-in');
    assert.notEqual(createClient('https://a.supabase.co', 'k', { auth: { persistSession: false } }), first);
    assert.equal(made, 2);
});

test('the shared client is installed right after the Supabase library', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.match(html, /supabase-js@2"><\/script>\s*<script src="ldd-supabase-shared\.js\?v=/);
});
