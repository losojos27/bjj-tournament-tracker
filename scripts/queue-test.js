// Headless test of the schedule engine (queue()) in index.html.
// Run: node scripts/queue-test.js   — exits non-zero on the first failed check.
// Uses its own small bracket, not a live results file, so it stays meaningful after the event.
const fs=require('fs'); const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const m=html.match(/<script id="app">([\s\S]*?)<\/script>/g);
if(!m||m.length!==1) throw new Error(`expected exactly one <script id="app"> block, found ${m?m.length:0}`);
const src=fs.readFileSync(path.join(__dirname,'..','events.js'),'utf8')+'\n'+m[0].replace(/^<script id="app">/,'').replace(/<\/script>$/,'');   // events.js is a classic script the page loads first

// ---- stubs: the engine never touches the DOM in queue(), but the script's top level references these
function load(location){
  let api=null;
  const el={innerHTML:'',addEventListener(){},classList:{toggle(){}},dataset:{},querySelector:()=>null,querySelectorAll:()=>[]};
  const window={QUEUE_TEST:a=>{api=a;},AppTheme:null,isSecureContext:false,scrollTo(){},addEventListener(){}};
  const document={querySelector:()=>el,querySelectorAll:()=>[],addEventListener(){},hidden:false,createElement:()=>({style:{},setAttribute(){},select(){},remove(){}}),body:{appendChild(){}},execCommand:()=>false};
  const localStorage={getItem:()=>null,setItem(){},removeItem(){}};
  new Function('window','document','localStorage','setInterval','fetch','navigator','location',src)(window,document,localStorage,()=>{},()=>new Promise(()=>{}),{},location);
  if(!api) throw new Error('index.html did not hand the engine to QUEUE_TEST');
  return api;
}
const api0=load({hostname:'losojos27.github.io',search:''}); const {queue,S,setData,setLive,SIM,forget,seen}=api0;

// ---- fixture: a men's division at the semifinal stage, a women's division at the quarterfinal stage
const P=(name,seed,team='Brazil')=>({name,seed,team});
const bout=(n,a,b,w=null,extra={})=>({n:String(n),a,b,w,decided:w!==null,result:null,winType:null,mat:null,video:null,...extra});
function fixture(){
  return {updated:new Date().toISOString(),event:{},mats:[],divs:[
    {id:'m99',name:'-99kg',sex:'m',kind:'pro',size:16,rounds:[
      {name:'R16',bouts:[1,2,3,4,5,6,7,8].map(i=>bout(i,P('R'+i+'a',i),P('R'+i+'b',17-i),0))},
      {name:'QF',bouts:[bout(57,P('R1a',1),P('R2a',9),0),bout(58,P('R3a',3),P('R4a',13),null),bout(59,P('R5a',5),P('R6a',11),0),bout(60,P('R7a',7),P('R8a',15),0)]},
      {name:'SF',bouts:[bout(77,P('R1a',1),null),bout(78,P('R5a',5),P('R7a',7))]},
      {name:'F',bouts:[bout(null,null,null)]}],
     third:bout(null,null,null)},
    {id:'w55',name:'W -55kg',sex:'w',kind:'pro',size:8,rounds:[
      {name:'QF',bouts:[bout(49,P('W1',1,'USA'),P('W8',8),0),bout(50,P('W5',5),P('W4',4),0),bout(51,P('W3',3),P('W6',6),0),bout(52,P('W7',7),P('W2',2),0)]},
      {name:'SF',bouts:[bout(85,P('W1',1,'USA'),P('W5',5)),bout(86,P('W3',3),P('W7',7))]},
      {name:'F',bouts:[bout(null,null,null)]}],
     third:bout(null,null,null)},
  ]};
}
const live=(n,matIdx,over=false,winner=null)=>({n:String(n),mat:'Mat '+(matIdx+1),matIdx,red:{},blue:{},clock:'4:00',period:'1',over,winner,updated:Date.now()});
const nums=q=>q.list.map(x=>x.bout&&x.bout.n);
let checks=0; const ok=(cond,msg)=>{ checks++; if(!cond) throw new Error('FAILED: '+msg); };
S.mats=3;

