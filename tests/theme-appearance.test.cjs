'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { defaults, fields, themes, keyFor, oldKey, createStore, decode, fromLegacy,
    legacyLevel, palette, customDark, customLight, isLight, sessionOwner } = require('../ldd-theme-custom.js');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const fixture = () => {
    const data = new Map();
    let blockedRead = false, blockedWrite = false;
    const storage = {
        getItem(key) { if (blockedRead) throw new Error('blocked'); return data.get(key) ?? null; },
        setItem(key, value) { if (blockedWrite) throw new Error('blocked'); data.set(key, value); }
    };
    return { data, store: createStore(() => storage), blockRead: () => { blockedRead = true; },
        blockWrite: () => { blockedWrite = true; } };
};
test('legacy triple is isolated, unowned text requires explicit action, reset shadows but preserves legacy', () => {
    const { data, store } = fixture();
    data.set('ldd-theme-contrast-v1', '75');
    data.set(oldKey('A', 'cyber-night'), '[80,31,42]');
    assert.deepEqual(store.load('A','cyber-night').values,
        { ...defaults, separation:80, brightness:31, saturation:42 });
    assert.deepEqual(store.load('B','cyber-night').values, defaults);
    assert.deepEqual(store.load('A','galaxy-explorer').values, defaults);
    assert.equal(data.has(keyFor('A','cyber-night')), false);
    assert.equal(store.legacyLevel(), 75);
    assert.equal(store.save('A','cyber-night', { ...defaults, text:75, legacyText:'resolved' }), false);
    assert.equal(store.load('A','cyber-night').values.text, 75);
    store.save('A','galaxy-explorer', { ...defaults, text:31 });
    store.save('A','cyber-night', { ...defaults, legacyText:'resolved' });
    assert.equal(store.load('A','cyber-night').values.text, 0);
    assert.equal(store.load('A','galaxy-explorer').values.text, 31);
    assert.equal(data.get(oldKey('A','cyber-night')), '[80,31,42]');
    assert.equal(data.get('ldd-theme-contrast-v1'), '75');
});
test('reload reads same key, per-field edits preserve other-tab values; temporary values do not leak', () => {
    const { data, store, blockWrite, blockRead } = fixture();
    const k = keyFor('A','default');
    store.save('A','default', { ...defaults, text:40 });
    data.set(k, JSON.stringify({ version:2, ...defaults, text:95 }));
    assert.equal(store.load('A','default').values.text, 95);
    blockWrite();
    assert.equal(store.save('A','default', { ...defaults, text:20 }), true);
    assert.deepEqual(store.load('A','default'), { temporary:true, values:{ ...defaults, text:20 } });
    assert.deepEqual(store.load('B','default').values, defaults);
    assert.deepEqual(store.load('A','pink-dream').values, defaults);
    blockRead();
    assert.equal(store.load('A','default').values.text, 20);
    store.clearCache();
    assert.deepEqual(store.load('A','default'), { temporary:true, values:defaults });
});
test('malformed old/new records fail safely, numbers clamp, six skins and explicit reset defaults', () => {
    assert.equal(Object.keys(themes).length, 6);
    assert.equal(decode('{"version":2,"text":40}'), null);
    assert.equal(decode(JSON.stringify({version:2,...defaults,text:999})).text,100);
    assert.deepEqual(fromLegacy('["10",20,30]'),defaults);
    assert.deepEqual(fromLegacy('[-1,155,31]'),{...defaults,separation:0,brightness:100,saturation:31});
    assert.equal(legacyLevel('oops'),null);
    assert.equal(legacyLevel(''),null);
    assert.equal(sessionOwner('{"user":{"id":"A"}}'),'');
    assert.equal(sessionOwner('{"access_token":"fake","user":{"id":"A"}}'),'A');
    assert.equal(sessionOwner('{"currentSession":{"access_token":"fake","user":{"id":"B"}}}'),'B');
    assert.notEqual(keyFor('a:b','default'),keyFor('a','default'));
    assert.equal(customDark('cyber-night',defaults),false);
    assert.equal(customDark('galaxy-explorer',{...defaults,text:99}),false);
    assert.equal(customDark('cyber-night',{...defaults,brightness:0}),true);
    assert.equal(customDark('pink-dream',{...defaults,brightness:0}),false);
    assert.equal(customLight('pink-dream',defaults),false);
    assert.equal(customLight('sky-paradise',{...defaults,text:80}),false);
    for (const theme of ['default','pink-dream','sky-paradise','nature-forest'])
        assert.equal(customLight(theme,{...defaults,saturation:10}),true,theme);
    assert.equal(customLight('cyber-night',{...defaults,brightness:0}),false);
    assert.equal(isLight('galaxy-explorer'),false);
    assert.deepEqual(fields,['text','separation','brightness','saturation']);
});
function rgbFromHsl(value) {
    const [h,s,l] = value.match(/[\d.]+/g).map(Number);
    const sat=s/100, light=l/100;
    const a=sat*Math.min(light,1-light);
    const f=n=>{const k=(n+h/30)%12;return light-a*Math.max(-1,Math.min(k-3,9-k,1));};
    return [f(0),f(8),f(4)];
}
function rgbFromHex(value) { return value.slice(1).match(/../g).map(x=>parseInt(x,16)/255); }
function lum(rgb) { return rgb.map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0); }
function contrast(a,b) { const [x,y]=[lum(a),lum(b)].sort((a,b)=>b-a);return (x+.05)/(y+.05); }
test('custom dark palette preserves readable text at all sampled slider combinations', () => {
    for (const [theme, inks] of Object.entries({
        'cyber-night':['#edf3f7','#c6d2df','#bdcad8'],
        'galaxy-explorer':['#f0f1f6','#d1cde0','#c2c3d6']
    })) {
        for (const separation of [0,25,50,65,75,100])
        for (const brightness of [0,25,45,50,75,100])
        for (const saturation of [0,25,50,70,75,100]) {
            const p=palette(theme,{...defaults,separation,brightness,saturation});
            const page=rgbFromHsl(p.page), card=rgbFromHsl(p.card);
            assert.ok(lum(card)>lum(page), 'card remains lighter than canvas');
            for (const name of ['page','card','raised','secondary','discoveryB','discoveryC']) {
                for (const ink of inks) assert.ok(contrast(rgbFromHex(ink),rgbFromHsl(p[name]))>=4.5,
                    theme+' '+name+' '+ink+' '+JSON.stringify({separation,brightness,saturation}));
            }
        }
    }
});
test('only the appearance controller owns readability and the assets are cache-stamped', () => {
    assert.doesNotMatch(read('ldd-effects-control.js'),/ldd-theme-contrast-v1|ldd-contrast-tokens/);
    const source=read('ldd-theme-custom.js');
    assert.match(source,/ldd-appearance:v2:/);
    assert.match(source,/ldd_teacher_impersonation/);
    assert.match(source,/storage', event/);
    assert.doesNotMatch(source,/\bfetch\s*\(|\.rpc\s*\(/);
    const assertAssetRevision=require('./assert-asset-revision.cjs');
    for (const file of ['ldd-theme-custom.js','ldd-theme-custom.css'])
        assertAssetRevision(read('ldd-ui-upgrade.js'),file);
});

test('paired custom ink and required control borders have a contrast floor', () => {
    for (const theme of ['cyber-night','galaxy-explorer'])
    for (const separation of [0,25,50,75,100])
    for (const brightness of [0,25,50,75,100])
    for (const saturation of [0,25,50,75,100])
    for (const text of [0,50,100]) {
        const p=palette(theme,{...defaults,separation,brightness,saturation,text});
        for(const role of ['page','card','raised','secondary','discoveryB','discoveryC']){
            const bg=rgbFromHsl(p[role]);
            for(const ink of ['ink','muted','subtle'])
                assert.ok(contrast(rgbFromHex(p[ink]),bg)>=4.5,theme+' '+role+' '+ink);
            assert.ok(contrast(rgbFromHex(p['control-edge']),bg)>=3,theme+' '+role+' edge');
        }
        const soft=rgbFromHex(theme==='cyber-night'?'#354e5d':'#45405d');
        assert.ok(contrast(rgbFromHex(p['control-edge']),soft)>=3);
    }
    // Arbitrary image pixels: worst case is solid white behind the scrim.
    const brightest=[8,18,33].map(c=>(c*.86+255*.14)/255);
    assert.ok(contrast([1,1,1],brightest)>=4.5);
});

test('custom light palette keeps text and control borders readable on every light skin', () => {
    for (const theme of ['default','pink-dream','sky-paradise','nature-forest'])
    for (const separation of [0,25,65,100])
    for (const brightness of [0,45,100])
    for (const saturation of [0,45,70,100])
    for (const text of [0,50,100]) {
        const p=palette(theme,{...defaults,separation,brightness,saturation,text});
        const page=rgbFromHsl(p.page), card=rgbFromHsl(p.card);
        assert.ok(lum(card)>=lum(page),theme+' card is not darker than canvas');
        assert.ok(lum(rgbFromHsl(p.raised))>=lum(card),theme+' raised is not darker than card');
        assert.ok(contrast(rgbFromHsl(p.edge),card)>=1.28,theme+' card edge is visible');
        for(const role of ['page','card','raised','secondary','discoveryB','discoveryC']){
            const bg=rgbFromHsl(p[role]);
            for(const ink of ['ink','muted','subtle'])
                assert.ok(contrast(rgbFromHex(p[ink]),bg)>=4.5,theme+' '+role+' '+ink+' '+JSON.stringify({separation,brightness,saturation,text}));
            assert.ok(contrast(rgbFromHex(p['control-edge']),bg)>=3,theme+' '+role+' control edge');
        }
        assert.ok(contrast(rgbFromHex(p.accent),card)>=3,theme+' accent');
    }
});
test('brightness and separation move the light palette in the expected direction', () => {
    const lightness=value=>Number(value.match(/[\d.]+/g)[2]);
    const dim=palette('sky-paradise',{...defaults,brightness:0}), bright=palette('sky-paradise',{...defaults,brightness:100});
    assert.ok(lightness(bright.page)>lightness(dim.page));
    const flat=palette('sky-paradise',{...defaults,separation:0}), crisp=palette('sky-paradise',{...defaults,separation:100});
    assert.ok(lightness(crisp.page)===lightness(flat.page));
    assert.ok(lightness(crisp.edge)<lightness(flat.edge),'higher separation draws darker borders');
    assert.ok(lightness(crisp.card)>lightness(flat.card));
});
test('light skins use the same stylesheet mapping as the dark custom palette', () => {
    const css=read('ldd-theme-custom.css'), source=read('ldd-theme-custom.js');
    assert.match(css,/:is\(\[data-ldd-custom-dark\],\[data-ldd-custom-light\]\)/);
    assert.doesNotMatch(css.replace(/:is\(\[data-ldd-custom-dark\],\[data-ldd-custom-light\]\)/g,''),/\[data-ldd-custom-dark\]/);
    assert.match(source,/toggleAttribute\('data-ldd-custom-light'/);
});
