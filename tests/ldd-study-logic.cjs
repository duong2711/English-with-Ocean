// No network or credentials. Run from repo root with node --test tests/ldd-study-logic.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function section(file, from, to, names, extra = {}) {
  const code = readFileSync(file, 'utf8');
  const start = code.indexOf(from);
  const end = code.indexOf(to, start);
  assert(start >= 0 && end > start);
  return vm.runInNewContext(code.slice(start, end) + '\n({' + names + '})', extra);
}

test('positions expire, do not cross accounts, and clear at completion', () => {
  let now = 1;
  const storage=new Map();
  const window={sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)}};
  vm.runInNewContext(readFileSync('ldd-film-cloze.js','utf8')
    .replace('window.LDDFilmCloze = {','window.LDDFilmCloze = {readPlaybackResumeForLesson,startPlaybackResumeTracking,'),
    {window,URL,Date:{now:()=>now},setInterval:()=>1,clearInterval(){}});
  const api=window.LDDFilmCloze;
  const lesson={id:1,video_url:'https://youtu.be/abcdefghijk'};
  const find = user=>api.readPlaybackResumeForLesson(user,lesson)?.time;
  const save = time=>api.startPlaybackResumeTracking(lesson,{getTime:()=>time,getDuration:()=>90},'a');
  save(42);
  now+=299999;
  assert.equal(find('a'),42);
  now+=2;
  assert.equal(find('a'),undefined);
  save(42);
  assert.equal(find('b'),undefined);
  save(42);
  save(90);
  assert.equal(find('a'),undefined);
});

test('rapid submissions share a request and respect throttling', async () => {
  let requests=0;
  let now=0;
  const {gradeComicFrame} = section('ldd-entertainment.js','let pendingGrade','function normalizeComicLookupWord',
    'gradeComicFrame',{comicSessionToken:()=> 'mock',COMIC_PROJECT:'mock',comicRequestHeaders:()=>({}),
      Date:{now:()=>now},fetch:async()=> {
        requests++;
        return {ok:requests===1,status:requests===1?200:429,headers:{get:()=> '10'},json:async()=>({})};
      }});
  await Promise.all([gradeComicFrame({id:1}),gradeComicFrame({id:1})]);
  assert.equal(requests,1);
  await assert.rejects(gradeComicFrame({id:2}),/đợi/);
  now=1600;
  await assert.rejects(gradeComicFrame({id:2}),/429/);
  now+=9000;
  await assert.rejects(gradeComicFrame({id:2}),/đợi/);
  assert.equal(requests,2);
});

test('six audiences, four modes, unique answers and working feedback', () => {
  const file='ldd-skill-roadmap.js';
  const {AUDIENCES}=section(file,'const AUDIENCES','const SKILLS','AUDIENCES');
  const {miniLessons,addMiniLesson}=section(file,'const miniLessons','function renderHub','miniLessons,addMiniLesson',
    {AUDIENCES,document:{createElement:tag=>new Element(tag)},Option:class {}});
  class Element {
    constructor(tag){this.tag=tag;this.children=[];}
    append(...children){this.children.push(...children);}
    setAttribute(){}
    replaceChildren(){this.children=[];}
    add(){}
    all(){return [this,...this.children.flatMap(el=>el.all())];}
  }
  assert.equal(AUDIENCES.length,6);
  for(const {id} of AUDIENCES) {
    const [, ,options,index] = miniLessons[id];
    assert.equal(new Set(options).size,3);
    for(const mode of ['reading','writing','speaking','listening']) {
      let box;
      addMiniLesson({querySelector:()=>({after:node=>{box=node;}})},mode,id);
      const all=box.all();
      if(mode==='reading'||mode==='listening'){
        const buttons=all.filter(el=>el.tag==='button'&&el.lang==='en');
        assert.equal(buttons.length,3);
        buttons.forEach((b,i)=>{
          b.onclick();
          assert.equal(all.some(el=>el.textContent?.startsWith('Chính xác')),i===index);
        });
      } else assert(all.some(el=>el.tag==='strong' && el.textContent.length>12));
    }
  }
});

test('scripted video resumes at the right exercise and stops at its blank', async () => {
  const nodes=[];
  class El {
    constructor(tag){
      this.tag=tag;this.dataset={};this.style={setProperty(){}};
      this.children=[];this.classes=new Set();this.events={};
      const set=this.classes;
      this.classList={add:k=>set.add(k),remove:k=>set.delete(k),contains:k=>set.has(k),
        toggle(k,on=!set.has(k)){if(on)set.add(k);else set.delete(k);return on;}};
      nodes.push(this);
    }
    append(...items){this.children.push(...items);}
    appendChild(item){this.append(item);return item;}
    insertBefore(item){this.append(item);}
    replaceChildren(...items){this.children=items;}
    setAttribute(k,v){this[k]=v;}
    addEventListener(k,fn){this.events[k]=fn;}
    removeEventListener(){}
    dispatchEvent(){}
    querySelector(){return new El('div');}
    querySelectorAll(){return [];}
    closest(){return new El('section');}
    getBoundingClientRect(){return {top:0,bottom:100,height:100};}
    scrollTo(){}
  }
  const document=new El('document');
  document.createElement=t=>new El(t);
  document.createTextNode=t=>({textContent:t});
  const window={dispatchEvent(){},LDDFilmTiming:require('../ldd-film-timing.js'),
    supabase:{createClient:()=>({from:()=>({select:()=>({eq:async()=>({data:[]})})})})}};
  let tick;
  vm.runInNewContext(readFileSync('ldd-film-cloze.js','utf8')
    .replace('window.LDDFilmCloze = {','window.LDDFilmCloze = {renderCaptionExercise,'),
    {document,window,CustomEvent,setInterval:fn=>{tick=fn;},clearInterval(){},requestAnimationFrame:fn=>fn()});
  const player={t:0,getTime(){return this.t;},getDuration:()=>100,seek(t){this.t=t;},
    play(){this.playing=true;},pause(){this.playing=false;},isPlaying(){return this.playing;}};
  const lesson={id:1,segments:[{start:0,end:2,text:'We {read}.'},{start:8,end:11,text:'We {play}.'}]};
  await window.LDDFilmCloze.renderCaptionExercise(lesson,new El('section'),player,0,false,{time:9,wasPlaying:true});
  assert.equal(player.t,9);
  const rows=nodes.filter(el=>el.className?.includes('ldd-film-caption-item'));
  assert.equal(rows.length,2);
  assert(rows[1].classes.has('is-current'));
  const toggle=nodes.find(el=>el.className==='ldd-film-one-line');
  toggle.events.click();
  assert.equal(toggle['aria-pressed'],'true');
  tick();
  assert(player.playing);
  for (player.t=9.2;player.t<11.1;player.t+=.2) tick();
  assert(!player.playing);
});