// A) no Flo lists, no live bout: block order across the assumed 3 mats, starting no earlier than the day's start
setData(fixture()); setLive({});
let q=queue();
ok(!q.floOrder && q.mode==='schedule' && q.matCount===3, 'A: fallback path reports schedule mode on 3 assumed mats');
ok(nums(q).slice(0,3).join()==='58,77,78', 'A: the unfought day-1 quarterfinal comes first, then the men\'s semis: '+nums(q));
ok(q.list.every(x=>x.at.getTime()>=new Date(2026,8,12,11,0).getTime()), 'A: nothing is projected before the first open day\'s start');
ok(!nums(q).includes('57') && !nums(q).includes('49'), 'A: decided bouts are not queued');
{ const lastSF=Math.max(...q.list.filter(x=>x.rName==='SF').map(x=>x.at.getTime()+20*60000)); const first3=Math.min(...q.list.filter(x=>x.rName==='3').map(x=>x.at.getTime()));
  ok(first3>=lastSF+30*60000, 'A: 3rd-place bouts start at least 30 min after the last semifinal ends'); }
// G) Flo trumps the assumed intermission: a live 3rd-place bout in progress means no gap is inserted
{ const d7=fixture(); setData(d7); setLive({'99':Object.assign(live(99,0),{round:'3rd Place'})}); const q7=queue();
  const lastSF=Math.max(...q7.list.filter(x=>x.rName==='SF').map(x=>x.at.getTime())); const first3=Math.min(...q7.list.filter(x=>x.rName==='3'&&!x.onMat).map(x=>x.at.getTime()));
  ok(first3<lastSF+50*60000, 'G: with a live 3rd-place bout on the feed, no 30-min gap is assumed'); }
// F) semis already over when the projection starts: no automatic gap (an intermission then is the break-until setting's job)
{ const d6=fixture(); for(const div of d6.divs) for(const r of div.rounds) if(r.name==='SF'||r.name==='QF') for(const b of r.bouts){ b.w=0; b.decided=true; }
  setData(d6); setLive({}); const q6=queue(); const first=q6.list[0];
  ok(first&&first.rName==='3'&&first.at.getTime()<=Date.now()+60000, 'F: with semis done, the first 3rd-place bout projects from now, not now+30: '+(first&&first.at.toTimeString().slice(0,5))); }

// B) Flo lists mats 1-2 only; a live bout is in progress on mat 3, which Flo lists nothing for
let d=fixture(); d.mats=[{name:'Mat 1',upcoming:[{n:'78'},{n:'86'}]},{name:'Mat 2',upcoming:[{n:'77'}]}];
setData(d); setLive({'85':live(85,2)});
q=queue();
ok(q.floOrder && q.mode==='live' && q.matCount===3, 'B: Flo-order path with the live mat counted: flo='+q.floOrder+' mode='+q.mode+' mats='+q.matCount);
const onMat1=q.list.filter(x=>x.mat===1&&!x.onMat).map(x=>x.bout.n);
ok(onMat1.slice(0,2).join()==='78,86', 'B: mat 1 runs Flo\'s listed bouts in Flo\'s order: '+onMat1);
ok(q.list.some(x=>x.mat===2&&x.bout.n==='77'), 'B: mat 2 gets its listed bout');
ok(q.list.some(x=>x.onMat&&x.bout.n==='85'&&x.mat===3), 'B: the live bout shows as on mat 3');
ok(q.list.some(x=>x.mat===3&&!x.onMat), 'B: a live-only mat still receives fallback bouts');

// C) Flo lists a bout whose block is tagged for the other day (the block tags are a guess): it must still be placed
d=fixture(); d.mats=[{name:'Mat 1',upcoming:[{n:'58'},{n:'77'}]}];
setData(d); setLive({});
q=queue();
ok(q.floOrder && q.matCount===1, 'C: only the one listed mat is in use');
ok(nums(q).slice(0,2).join()==='58,77', 'C: Flo\'s listed order is followed: '+nums(q));

// D) a live in-progress bout listed second on its mat: the entry listed before it counts as already run
d=fixture(); d.mats=[{name:'Mat 1',upcoming:[{n:'77'},{n:'78'},{n:'85'}]}];
setData(d); setLive({'78':live(78,0)});
q=queue();
ok(!nums(q).includes('77'), 'D: the bout listed before the live one is treated as run: '+nums(q));
ok(nums(q)[0]==='78' && q.list[0].onMat, 'D: the live bout leads the queue');

