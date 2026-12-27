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

test('default companion renders approved Oci immediately; purchased animals retain their SVG gaze',()=>{
    const today = read('ldd-ui-today.js');
    const context = vm.createContext({window:{}, Event, document:{dispatchEvent(){}}});
    vm.runInContext(today.slice(today.indexOf('function owlSvg()'), today.indexOf('let lastCompanionMilestone')), context);
    vm.runInContext(read('ldd-companions.js'), context);
    const frames = ['owl','cat','frog','wolf'].map(key => context.window.LDDCompanions.svg(key));
    assert.equal(new Set(frames).size, 4);
    assert.match(frames[0], /ldd-oci-default-art/);
    assert.match(frames[0], /assets\/oci-v5\/oci\.webp/);
    assert.doesNotMatch(frames[0], /<svg|ldd-owl-pupils/);
    for (const svg of frames.slice(1)) {
        assert.match(svg, /<svg class="ldd-companion-owl"/);
        assert.equal((svg.match(/ldd-owl-pupils/g) || []).length, 2);
        assert.equal((svg.match(/ldd-owl-eye-aperture/g) || []).length, 2);
    }
    const colors = [...read('ldd-skin-universal.css').matchAll(/--friend-plumage:\s*(#[a-f0-9]{6});/ig)];
    assert.equal(new Set(colors.map(m => m[1])).size, 5);
});

test('companion gaze follows the pointer and respects reduced motion',()=>{
    const friend = read('ldd-owl-friend.js');
    const pupil = {style:{}};
    const svg = {
        getBoundingClientRect: () => ({left:0,top:0,width:100,height:100}),
        querySelectorAll(selector) { assert.equal(selector, '.ldd-owl-pupils'); return [pupil]; }
    };
    let paused = false;
    const pointer = {x:250,y:42};
    const look = vm.runInNewContext(friend.slice(friend.indexOf('function look()'),friend.indexOf('function follow('))+'look',
        {pointer, looking:false, reduced:()=>paused, homeTabActive:()=>true, visible:()=>true,
         document:{querySelectorAll:()=>[svg]}, OWL:'.ldd-companion-owl'});
    look();
    assert.equal(pupil.style.transform, 'translate(5.00px,0.00px)');
    pointer.x=-150;
    look();
    assert.equal(pupil.style.transform, 'translate(-5.00px,0.00px)');
    paused=true;
    pointer.x=250;
    look();
    assert.equal(pupil.style.transform, 'translate(-5.00px,0.00px)');
});

test('eye aperture tracks reliable daily progress, including the empty state',()=>{
    const today = read('ldd-ui-today.js');
    const element = {
        dataset:{}, style:{setProperty(k,v){ this[k]=v; }},
        setAttribute(){}, querySelector(){ return this; }
    };
    const build = vm.runInNewContext(today.slice(today.indexOf('let lastCompanionMilestone'),today.indexOf('function dailyRequirement'))+'buildStudyMascot',
        {document:{createElement:()=>element}, companionSvg:()=>'', todayIso:()=>'', userId:()=>'', Math, requestAnimationFrame:()=>0});
    element.classList={add(){}};
    const radius = (done,total,reliable=true) => build({done,total,reliable}).style['--ldd-owl-eye-radius'];
    assert.equal(radius(0,0),'10.00%');
    assert.equal(radius(1,2),'30.00%');
    assert.equal(radius(2,2),'50.00%');
    assert.equal(radius(2,2,false),'10.00%');
});

test('loader revisions match the modified bundles',()=>{
    for(const file of ['ldd-owl-friend.js','ldd-skill-roadmap.js','ldd-film-cloze.js'])
        checkRevision(read('ldd-ui-upgrade.js'),file);
});
