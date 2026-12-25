#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
const roots=['.agents/skills','.claude/skills'],names=['agent-skills-authoring','ui-ux-pro-max','design-taste-frontend','ldd-website-workflow'],errors=[];
let count=0;
for(const root of roots)for(const name of names){
 const dir=path.join(root,name),file=path.join(dir,'SKILL.md');
 if(!fs.existsSync(file)){errors.push('Missing '+file);continue;}
 const s=fs.readFileSync(file,'utf8'),fm=s.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
 if(!fm){errors.push('Missing frontmatter: '+file);continue;}
 const n=fm[1].match(/^name:\s*([a-z0-9-]+)\s*$/m),d=fm[1].match(/^description:\s*(.+)$/m);
 if(!n||n[1]!==name)errors.push('Folder/name mismatch: '+file);
 if(!d||d[1].trim().length<25)errors.push('Trigger description too short: '+file);
 count++;
}
const e='.agents/skills/ldd-website-workflow/evals/routing-cases.json';
if(!fs.existsSync(e))errors.push('Missing routing evals');
else{const j=JSON.parse(fs.readFileSync(e,'utf8'));if(j.positive.length<5)errors.push('Need >=5 positive evals');if(j.near_miss.length<3)errors.push('Need >=3 near-miss evals');}
for(const p of ['.agents/skills/ui-ux-pro-max/references/ldd-checklist.md','.claude/skills/ui-ux-pro-max/references/ldd-checklist.md','.agents/skills/design-taste-frontend/references/ldd-design-guide.md','.claude/skills/design-taste-frontend/references/ldd-design-guide.md','.agents/skills/ldd-website-workflow/references/PROJECT-CONTEXT.md','.claude/skills/ldd-website-workflow/references/PROJECT-CONTEXT.md'])if(!fs.existsSync(p))errors.push('Missing '+p);
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log('PASS: '+count+' skill manifests and routing eval structure.');
