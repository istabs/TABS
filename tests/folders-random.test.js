// Random sessions over a base and two restricted folders (Gate C): every service, with moves agreed and not, copies
// removed, changes made elsewhere, folders that go away and come back, and the storage failing before or after any of
// its operations. After every action: nothing of a restricted folder is in another one unless its person agreed to
// move it there, and every task that nobody deleted is in a folder; what a journal says of a restricted folder is in
// another only when "with the journal" was chosen, and no written entry is lost unless it was not; every few actions, what the workspace shows is
// what a new reading gives. A failure names its seed: SEED=<n> SESSIONS=1 runs it alone, SESSIONS=3000 runs many.
// @relation(SEC-0008, scope=file)
// @relation(TSK-0013, scope=file)
// @relation(STO-0050, scope=file)
// @relation(TSK-0020, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const R='../';
const V=require(R+'app/js/services/tasks.js'),J=require(R+'app/js/services/journal.js'),L=require(R+'app/js/services/lists.js'),A=require(R+'app/js/services/alerts.js'),P=require(R+'app/js/services/people.js'),S=require(R+'app/js/services/settings.js'),M=require(R+'app/js/model.js'),IO=require(R+'app/js/toml-io.js');
const {Workspace}=require(R+'app/js/workspace.js'),{MemoryStorage}=require(R+'app/js/storage.js');
const {PEOPLE,SETTINGS,LISTS}=require(R+'tests/services.js');
const LIMIT=4; // milliseconds a restricted folder has to answer, where some answer late (STO-0057)
const ADMIN={person:'1',role:'admin'},EDITOR={person:'2',role:'editor'};
const T=id=>'tasks/items/'+id+'.toml',JP=id=>'tasks/journal/'+id+'.toml',ANSWERS=['with','without'],task=(t,m='')=>'schema = 1\ntitle = "'+t+'"\n'+m;
const lists=(...l)=>'schema = 1\n'+l.map(([id,name])=>'\n[[lists]]\nid = "'+id+'"\nname = "'+name+'"\n').join('');
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
async function session(seed,steps,hangs){
  const r=rng(seed),pick=a=>a[Math.floor(r()*a.length)],chance=p=>r()<p,log=[];
  const mk=(files,name)=>{const s=new MemoryStorage(files,name);s.cut=null;for(const op of['read','write','remove','list']){const f=s[op].bind(s);s['_'+op]=f;s[op]=async(...a)=>{if(op==='list'&&s.down)throw s.down;if(op==='list'&&s.slow)await new Promise(z=>setTimeout(z,s.slow));const c=s.cut&&s.cut(op);if(c==='before')throw new Error('cut');const v=await f(...a);if(c==='after')throw new Error('cut after');return v}}return s};
  const B=mk({'people.toml':PEOPLE,'settings.toml':'schema = 1\norganisation = "Org"\n\n[roles]\n1 = "admin"\n2 = "editor"\n','tasks/tasks.toml':LISTS,[T('b1')]:task('Base 1','list = "1"\ntags = ["plan"]\nposition = 1\n'),[T('b2')]:task('Base 2','position = 2\ndue = 2027-01-06\n'),[T('b3')]:task('Base 3','assignee = "3"\nlinks = ["task:b1"]\nposition = 3\ndue = 2027-01-05\nrepeat = { every = 1, unit = "days" }\n')},'data');
  const X=mk({'tasks/tasks.toml':lists(['rxl1','ZXL one'],['rxl2','Work']),[T('rxt1')]:task('ZXT1','list = "rxl1"\ntags = ["PLAN", "ZXG1"]\nlinks = ["task:b1"]\nposition = 2\n'),[T('rxt2')]:task('ZXT2','position = 3\nassignee = "4"\n'),[T('rxt3')]:task('ZXT3','links = ["task:rxt2"]\ndue = 2027-01-07\n')},'ZXFOLDER');
  const Y=mk({'tasks/tasks.toml':lists(['ryl1','ZYL one']),[T('ryt1')]:task('ZYT1','list = "ryl1"\ntags = ["Plan"]\nposition = 1\n'),[T('ryt2')]:task('ZYT2','')},'ZYFOLDER');
  const st={'':B,x:X,y:Y};let n=0,clock=Date.parse('2027-01-05T10:00:00Z');
  const ws=new Workspace(B,{limit:hangs?LIMIT:undefined,now:()=>clock+=1000,random:k=>{n++;return Uint8Array.from({length:k},(_,i)=>Math.floor((n*7919+seed)/36**(k-1-i))%36)}});
  await ws.load();await ws.attach({key:'x',name:'ZXFOLDER',storage:X});await ws.attach({key:'y',name:'ZYFOLDER',storage:Y});
  const forced=Object.create(ws);forced.save=(c,o)=>ws.save(c,Object.assign({},o,{force:true}));for(const k of['refresh','load'])forced[k]=(...a)=>ws[k](...a);
  // what each folder may hold of another: the id and the title of a task its person agreed to move there
  const allowed={'':new Set(),x:new Set(),y:new Set()},origin=new Map(),alive=new Set(['b1','b2','b3','rxt1','rxt2','rxt3','ryt1','ryt2']),maybeGone=new Set();
  for(const id of alive)origin.set(id,id[0]==='b'?'':id[1]);
  const m=()=>ws.model,ids=()=>m().tasks.map(t=>t.id),anyId=()=>pick(ids().concat(['none']))||'none',folders=['','x','y'],listIds=()=>m().lists.map(l=>l.id);
  const where=id=>M.folderOf(m(),'task',id);
  let undo=null,counter=0;
  // what names a restricted folder in a journal; `told`: what the journal of a task may say in a folder because the person
  // chose to take it there; `entries`: text of each written entry that must be somewhere -> its task
  const tokens=t=>String(t).match(/Z[XY](?:[TNQGE]\d+|L \w+|FOLDER)|r[xy]l\d+|task:[\w-]+/g)||[],told={'':new Map(),x:new Map(),y:new Map()},entries=new Map();
  const goes=(id,to,journal)=>{for(const f of folders)if(f!==to&&f){if(journal==='without')for(const[e,t]of entries)if(t===id)entries.delete(e);
    if(journal==='with'&&to in told)told[to].set(id,(told[to].get(id)||[]).concat(tokens([T(id),JP(id)].map(p=>(st[f].files[p]||{}).text).join()+JSON.stringify([...ws.unnoted]))))}};
  const acts={
    edit:async(repo)=>{const id=anyId(),f=where(id),tag=f?'Z'+f.toUpperCase()+'G'+(++counter):'g'+(++counter);const fields={};
      if(chance(.5))fields.title=(m().task.get(id)||{title:'t'}).title.split(' ')[0]+' v'+(++counter);if(chance(.4))fields.tags=pick([['plan'],[f?'Plan':'plan',tag],[tag.toLowerCase()],[]]);
      if(chance(.4))fields.links=[...new Set([pick(ids().concat(['nope'])),pick(ids())].filter(Boolean).map(x=>'task:'+x))];if(chance(.3))fields.list=pick(listIds().concat(['',null,'zz']));if(chance(.2))fields.folder=pick(folders.concat(['q',null]));
      if(chance(.5))fields.move=pick(folders);if(chance(.3))fields.notes='n'+counter;log.push('edit '+id+' '+JSON.stringify(fields));
      if(chance(.8))fields.journal=pick(ANSWERS);if(fields.move!==undefined)goes(id,fields.move,fields.journal);agree={id,to:fields.move};
      return V.save_task(repo,EDITOR,id,fields,chance(.3)?ws.seen('task',id):undefined)},
    add:async(repo)=>{const l=chance(.5)?pick(listIds()):undefined,say=l===undefined&&chance(.5),f=l!==undefined?M.folderOf(m(),'list',l):say?pick(folders):'',fields={title:(f?'Z'+f.toUpperCase()+'N':'bn')+(++counter)};if(l!==undefined)fields.list=l;else if(say)fields.folder=f;if(chance(.3))fields.tags=['plan','PLAN'.toLowerCase()];if(chance(.3))fields.links=['task:'+pick(ids())];
      log.push('add '+JSON.stringify(fields));const t=await V.save_task(repo,EDITOR,null,fields);alive.add(t.id);origin.set(t.id,where(t.id));
      return t},
    quick:async(repo)=>{const l=pick(m().lists.concat([{name:'Nope'},null])),f=l&&l.id?M.folderOf(m(),'list',l.id):'';const title=(f?'Z'+f.toUpperCase()+'Q':'bq')+(++counter);
      const line=title+(l?' ^"'+l.name+'"':'')+(chance(.5)?' #plan':'')+(chance(.3)?' #zxg1':'')+(chance(.3)?' @JPM':'');log.push('quick '+line);
      let res;try{res=await V.quick_add(repo,EDITOR,line)}catch(e){throw e}
      alive.add(res.task.id);origin.set(res.task.id,res.folder);if(f&&res.folder!==f)throw new Error('LEAK quick add meant for '+f+' went to "'+res.folder+'": '+line);return res},
    complete:async(repo)=>{const id=anyId();log.push('complete '+id);const d=await V.complete_task(repo,EDITOR,id);undo=d.undo;return d},
    undo:async(repo)=>{if(!undo)return;log.push('undo '+undo.id);const u=undo;undo=null;return V.undo_complete(repo,EDITOR,u)},
    reopen:async(repo)=>{const id=anyId();log.push('reopen '+id);return V.reopen_task(repo,EDITOR,id)},
    board:async(repo)=>{const id=anyId(),b=pick(ids().concat([null]));const s=pick(IO.STATUSES);log.push('board '+id+' '+s+' before '+b);const d=await V.move_task(repo,EDITOR,id,s,b);if(d.undo)undo=d.undo;return d},
    day:async(repo)=>{const id=anyId();log.push('day '+id);return V.move_to_day(repo,EDITOR,id,'2027-01-1'+Math.floor(r()*9))},
    del:async(repo)=>{const id=anyId();log.push('delete '+id);maybeGone.add(id);for(const[e,t]of entries)if(t===id)entries.delete(e);await V.delete_task(repo,EDITOR,id)},
    entry:async(repo)=>{const id=anyId(),f=where(id),text=(f?'Z'+f.toUpperCase()+'E':'be')+(++counter)+' .';log.push('entry '+id+' '+text);await J.add_entry(repo,EDITOR,id,text);entries.set(text,id)},
    entryEdit:async(repo)=>{const id=anyId(),j=await ws.journal(id).catch(()=>null),e=j&&j.data&&pick(j.data.entries);if(!e)return;if(chance(.4)){log.push('entry gone '+id+' '+e.text);entries.delete(e.text);return J.delete_entry(repo,ADMIN,id,e.id,e)}
      const f=where(id),text=(f?'Z'+f.toUpperCase()+'E':'be')+(++counter)+' .';log.push('entry '+id+' '+e.text+' -> '+text);entries.delete(e.text);await J.edit_entry(repo,EDITOR,id,e.id,text,e);entries.set(text,id)},
    moveTo:async(repo)=>{const id=anyId(),to=pick(folders),agreed=chance(.8)?to:pick([undefined].concat(folders)),l=pick([null,undefined].concat(listIds().filter(x=>M.folderOf(m(),'list',x)===to)));log.push('move '+id+' to "'+to+'" list '+l+' agreed '+agreed);
      const journal=chance(.85)?pick(ANSWERS):undefined;log.push('   journal '+journal);if(agreed===to)goes(id,to,journal);agree={id,to:agreed};return V.move_to_folder(repo,EDITOR,id,to,l,agreed,undefined,journal)},
    copy:async(repo)=>{const tw=[...m().twins.entries()];const id=tw.length?pick(tw)[0]:anyId(),f=tw.length&&chance(.8)?pick(m().twins.get(id)).folder:pick(folders);const journal=chance(.8)?pick(ANSWERS):undefined;log.push('remove copy '+id+' in "'+f+'" journal '+journal);if(f)goes(id,where(id),journal);return V.remove_copy(repo,EDITOR,id,f,undefined,journal)},
    list:async(repo)=>{const id=pick(listIds().concat([null,null])),f=pick(folders),name=(id?M.folderOf(m(),'list',id):f)?'Z'+(id?M.folderOf(m(),'list',id):f).toUpperCase()+'L n'+(++counter):pick(['Work','Home','bl'+(++counter)]);log.push('list '+id+' '+name+' in "'+f+'"');return L.save_list(repo,EDITOR,id,{name,folder:f})},
    listMove:async(repo)=>{const a=pick(listIds()),b=pick(listIds().concat([null]));log.push('list move '+a+' '+b);return L.move_list(repo,EDITOR,a,b)},
    listDel:async(repo)=>{const a=pick(listIds());log.push('list delete '+a);return L.delete_list(repo,ADMIN,a)},
    defaults:async(repo)=>{log.push('defaults');return L.save_defaults(repo,ADMIN,{remind_before:Math.floor(r()*50)})},
    cal:async(repo)=>{const f=pick(folders.concat([undefined]));log.push('calendar "'+f+'"');return A.save_calendar(repo,EDITOR,pick(['events','todos']),f)},
    person:async(repo)=>{const id=pick(['3','4']);log.push('delete person '+id);return P.delete_person(repo,ADMIN,id)},
    refresh:async()=>{log.push('refresh');return ws.refresh()},
    outside:async()=>{const f=pick(folders),s=st[f],paths=Object.keys(s.files).filter(p=>/items/.test(p));if(!paths.length)return;const p=pick(paths),id=p.slice(12,-5);
      if(chance(.25)){log.push('outside delete '+f+' '+id);maybeGone.add(id);await s._remove(p)}else{log.push('outside edit '+f+' '+id);await s._write(p,s.files[p].text.replace(/title = "(\S+)[^"]*"/,'title = "$1 o'+(++counter)+'"'))}},
    down:async()=>{const f=pick(['x','y']);st[f].down=st[f].down?null:new Error('no drive');log.push('toggle down '+f+' -> '+!!st[f].down)},
    retry:async()=>{const f=pick(['x','y']);log.push('retry '+f);if(ws.folders().some(z=>z.key===f))return ws.retry(f)},
    reattach:async()=>{const f=pick(['x','y']);log.push('reattach '+f);await ws.detach(f);return ws.attach({key:f,name:f==='x'?'ZXFOLDER':'ZYFOLDER',storage:st[f],had:true})}
  };
  if(hangs)acts.slow=async()=>{const f=pick(['x','y']);st[f].slow=st[f].slow?0:pick([1,LIMIT*2,LIMIT*4]);log.push('slow '+f+' -> '+st[f].slow)};
  let agree=null;const legit={'':new Set(),x:new Set(),y:new Set()};const may=(f,id)=>allowed[f].has(id)||allowed[''].has(id);
  const names=Object.keys(acts),weights={slow:4,entry:5,entryEdit:2,edit:6,add:3,quick:4,board:4,moveTo:6,copy:3,outside:2,refresh:2};
  const bag=names.flatMap(k=>Array(weights[k]||1).fill(k));
  const fail=(what)=>{const e=new Error('seed '+seed+': '+what+'\n  '+log.slice(-25).join('\n  '));e.fuzz=true;throw e};
  for(let i=0;i<steps;i++){
    const name=pick(bag),mode=r();let count=0;const at=1+Math.floor(r()*8),late=chance(.5),forever=mode>.93;
    if(mode>.7)for(const s of[B,X,Y])s.cut=()=>{count++;return(count===at||(forever&&count>at))?(late?'after':'before'):null};
    let err=null;agree=null;
    try{await acts[name](chance(.15)?forced:ws)}catch(e){err=e;if(e.fuzz||/^LEAK/.test(e.message))fail(e.message);if(e.name!=='RepoError'&&!(e.errors&&e.blockers)&&!/^cut|^no drive/.test(e.message))fail('an error of the language in '+name+': '+e.stack)}
    for(const s of[B,X,Y])s.cut=null;
    log.push('   -> '+(err?(err.code||err.name)+' '+err.message.slice(0,90):'ok'));
    if(agree&&allowed[agree.to]&&st[agree.to].files[T(agree.id)])allowed[agree.to].add(agree.id);
    // 1. nothing of a restricted folder in another
    for(const f of['x','y'])for(const p of Object.keys(st[f].files)){const mm=/items\/(.+)\.toml$/.exec(p);if(mm&&!origin.has(mm[1]))origin.set(mm[1],f)}
    for(const f of folders){const text=Object.entries(st[f].files).filter(([p])=>!/journal/.test(p)).map(([p,x])=>p+'\n'+x.text).join('\n');
      for(const g of['x','y'])if(g!==f){const G=g.toUpperCase();
        // tokens of the folder itself: lists and its name
        if(new RegExp('r'+g+'l\\d|Z'+G+'L|Z'+G+'FOLDER').test(text))fail('a list or the name of '+g+' is in "'+f+'"');
        for(const[id,o]of origin)if(o===g&&!may(f,id)){
          if(text.includes('items/'+id+'.toml')||text.includes('task:'+id+'"'))fail('the id of '+id+' (of '+g+') is in "'+f+'"');
        }
        const titles=text.match(new RegExp('Z'+G+'[TNQG]\\d+','g'))||[];
        for(const t of titles){if(legit[f].has(t)||legit[''].has(t))continue;const ok=[...allowed[f],...allowed['']].some(id=>{const all=Object.values(st).map(s=>(s.files[T(id)]||{}).text||'').join('\n');return all.includes(t)});if(!ok)fail('the text '+t+' of '+g+' is in "'+f+'"');legit[f].add(t)}
      }
      if(f===''&&/"PLAN"|"Plan"/.test(text)&&![...allowed['']].length)fail('the spelling of a restricted tag is in the base')}
    for(const f of folders)for(const[p,x]of Object.entries(st[f].files)){const id=(/journal\/(.+)\.toml$/.exec(p)||[])[1];if(!id)continue;
      for(const t of tokens(x.text)){const of=/^task:/.test(t)?origin.get(t.slice(5))||'':t[1].toLowerCase();if(!of||of===f)continue;
        if(legit[f].has(t)||legit[''].has(t)||(/^task:/.test(t)&&may(f,t.slice(5)))||(told[f].get(id)||[]).includes(t)||(told[''].get(id)||[]).includes(t))continue;
        fail('the journal of '+id+' in "'+f+'" says '+t+' of '+of+'\n'+x.text)}}
    const said=folders.map(f=>Object.entries(st[f].files).filter(([p])=>/journal/.test(p)).map(([,x])=>x.text).join('\n')).join('\n');
    for(const[e,id]of entries)if(!said.includes('"'+e+'"'))fail('the entry '+e+' of '+id+' is in no folder');
    // 2. no task lost
    for(const id of alive)if(!maybeGone.has(id)&&!folders.some(f=>st[f].files[T(id)]))fail('the task '+id+' is in no folder');
    // 3. what is read again is what a new reading gives
    if(i%5===4||i===steps-1){const downs=[X.down,Y.down],slows=[X.slow,Y.slow];X.down=Y.down=null;X.slow=Y.slow=0;ws.limit=30000; // a busy computer is no silent share
      try{await ws.refresh();for(const f of ws.folders())if(f.state==='unavailable'||f.state==='read-only')await ws.retry(f.key)}catch(e){fail('refresh failed: '+e.stack)}
      const fresh=new Workspace(B,{});await fresh.load();for(const f of ws.folders())await fresh.attach({key:f.key,name:f.name,storage:st[f.key],had:true});
      const shape=w=>JSON.stringify([w.model.tasks.map(t=>[t.id,M.folderOf(w.model,'task',t.id),IO.serialize('task',t)]).sort(),w.model.lists.map(l=>[l.id,M.folderOf(w.model,'list',l.id)]).sort(),[...w.model.twins.keys()].sort(),w.model.problems.length,w.folders().map(z=>z.state+z.reason)]);
      if(Object.keys(forced).length!==3)fail('the object made from the workspace was changed: '+Object.keys(forced));if(shape(ws)!==shape(fresh))fail('the model is not what a new reading gives\n'+shape(ws)+'\n'+shape(fresh));
      X.down=downs[0];Y.down=downs[1];X.slow=slows[0];Y.slow=slows[1];if(hangs)ws.limit=LIMIT}
  }
  return log.length;
}

test('random sessions over three folders: nothing restricted in another folder, no task lost, the model as a new reading', async () => {
  const first = +process.env.SEED || 1, sessions = +process.env.SESSIONS || 40;
  let actions = 0;
  for (let seed = first; seed < first + sessions; seed++) actions += await session(seed, 60) / 2;
  assert.ok(actions > sessions * 50, String(actions));
});

// @relation(STO-0057, scope=function)
test('the same with folders that answer after the limit, or not in time to be asked again', async () => {
  const first = +process.env.SEED || 1001, sessions = +process.env.SESSIONS || 20;
  await Promise.all(Array.from({ length: sessions }, (_, i) => session(first + i, 60, true)));
});
