import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {application} from '../server.js';
import {openDatabase} from '../booking.js';

const now=()=>new Date('2026-12-29T23:15:00Z'); // 7:15 AM Manila, December 30
let db, server, path, url, student, staff;
const base={room:1,day:'2026-12-31',start:8,hours:2,party:4,purpose:'Group study',acknowledged:true};
async function start(){
  db=await openDatabase(path,now());
  server=application(db,now).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  url='http://127.0.0.1:'+server.address().port+'/api/';
}
async function stop(){
  await new Promise(resolve=>server.close(resolve));
  await db.close();
}
async function api(path, cookie='', data) {
  const res=await fetch(url+path,{method:data?'POST':'GET',
    headers:{cookie,'X-RoomMate':'1','Content-Type':'application/json'},body:JSON.stringify(data)});
  return {status:res.status,body:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
const demo=async account=>(await api('session','',{mode:'demo',account})).cookie;
before(async()=>{
  path=(await mkdtemp(join(tmpdir(),'roommate-test-'))).replaceAll('\\','/');
  await start();
  student=await demo('DEMO-001');
  staff=await demo('DEMO-002');
});
after(async()=>{await stop();await rm(path,{recursive:true,force:true})});

test('Public availability exposes no student identity',async()=>{
  const {body}=await api('schedule');
  assert.equal(body.today,'2026-12-30');
  assert.equal(body.rooms.length,6);
  assert.ok(body.busy.length>0);
  assert.ok(!JSON.stringify(body).includes('Reyes'));
  assert.equal((await api('bookings','',base)).status,401);
});
test('Registration, duplicate protection, sign in by ID or email and sign out',async()=>{
  const details={mode:'register',fullname:'Test Person',office:'Demo',school_id:'2030-0001',email:'room.test@g.msuiit.edu.ph',password:'sample-only'};
  assert.equal((await api('session','',{...details,email:'test@example.org'})).status,400);
  assert.equal((await api('session','',details)).status,200);
  assert.equal((await api('session','',details)).status,409);
  for(const account of [details.email,details.school_id]){
    const login=await api('session','',{mode:'login',account,password:details.password});
    assert.equal(login.status,200);
    assert.equal(login.body.passhash,undefined);
    await api('logout',login.cookie,{});
    assert.equal((await api('bookings',login.cookie)).status,401);
  }
});
test('Operating hours, capacity, current time, dates, purpose and acknowledgement',async()=>{
  for(const invalid of [{start:7},{start:17},{hours:0},{hours:4},{hours:1.5},{party:0},{party:9},
    {day:'2026-12-29'},{day:'2026-13-11'},{day:'2027-02-01'},{purpose:'Unknown'},{acknowledged:false}]){
    assert.equal((await api('bookings',staff,{...base,...invalid})).status,400,JSON.stringify(invalid));
  }
  assert.equal((await api('bookings',student,{...base,start:9})).status,409);
});
test('Two simultaneous requests for one time lead to exactly one confirmation',async()=>{
  const results=await Promise.all([student,staff].map(c=>api('bookings',c,base)));
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
  const winner=results[0].status===201 ? student:staff;
  const loser=winner===student ? staff:student;
  const ref=results.find(r=>r.status===201).body.ref;
  assert.match(ref,/^RM-[0-9A-F]{10}$/);
  assert.equal((await api('bookings',loser)).body.length,0);
  assert.equal((await api('bookings',loser,{...base,start:9,hours:1})).status,409);
  assert.equal((await api('bookings',winner,{...base,room:4})).status,409);
  assert.equal((await api('bookings/'+ref+'/cancel',loser,{})).status,409);
  assert.equal((await api('bookings/'+ref+'/cancel',winner,{})).status,200);
  assert.equal((await api('bookings',winner)).body[0].cancelled,true);
  assert.equal((await api('bookings',loser,base)).status,201);
});
test('Three hours allowed and a reservation may start at the exact previous end',async()=>{
  const request={...base,room:3,day:'2027-01-10',hours:3};
  assert.equal((await api('bookings',student,request)).status,201);
  assert.equal((await api('bookings',staff,{...request,start:11})).status,201);
});
test('History and availability persist after closing and reopening PostgreSQL',async()=>{
  const previous=(await api('bookings',student)).body;
  await stop();
  await start();
  const session=await demo('DEMO-001');
  assert.deepEqual((await api('bookings',session)).body,previous);
  const grid=await api('schedule?day=2027-01-10',session);
  assert.equal(grid.body.busy.filter(s=>s.mine).length,3);
});

test('A stale date or time cannot be booked or cancelled after the start',async()=>{
  const {reserve,cancel}=await import('../booking.js');
  const asOf=()=>new Date('2027-01-12T03:15:00Z'); // 11:15 AM Manila
  const earlier=()=>new Date('2027-01-12T01:00:00Z');
  const uid=(await db.query("SELECT id FROM members WHERE school_id='DEMO-001'")).rows[0].id;
  const input={...base,day:'2027-01-12',start:11};
  await assert.rejects(reserve(db,uid,input,asOf),/future start/);
  const {ref}=await reserve(db,uid,input,earlier);
  await assert.rejects(cancel(db,uid,ref,asOf),/upcoming/);
});


test('Narra accepts 8 people and rejects 9 for the same time', async () => {
  const user = await demo('DEMO-001');
  const slot = { ...base, room: 1, day: '2027-01-15', start: 9, hours: 1 };

  const tooMany = await api('bookings', user, { ...slot, party: 9 });
  assert.equal(tooMany.status, 400);

  const exact = await api('bookings', user, { ...slot, party: 8 });
  assert.equal(exact.status, 201);
});


test('Acacia explains the 12-person limit and allows a corrected booking', async () => {
  const user = await demo('DEMO-001');
  const slot = { ...base, room: 2, day: '2027-01-16', start: 9, hours: 1 };

  const rejected = await api('bookings', user, { ...slot, party: 13 });
  assert.equal(rejected.status, 400);
  assert.match(rejected.body.error, /Acacia Room fits up to 12 people/);
  assert.match(rejected.body.error, /You selected 13\b/);

  const corrected = await api('bookings', user, { ...slot, party: 12 });
  assert.equal(corrected.status, 201);
});
