import fs from 'fs';
/* Logic checks for index.html. Run: node tests/logic.mjs   (no data, no browser) */
const s=fs.readFileSync(process.argv[2]||new URL('../index.html',import.meta.url),'utf8');
const grab=(start,end)=>{const i=s.indexOf(start);if(i<0)throw start;const j=s.indexOf(end,i);return s.slice(i,j+end.length)};
const src=[
 grab("const ymd=","\n"), grab("const today=",","), "_t=0;",
 grab("const dn=",";\n"),
 grab("function cutMs(d)","-1}"),
 grab("const addD=","slice(0,10)};"),
 grab("function wkWin(","return[s,addD(s,7)]}"),
 grab("const sWeek=",";\n"),
 grab("function walkTs()","Date.now()}"),
 grab("function histAdd(","slice(-60)}"),
 grab("function effAt(","src:'p6'}}"),
 grab("const p6Cut=","cutEnd=d=>cutMs(d);"),
 grab("function p6Val(a)","(u.af||''):'')}}"),
].join('\n');
let fake=Date.parse('2026-12-11T11:00:00+08:00');Date.now=()=>fake;
const env=new Function('ctx',`let {U,B,wDate,sid}=ctx;const p6Ms=()=>ctx.p6Ms();${src};return {sWeek,walkTs,histAdd,effAt,cutMs,p6Val,set:(k,v)=>{if(k==='wDate')wDate=v}}`);
let ok=0,bad=0;const eq=(n,a,b)=>{if(JSON.stringify(a)===JSON.stringify(b)){ok++}else{bad++;console.log('FAIL',n,a,b)}};
const ctx={U:{},B:{dd:'2026-12-09'},wDate:'2026-12-11',sid:x=>x};ctx.p6Ms=()=>0;
const E=env(ctx);ctx.p6Ms=()=>E.cutMs('2026-12-09');
// week numbers
eq('W Wed 18 Nov',E.sWeek('2026-11-18'),74);eq('W Wed 9 Dec',E.sWeek('2026-12-09'),77);
eq('W Thu 10 Dec',E.sWeek('2026-12-10'),78);eq('W Tue 15 Dec',E.sWeek('2026-12-15'),78);eq('W Wed 16 Dec',E.sWeek('2026-12-16'),78);eq('W Sat 12 Dec',E.sWeek('2026-12-12'),78);
// walk stamps
E.set('wDate','2026-12-11');eq('today stamp',E.walkTs(),fake);
E.set('wDate','2026-12-08');eq('past stamp = Tue 23:59 MYT',new Date(E.walkTs()+8*36e5).toISOString().slice(0,16),'2026-12-08T23:59');
eq('past stamp before 9 Dec cut-off', E.walkTs()<=E.cutMs('2026-12-09'),true);
// history order
const h=E.histAdd([{t:5},{t:9}],{t:7});eq('hist sorted',h.map(x=>x.t),[5,7,9]);
// effAt: a fix for last week (stamped 15 Dec) shows in last week's cut, not before
const a={id:'A1',st:'A',pct:10};const t1=Date.parse('2026-12-15T23:59:00+08:00'),t2=Date.parse('2026-12-17T10:00:00+08:00');
ctx.U.A1={st:'A',pct:50,pat:t2,hist:[{t:t1,st:'A',pct:30},{t:t2,st:'A',pct:50}]};
const U=ctx.U; // same object reference
eq('cut 16 Dec sees 30%',E.effAt(a,E.cutMs('2026-12-16')).pct,30);
eq('cut 23 Dec sees 50%',E.effAt(a,E.cutMs('2026-12-23')).pct,50);
eq('cut 9 Dec sees P6',E.effAt(a,E.cutMs('2026-12-09')).src,'p6');
// p6Val: what the next P6 export carries
const b={id:'B1',st:'A',pct:40};const tOld=Date.parse('2026-12-08T10:00:00+08:00'),tNew=Date.parse('2026-12-11T10:00:00+08:00'),tLate=Date.parse('2026-12-17T10:00:00+08:00');
ctx.U.B1={st:'A',pct:35,pat:tOld,hist:[{t:tOld,st:'A',pct:35}]};
eq('walk before P6 data date is not re-sent',E.p6Val(b),null);
ctx.U.B1={st:'A',pct:60,pat:tNew,hist:[{t:tOld,st:'A',pct:35},{t:tNew,st:'A',pct:60}]};
eq('walk after data date goes to P6',E.p6Val(b)?.pct,60);
ctx.U.B1={st:'A',pct:80,pat:tLate,hist:[{t:tOld,st:'A',pct:35},{t:tNew,st:'A',pct:60},{t:tLate,st:'A',pct:80}]};
eq('walk after next cut-off waits, earlier one goes',E.p6Val(b)?.pct,60);
ctx.U.B1={st:'A',pct:80,pat:tLate,hist:[{t:tOld,st:'A',pct:35},{t:tLate,st:'A',pct:80}]};
eq('only old + held entries: nothing to send',E.p6Val(b),null);
// Tuesday data date = same week as its Wednesday
{const C=new Function('B',grab("function cutMs(d)","-1}")+';const today=()=>"2026-12-30";'+grab("const p6Cut=","cutEnd=d=>cutMs(d);")+'return p6Cut()');
eq('Tue 29 Dec sends to 6 Jan',C({dd:'2026-12-29'}),'2027-01-06');eq('Wed 30 Dec sends to 6 Jan',C({dd:'2026-12-30'}),'2027-01-06');eq('Wed 23 Dec sends to 30 Dec',C({dd:'2026-12-23'}),'2026-12-30');}
// P6 export: new project ID each week, same WBS
const W=new Function(grab("const p6Next=",";\n")+'return{p6Next,wbsTo}')();
eq('next project',W.p6Next('PMX ROMP3&4-11'),'PMX ROMP3&4-12');eq('next keeps zero',W.p6Next('PMX ROMP3&4-09'),'PMX ROMP3&4-10');eq('next 04',W.p6Next('PMX ROMP3&4-04'),'PMX ROMP3&4-05');
eq('no number stays',W.p6Next('PMX ROMP3&4'),'PMX ROMP3&4');
eq('WBS path kept',W.wbsTo('PMX ROMP3&4-11.3.1.2','PMX ROMP3&4-12'),'PMX ROMP3&4-12.3.1.2');eq('root only',W.wbsTo('PMX ROMP3&4-11','PMX ROMP3&4-12'),'PMX ROMP3&4-12');
console.log(`${ok} pass, ${bad} fail`);process.exit(bad?1:0)