// E) a bout decided with no winner (double DQ) and a live-feed result both count as decided
d=fixture(); d.divs[0].rounds[2].bouts[1].decided=true;   // #78: decided, w null
setData(d); setLive({'85':live(85,0,true,0)});           // #85 finished per the live feed
q=queue();
ok(!nums(q).includes('78'), 'E: a decided-without-winner bout is not queued');
ok(!nums(q).includes('85'), 'E: a bout the live feed reports finished is not queued');
forget();

// I) the live feed holds only each mat's current bout: a finish seen there must survive the mat moving on,
//    until results.json confirms it (the bug the simulator found on Sept 21)
{ forget(); setData(fixture()); setLive({'85':live(85,0,true,0)});
  ok(!nums(queue()).includes('85'), 'I: a bout the live feed reports finished is not queued');
  setLive({'86':live(86,0)});                                  // the mat has moved on to its next bout; #85 is gone from the feed
  const qi=queue(); ok(!nums(qi).includes('85'), 'I: the finished bout stays decided after its mat moves on: '+nums(qi));
  ok(seen()===1, 'I: exactly one remembered finish');
  const d9=fixture(); const b85=d9.divs[1].rounds[1].bouts[0]; b85.w=1; b85.decided=true; setData(d9);   // results.json catches up (and disagrees: Flo wins)
  ok(seen()===0, 'I: a finish is forgotten once results.json confirms the bout');
  forget(); setLive({}); }
// H) simulation mode: only on a local/private host, and projected slot lengths shrink by the sim's speed
ok(SIM===false, 'H: the public site is not in sim mode');
ok(load({hostname:'losojos27.github.io',search:'?sim'}).SIM===false, 'H: ?sim does nothing on the public hostname');
ok(load({hostname:'192.168.1.20',search:'?sim=1'}).SIM===true && load({hostname:'evil.example.com',search:'?sim'}).SIM===false, 'H: ?sim works on a private address and not on an arbitrary host');
{ const pub=load({hostname:'losojos27.github.io',search:'?demo'}); ok(pub.DEMO===true && pub.SIM===false, 'H: ?demo enables the in-browser demo on the public site, without sim mode');
  ok(load({hostname:'localhost',search:'?sim&demo'}).DEMO===false, 'H: the server simulation wins when both are asked for');
  pub.S.mats=1; const d10=fixture(); d10.sim={speed:60,demo:true}; pub.setData(d10); pub.setLive({});
  const q10=pub.queue().list.filter(x=>x.rName==='SF'); ok(Math.abs((q10[1].at-q10[0].at)/1000-20)<1, 'H: demo projections scale with the demo speed too'); }
{ const simApi=load({hostname:'localhost',search:'?sim'}); ok(simApi.SIM===true, 'H: ?sim on localhost enables sim mode');
  simApi.S.mats=1; const d8=fixture(); d8.sim={speed:20}; simApi.setData(d8); simApi.setLive({});
  const q8=simApi.queue().list.filter(x=>x.rName==='SF'); const gap=(q8[1].at-q8[0].at)/1000;
  ok(Math.abs(gap-20*60/20)<1, 'H: at ×20 a 20-minute semifinal slot projects as 60 s of wall time, got '+gap+'s'); }

// J) result wording: Flo's times are cumulative; the live feed's score is red-blue and its overtime lives in `period`
{ const f=api0.fmtResult, lr=api0.liveResult;
  ok(f('SUB','0-0 14:17 TB1')==='submission at 14:17 · overtime' && f('SCORE','5-0 15:00 TB1')==='5-0 on points · overtime' && f('SCORE','0-0 15:00 TB1')==='won in overtime' && f('REF','0-0 14:17 TB1')==='referee decision · overtime' && f('FOR','0-0')==='forfeit' && f('SUB','6-0 6:53')==='submission at 6:53', 'J: finishes read as finishes, with the cumulative match time');
  const L=(w,score,period,winType)=>({over:true,winner:w,finalScore:score,period,winType});
  ok(lr(L(1,'0-3','1','SCORE'))==='3-0 on points', 'J: a blue (bottom-slot) win reads winner-first: '+lr(L(1,'0-3','1','SCORE')));
  ok(lr(L(0,'0-0','TB1','SCORE'))==='won in overtime' && lr(L(0,'0-0','TB1','REF'))==='referee decision · overtime', 'J: overtime reaches live-sourced results through the period field');
  ok(lr(L(0,null,'1',null))==='', 'J: a feed entry with no finish yields empty text, not dangling separators'); }

