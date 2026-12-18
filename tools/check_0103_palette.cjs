// Runs actual Auto JB functions in an isolated environment, without a user profile.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),bt=String.fromCharCode(96);
const src=fs.readFileSync(path.join(root,'source/packages/v5-web/assets/_assets/gambiarra-glitch-fx-BstKj5Fg.js'),'utf8');
function run(s,browser=true){
  const cut=(a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x+a.length);assert(x>=0&&y>x);return s.slice(x,y);};
  const attrs=new Map(),saved=new Map(),r={active:false,accent:false,writes:0,storage:0,events:[]};
  const c={S:()=>r.active,C:v=>r.active=v,w:()=>r.accent,T:v=>r.accent=v,v:'gambiarra:auto-jb-ui',sessionStorage:{setItem(k,v){saved.set(k,v);r.storage++;}},CustomEvent:class{constructor(t,i){this.detail=i.detail;}}};
  if(browser){c.document={documentElement:{getAttribute:k=>attrs.get(k),setAttribute(k,v){attrs.set(k,v);r.writes++;}}};c.window={dispatchEvent:e=>r.events.push(e.detail.enabled)};}
  vm.createContext(c);vm.runInContext(cut('function E(','\nE(S(), w());')+cut('function k(','\nfunction j('),c);
  return {c,attrs,saved,r};
}
const checks={
  state(s){const h=run(s);for(const a of [false,true])for(const p of [false,true]){h.c.E(a,p);for(const k of ['data-ch-autojb','data-gb-jb'])assert(['on','off'].includes(h.attrs.get(k)));}},
  transition(s){const h=run(s);for(const a of [false,true,false,true,false]){h.c.A(a);assert.equal(h.attrs.get('data-ch-autojb'),a?'on':'off');assert.equal(h.r.active,a);}assert.deepEqual(h.r.events,[true,false,true,false]);},
  precondition(s){const h=run(s,false);assert.doesNotThrow(()=>h.c.E(true,true));assert.doesNotThrow(()=>h.c.E(false,false));assert.equal(h.r.writes,0);},
  postcondition(s){const h=run(s);for(const a of [false,true])for(const p of [false,true]){h.c.A(a);h.c.k(p);assert.equal(h.attrs.get('data-ch-autojb'),a?'on':'off');assert.equal(h.attrs.get('data-gb-jb'),a&&p?'on':'off');assert.equal(h.r.accent,p);}},
  invariant(s){const h=run(s);h.c.A(true);assert.equal(h.saved.get('gambiarra:auto-jb-ui'),'1');const n=h.r.storage;h.c.k(true);h.c.k(false);h.c.E(false,false);assert.equal(h.r.storage,n);assert.equal(h.r.active,true);h.c.A(false);assert.equal(h.saved.get('gambiarra:auto-jb-ui'),'0');},
  liveness(s){const h=run(s);for(const a of [true,false]){h.c.E(a,false);const n=h.r.writes;for(let i=0;i<60;i++)h.c.E(a,false);assert.equal(h.r.writes,n,'stable state must stop writes');}},
};
const seeds={
  state:s=>s.replace('const active = e ?','const active = "invalid" || e ? "invalid" :'),
  transition:s=>s.replace('const active = e ?','const active = !e ?'),
  precondition:s=>s.replace('if (typeof document > '+bt+'u'+bt+') return;',''),
  postcondition:s=>s.replace('accent = e && t ?','accent = true ?'),
  invariant:s=>s.replace('const root = document.documentElement;','sessionStorage.setItem(v,"1"); const root = document.documentElement;'),
  liveness:s=>s.replace('if (root.getAttribute('+bt+'data-ch-autojb'+bt+') !== active)',''),
};
const arg=process.argv.indexOf('--property');
for(const name of arg<0?Object.keys(checks):[process.argv[arg+1]]){
  assert(checks[name]);checks[name](src);console.log('PASS ch0103-palette-'+name);
  if(process.argv.includes('--self-test')){
    let error;try{checks[name](seeds[name](src));}catch(e){error=e.message;}assert(error,'undetected seed '+name);
    const out=path.join(root,'verify/red/ch0103-palette-'+name+'.txt');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,'FAIL ch0103-palette-'+name+': seeded defect detected\n'+error+'\n');console.log('CAUGHT '+name);
  }
}
