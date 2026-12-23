const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'scriptphonetics.js'),'utf8');
const page=fs.readFileSync(path.join(root,'index.html'),'utf8');

test('student private-test results hide knowledge labels while teacher review retains them',()=>{
  assert.doesNotMatch(source,/resultSectionsEl\.prepend\(LDDTestSkills\.report\(ctx\.skillRows,\s*['"]Kết quả theo điểm kiến thức['"]\)\)/);
  assert.doesNotMatch(source,/resultSectionsEl\.(?:append|prepend)\([^;]*ctest-skill-report/);
  assert.match(source,/ctx\.showSkills = editable;/);
  assert.doesNotMatch(source,/ctx\.showSkills = true;/);
  assert.match(page,/scriptphonetics\.js\?v=20261223-hide-student-skill-labels/);
  // The teacher's separate submitted-tests overview remains available.
  assert.match(source,/reportHost\.appendChild\(LDDTestSkills\.report\(rows,/);
});