// K) an IBJJF event (?event=nogiworlds2026): the source gives every fight a mat and a time, so the queue is those
//    fights in time order with nothing projected; byes and decided fights are not in it; a waiting slot keeps the
//    site's own wording instead of a propagated name
{ const ib=load({hostname:'brackets.gracklefighter.com',search:'?event=nogiworlds2026'});
  const soon=m=>new Date(Date.now()+m*60000).toISOString();
  const B=(no,mat,at,a,b,extra={})=>({n:`d/${mat}/${no}`,no:String(no),a,b,w:null,decided:false,result:null,winType:null,mat,at,video:null,...extra});
  ib.setData({updated:new Date().toISOString(),event:{},mats:[],divs:[
    {id:'c1',name:'Adult Male Black Middle',sex:'m',kind:'ibjjf',size:3,done:false,third:null,rounds:[
      {name:'SF',bouts:[B(32,22,soon(30),P('Two',2,'Club B'),P('Three',3,'Club C')), B(36,22,soon(60),P('One',1,'Club A'),null,{bWait:'Defeated of Fight 32, Mat 22'})]},
      {name:'F',bouts:[B(39,22,soon(90),null,null,{aWait:'Winner of Fight 36, Mat 22',bWait:'Winner of Fight 32, Mat 22'})]}]},
    {id:'c2',name:'Adult Female Black Light',sex:'w',kind:'ibjjf',size:3,done:false,third:null,rounds:[
      {name:'SF',bouts:[B(1,5,soon(10),P('A',1,'X'),P('B',2,'Y')), {n:null,no:null,a:P('C',3,'X'),b:null,w:0,decided:true,bye:true,mat:null,at:null}]},
      {name:'F',bouts:[B(1,6,soon(45),null,P('C',3,'X'),{aWait:'Winner of Fight 1, Mat 5'})]}]},
  ]});
  const q=ib.queue();
  ok(q.mode==='source' && q.list.map(x=>x.bout.no+'@'+x.mat).join()==='1@5,32@22,1@6,36@22,39@22', 'K: IBJJF fights queue at the source\'s times, byes left out: '+q.list.map(x=>x.bout.no+'@'+x.mat).join());
  ok(q.list[3].b.tbd && q.list[3].b.label==='loser of mat 22 fight 32' && q.list[4].a.label==='winner of mat 22 fight 36', 'K: a waiting slot reads as the site words it');
  ok(q.list[2].b.name==='C' && q.list[2].mat===6, 'K: fight 1 on mat 6 is not fight 1 on mat 5');
  ok(api0.queue().mode!=='source', 'K: the default event still projects its own schedule');
  // the four drop-downs: changing one keeps as many of the others as exist
  const D=(id,name)=>({id,name,sex:'m',kind:'ibjjf',size:0,done:true,third:null,rounds:[{name:'F',bouts:[]}]});
  ib.setData({updated:new Date().toISOString(),event:{},mats:[],divs:[D('a','Adult Male Black Middle'),D('b','Adult Male Black Heavy'),D('c','Adult Female Black Middle'),D('d','Master 1 Male Black Heavy'),D('e','Master 1 Female Brown Light'),D('f','Juvenile 1 Male Blue Middle')]});
  ib.S.bracketDiv='a';
  ok(ib.pickByPart('weight','Heavy').id==='b', 'K: weight changed: same age, gender and belt');
  ok(ib.pickByPart('sex','Female').id==='c', 'K: gender changed: same age, belt and weight');
  ok(ib.pickByPart('age','Master 1').id==='d', 'K: age changed to one with no middleweight: gender and belt kept over weight');
  ib.S.follow=['cassio','six blades'];
  ok(ib.isFollow({name:'Cássio Felipe',team:'X'}) && ib.isFollow({name:'Someone',team:'Six Blades Jiu-Jitsu'}) && !ib.isFollow({name:'Someone',team:'X'}), 'K: a follow entry matches a name without its accents, or a team');
  ok(ib.pickByPart('belt','Brown').id==='e' && ib.pickByPart('belt','White')===null, 'K: the only brown division; a value no division has picks nothing');
  // a division of 32: two 16-slot brackets and a finals bracket, chosen by the fifth drop-down
  { const F=(n,nm)=>({n:'x/'+n,no:String(n),a:P(nm+'a',1,'T'),b:P(nm+'b',2,'T'),w:null,decided:false,mat:1,at:soon(n)});
    const big={id:'big',name:'Adult Male Blue Middle',sex:'m',kind:'ibjjf',size:32,done:false,third:null,rounds:[
      {name:'R32',bouts:Array.from({length:16},(_,i)=>F(i+1,'r'+i))},{name:'R16',bouts:Array.from({length:8},(_,i)=>F(20+i,'s'+i))},
      {name:'QF',bouts:Array.from({length:4},(_,i)=>F(30+i,'q'+i))},{name:'SF',bouts:[F(40,'u0'),F(41,'u1')]},{name:'F',bouts:[F(50,'f')]}]};
    ib.setData({updated:new Date().toISOString(),event:{},mats:[],divs:[big]}); ib.S.bracketDiv='big'; ib.S.follow=[];
    const shape=()=>ib.partCols(big).map(c=>c.r.name+':'+c.from+'-'+c.to).join();
    ok(ib.defaultPart(big)==='b0' && shape()==='R32:0-8,R16:0-4,QF:0-2,SF:0-1', 'K: nobody followed: bracket 1 of 2, four rounds of its own bouts: '+shape());
    ib.PART.big='b1'; ok(shape()==='R32:8-16,R16:4-8,QF:2-4,SF:1-2', 'K: bracket 2 of 2 is the second half of each round');
    ib.PART.big='fin'; ok(shape()==='F:0-1', 'K: the finals bracket is the rounds after the 16-slot brackets');
    ib.PART.big='all'; ok(shape()==='R32:0-16,R16:0-8,QF:0-4,SF:0-2,F:0-1', 'K: all brackets is the whole tree');
    ib.S.follow=['r11a']; ok(ib.defaultPart(big)==='b1', 'K: a followed fighter in the second half opens bracket 2');
    ib.S.follow=['fa']; ok(ib.defaultPart(big)==='fin', 'K: a followed fighter whose next fight is the final opens the finals'); }
  // what the browser read from IBJJF itself lies over an older synced file, and gives way to a newer one
  { const mk=(w,upd)=>({updated:new Date(upd).toISOString(),event:{},mats:[],divs:[{id:'c9',name:'Adult Male Black Light',sex:'m',kind:'ibjjf',size:2,done:false,third:null,rounds:[{name:'F',bouts:[B(7,3,soon(-5),P('X',1,'T'),P('Y',2,'T'),w===null?{}:{w,decided:true})]}]}]});
    const now=Date.now(); ib.setData(mk(null,now-240000)); ok(ib.queue().list.length===1, 'K: the synced file still has the fight to run');
    ib.FRESH.set('c9',{at:now-20000,rounds:mk(0,now).divs[0].rounds,done:true}); ib.setData(mk(null,now-240000));
    ok(ib.queue().list.length===0, 'K: a result read from IBJJF 20 s ago beats a synced file four minutes old');
    ib.setData(mk(1,now)); ok(ib.FRESH.size===0, 'K: a newer synced file wins and the browser\'s copy is dropped'); }
  // the line under the selector: who the division is for
  { const D2=name=>({id:name,name,sex:'m',kind:'ibjjf',size:0,done:true,third:null,rounds:[{name:'F',bouts:[]}]});
    const names=['Adult Male Black Rooster','Adult Male Black Middle','Adult Male Black Ultra Heavy','Juvenile 1 Male Blue Light','Master 3 Female Brown Light'];
    ib.setData({updated:'',event:{},mats:[],divs:names.map(D2),classes:{ages:{Adult:'2008 and earlier',Juvenile1:'2010'},weights:{'Adult/Male/Rooster':122.6,'Adult/Male/Light':162.6,'Adult/Male/Middle':175.6,'Adult/Male/Super Heavy':215,'Juvenile1/Male/Light':136}}});
    const line=n=>ib.classLine(D2(n));
    ok(line(names[1])==='age 18+ (born 2008 or earlier) · 162.6 to 175.6 lb', 'K: a middle class: the limit below to its own: '+line(names[1]));
    ok(line(names[0])==='age 18+ (born 2008 or earlier) · up to 122.6 lb' && line(names[2])==='age 18+ (born 2008 or earlier) · over 215 lb', 'K: the lightest and the unlimited top class: '+line(names[2]));
    ok(line(names[3])==='age 16 (born 2010) · up to 136 lb' && line(names[4])==='', 'K: one birth year; nothing known says nothing: '+line(names[3])); } }

console.log(`ALL QUEUE CHECKS PASSED (${checks} checks)`);
