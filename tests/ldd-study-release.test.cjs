'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const {requestBudget, boundedObject, rejectBurst} = require('../supabase/functions/_shared/request-budget.ts');
const checkRevision=require('./assert-asset-revision.cjs');
const read = file=>readFileSync(require('node:path').resolve(__dirname,'..',file),'utf8');

test('per-account buckets refill independently and do not evict live counters',()=>{
    const take=requestBudget(2,1500,2);
    assert.deepEqual([take('a',0),take('a',0),take('a',0)],[0,0,2]);
    assert.equal(take('b',0),0);
    assert.equal(take('c',1),1);
    assert.equal(take('a',1499),1);
    assert.equal(take('a',1500),0);
    assert.equal(take('c',3001),0);
    const response=rejectBurst(new Response('',{status:429}),2);
    assert.equal(response.headers.get('Retry-After'),'2');
    assert.equal(response.status,429);
});

test('streaming body parser rejects oversized, malformed and non-object payloads',async()=>{
    const post=(body,headers)=>new Request('https://example.invalid',{method:'POST',body,headers,duplex:'half'});
    const err=status=>new Response(null,{status});
    assert.deepEqual(await boundedObject(post('{"x":2}'),7,err),{x:2});
    for(const [text,code] of [['[]',400],['null',400],['{',400],['{"x":"á"}',413]]){
        assert.equal((await boundedObject(post(text),8,err)).status,code);
    }
    assert.equal((await boundedObject(post('{}',{'Content-Length':'999'}),10,err)).status,413);
    const stream=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{"a":'));c.enqueue(new TextEncoder().encode('1122}'));c.close();}});
    assert.equal((await boundedObject(post(stream),6,err)).status,413);
});

test('rate limit after verified identity and before media work',()=>{
    for (const name of ['azure-pronounce-sentence','cloudflare-pronounce-score','bilibili-tv-player','resolve-bilibili-link']){
        const code=read('supabase/functions/'+name+'/index.ts');
        const gate=code.indexOf('const wait = takeRequest(');
        assert(code.indexOf('.auth.getUser(')>0 && gate>code.indexOf('.auth.getUser('));
        assert(code.indexOf('await boundedObject(')>gate);
    }
});

const film=read('ldd-film-cloze.js');
const {matchTranslationFile,draftVietnamese}=vm.runInNewContext(
    film.slice(film.indexOf('function toSeconds('),film.indexOf('function markBlank('))+
    film.slice(film.indexOf('function matchTranslationFile('),film.indexOf('function clearPlaybackResume('))+
    '({matchTranslationFile,draftVietnamese})');
const cues=[{text:'A {red} pen',start:1,end:3},{text:'Two',start:2.5,end:4}];
test('accept overlapping bilingual cues only on the identical clock',()=>{
    const text='WEBVTT\n\n00:01.000 --> 00:03.000\nBút\n**đỏ**\n\n00:02.500 --> 00:04.000\nHai';
    assert.deepEqual([...matchTranslationFile(text,cues)],['Bút **đỏ**','Hai']);
    assert.throws(()=>matchTranslationFile(text.replace('02.500','02.501'),cues));
    assert.throws(()=>matchTranslationFile('Một',cues));
    assert.throws(()=>matchTranslationFile('Một\n\nHai',cues));
});

test('drafts preserve order, remove cloze markup and abort without returning partial results',async()=>{
    const signal=new AbortController();
    const model={translate:async text=>text};
    assert.deepEqual([...await draftVietnamese(cues,model,signal.signal,()=>{})],['A red pen','Two']);
    await assert.rejects(draftVietnamese(cues,model,signal.signal,()=>signal.abort()),{name:'AbortError'});
    assert.equal(cues[0].text,'A {red} pen');
});

test('six goals each have five units with four skill prompts',()=>{
    const code=read('ldd-skill-roadmap.js');
    const {miniLessons,extraUnits}=vm.runInNewContext(code.slice(code.indexOf('const miniLessons'),code.indexOf('function addMiniLesson'))+'({miniLessons,extraUnits})');
    const passages=new Set();
    for(const [key,first] of Object.entries(miniLessons)){
        assert.equal(extraUnits[key].length,4);
        for(const row of [first,...extraUnits[key].map(u=>u.slice(1))]){
            const [text,q,choices,i,why,speak,write,sample]=row;
            assert.equal(new Set(choices).size,3);
            assert([text,q,choices[i],why,speak,write,sample].every(x=>x?.trim().length>0));
            passages.add(text);
        }
    }
    assert.equal(passages.size*4,120);
});

test('render four different friends and respond to angle, theme and eye progress',()=>{
    const code=read('ldd-owl-friend.js');
    const draw=vm.runInNewContext(code.slice(code.indexOf('function portrait('),code.indexOf('function mountPortrait('))+'portrait');
    const frame=(kind,skin='',yaw=0,eyes=1)=>Buffer.from(draw({width:136,height:116,data:new Uint8ClampedArray(136*116*4)},kind,skin,yaw,eyes,0).data);
    const owl=frame('owl');
    assert(owl.some(x=>x));
    for(const other of [frame('cat'),frame('frog'),frame('wolf'),frame('owl','pink-dream'),frame('owl','',.3),frame('owl','',0,.2)])assert(!owl.equals(other));
});

test('loader revisions match the modified bundles',()=>{
    for(const file of ['ldd-owl-friend.js','ldd-skill-roadmap.js','ldd-film-cloze.js'])
        checkRevision(read('ldd-ui-upgrade.js'),file);
});
