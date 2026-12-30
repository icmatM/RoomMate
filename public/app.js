import { artwork } from './room-art.js';
const $=s=>document.querySelector(s);
const main=$('main'), dialog=$('#modal');
const paths={
  book:'M12 21Q7 17 2 18V4q6-1 10 3 4-4 10-3v14q-6-1-10 3V7',
  cal:'M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1ZM7 3v5m10-5v5M3 10h18M8 14h2m3 0h2m-7 3h2',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l4 2',
  group:'M15 21v-2a6 5 0 0 0-12 0v2M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM17 5q6 3 0 7m1 3q4 1 4 6',
  pin:'M12 22S4 15 4 10a8 8 0 1 1 16 0c0 5-8 12-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  close:'M6 6l12 12M18 6 6 18',
  yes:'M4 12l5 5L20 6', arrow:'M5 12h14m-6-6 6 6-6 6',
  building:'M2 9l10-6 10 6H2Zm1 12h18M6 12v6m6-6v6m6-6v6',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a8 6 0 0 1 16 0v2',
  duration:'M8 3h8m-4 0v4m8 8a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 15l3-4',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v6m0-10v.5',
  down:'M4 9l8 8 8-8',out:'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5'
};
const icon=k=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const button=(action,label,cls='',arg='')=>`<button type="button" data-action="${action}" data-arg="${arg}" class="${cls}">${label}</button>`;
const options=(items,current)=>items.map(([value,label])=>`<option value="${safe(value)}" ${value===current?'selected':''}>${safe(label)}</option>`).join('');
const pretty=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const hour=h=>`${h%12||12} ${h<12?'AM':'PM'}`;
const range=b=>`${hour(b.start)} – ${hour(b.start+b.hours)}`;
const people=n=>n===1?'1 person':n+' people';
let state, history=[], view='find', filters={lib:'All libraries',party:4,start:-1,hours:1}, draft, resume, timer, locked=false;
const room=id=>state.rooms.find(r=>r.id===id);
const times=Array.from({length:10},(_,i)=>i+8);

async function request(path,data){
  const response=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json','X-RoomMate':'1'},body:JSON.stringify(data)}:{});
  const result=await response.json();
  if(!response.ok) throw Object.assign(new Error(result.error),{status:response.status});
  return result;
}
function notify(message){
  clearTimeout(timer);
  $('#toast').textContent=message; $('#toast').hidden=false;
  timer=setTimeout(()=>$('#toast').hidden=true,3200);
}
function openModal(title,content,mark=''){
  if(dialog.open) dialog.close();
  dialog.innerHTML=`<button class="x" aria-label="Close" data-action="close">${icon('close')}</button>
    ${mark}<h2 id="heading">${safe(title)}</h2>${content}<p role="alert" id="error"></p>`;
  dialog.showModal();
  dialog.scrollTop=0;
}
async function load(day){
  state=await request(day?'schedule?day='+encodeURIComponent(day):'schedule');
  if(!state.user) history=[];
}
async function navigate(page){
  dialog.close();
  await load(state?.day);
  if(page==='mine'&&!state.user){resume='mine';return auth()}
  if(page==='mine') history=await request('bookings');
  view=page;
  render();
  window.scrollTo(0,0);
}
function render(){
  const u=state.user;
  $('#nav').innerHTML=`<button class="brand" data-action="find"><img src="assets/book.svg" alt="">RoomMate</button>
   <nav>${button('find','Find a room',view==='find'?'active':'')}${button('mine','My bookings',view==='mine'?'active':'')}</nav>
   <div class="account">${button('guide',icon('info')+'<span>Booking guide</span>','guide')}
    ${u?button('account',`<b>${safe(u.fullname[0])}</b><span>${safe(u.fullname.split(' ')[0])}</span>${icon('down')}`,'profile'):button('login',icon('user')+'Sign in','solid')}</div>`;
  $('.guide').setAttribute('aria-label','Booking guide');
  if(view==='mine')return myBookings();
  const {lib,start,party,hours}=filters;
  const libraries=['All libraries',...new Set(state.rooms.map(r=>r.library))];
  main.innerHTML=`<div class="banner"><div class="wrap">
    <div class="copy"><div class="eyebrow">${icon('building')} MSU-IIT LIBRARIES</div>
    <h1>Find a room</h1><p>Check availability and reserve a space for your group.</p></div>
    <img class="campus" alt="" src="assets/campus.svg"></div></div>
    <div class="wrap">
    <section class="filters" aria-label="Room filters">
      <label>${icon('pin')}<span>Library</span><select id="lib">${options(libraries.map(l=>[l,l]),lib)}</select></label>
      <label>${icon('cal')}<span>Date</span><input id="date" type="date" value="${state.day}" min="${state.today}" max="${state.lastDay}" required></label>
      <label>${icon('group')}<span>Group size</span><select id="party">${options(Array.from({length:16},(_,i)=>[i+1,people(i+1)]),party)}</select></label>
      <label>${icon('clock')}<span>Start time</span><select id="start">${options([[-1,'Any time'],...times.map(t=>[t,hour(t)])],start)}</select></label>
      <label>${icon('duration')}<span>Duration</span><select id="hours">${options([[1,'1 hour'],[2,'2 hours'],[3,'3 hours']],hours)}</select></label>
    </section>
    <div id="results"></div></div>`;
  for(const id of ['lib','party','start','hours']){
    $('#'+id).onchange=e=>{filters[id]=id==='lib'?e.target.value:Number(e.target.value);results()};
  }
  $('#date').onchange=e=>run(async()=>{
    if(!e.target.checkValidity()){e.target.reportValidity(); e.target.value=state.day;return}
    const selected=e.target.value;
    try{await load(selected);render()}catch(err){e.target.value=state.day;throw err}
  });
  results();
}

// Show a start only when every hour fits. The server repeats these checks on submission.
function reason(r,t){
  if(state.day===state.today && t<=state.hour) return 'Past';
  if(t<r.opens || t+filters.hours>r.closes) return 'Closed';
  for(let h=t;h<t+filters.hours;h++){
    if(state.busy.some(b=>b.hour===h && b.mine))return 'In your bookings';
    if(state.busy.some(b=>b.hour===h && b.room_id===r.id))return 'Booked';
  }
  return '';
}
function results(){
  const {lib,party,start}=filters;
  const matching=state.rooms.filter(r=>(lib==='All libraries'||lib===r.library)&&r.capacity>=party);
  const slots=start===-1?times:[start];
  const available=matching.filter(r=>slots.some(t=>!reason(r,t)));
  const display=[...available,...matching.filter(r=>!available.includes(r))];
  const status=available.length+' room'+(available.length===1?'':'s')+' available';
  $('#results').innerHTML=`<div class="bar"><div><h2 aria-live="polite">${status}</h2>
    <p>${pretty(state.day)} · Select a start time to book</p></div>
    <div class="legend"><span>Available</span><span>Unavailable</span>${button('reset','Reset filters','link')}</div></div>
    ${available.length?'':`<div class="notice">No available rooms for this selection. Try a different date, time or group size.</div>`}
    <section class="grid">${display.map(r=>`<article class="card">
      <div class="picture">${artwork(r.id)}<span>${icon('group')} Up to ${r.capacity}</span></div>
      <div class="details"><h3>${r.name} Room</h3>
        <div class="meta">${r.library} · ${r.floor}</div>
        <p class="equipment">${r.facilities.split(',').join(' &nbsp;·&nbsp; ')}</p>
       <div class="slotHeading">Start times (${slots.filter(t => !reason(r,t)).length} available) <small>${hour(r.opens)} – ${hour(r.closes)}</small></div>
        <div class="slots">${slots.map(t=>{
          const why=reason(r,t);
          return `<button data-action="slot" data-arg="${r.id}:${t}" title="${why||'Available'}" aria-label="${r.name} Room, ${hour(t)}, ${why||'Available'}" ${why?'disabled':''}>${hour(t)}</button>`;
        }).join('')}</div>
      </div></article>`).join('')}</section>`;
}
function auth(mode='login'){
  const reg=mode==='register';
  openModal(reg?'Create a local profile':'Sign in to RoomMate',`
    <p class="sub">Campus project demo. Use fictional details and a new password. No university sign-in is connected.</p>
    ${reg?'':`<div class="demo"><b>Try a sample account</b><div class="row">${button('demo','Student · Alex','alt','DEMO-001')}${button('demo','Staff · Sam','alt','DEMO-002')}</div></div>`}
    <form data-form="${mode}">
    ${reg?`<label>Full name<input name="fullname" required minlength="2" maxlength="70" autocomplete="off"></label>
    <div class="row"><label>School or employee ID<input required name="school_id" minlength="4" maxlength="30" placeholder="2030-1234"></label>
    <label>College or office<input required name="office" minlength="2" maxlength="80" placeholder="CCS"></label></div>
    <label>MSU-IIT email<input required name="email" type="email" placeholder="sample@g.msuiit.edu.ph" maxlength="140"></label>`:
    '<label>School ID or MSU-IIT email<input name="account" autocomplete="username" required maxlength="140"></label>'}
    <label>Password<input type="password" autocomplete="${reg?'new-password':'current-password'}" name="password" minlength="8" maxlength="128" placeholder="At least 8 characters" required></label>
    <button class="solid full">${reg?'Create profile':'Sign in'}</button></form>
    ${button(reg?'login':'register',reg?'I already have an account':'Create a local profile','link full')}`);
}
async function signIn(data){
  await request('session',data);
  dialog.close();
  const next=resume;resume=null;
  await navigate(next==='mine'?'mine':'find');
  if(next==='book' && draft){
    const conflict=reason(room(draft.room),draft.start);
    if(conflict)return notify('That time is unavailable. Please select again.');
    bookingForm();
  }
}
function summary(b){
  const r=room(b.room||b.room_id);
  return `<div class="summary"><b>${r.name} Room</b> · ${r.library}, ${r.floor}
    <div>${pretty(b.day)} · ${range(b)} · ${people(b.party)}</div></div>`;
}
function checklist(purpose){
  return `<ul class="checks">${[...state.common,...state.purposes[purpose]].map(t=>`<li>${icon('yes')} ${t}</li>`).join('')}</ul>`;
}
function identity(){
  const u=state.user;
  return `<div class="identity"><b>${safe(u.fullname)}</b> · ${safe(u.school_id)}<br>${safe(u.office)} · ${safe(u.email)}</div>`;
}
function bookingForm(){
  openModal('Booking details',`${summary(draft)}
    <h4>Booked by</h4>${identity()}<form data-form="review">
    <label>Purpose<select name="purpose">${options(Object.keys(state.purposes).map(s=>[s,s]),draft.purpose)}</select></label>
    <p class="sub">Your profile supplies your ID, email and college or office. To change the date, group size or time, close this form and use the filters.</p>
    <button class="solid full">Review requirements ${icon('arrow')}</button></form>`);
}
function review(){
  openModal('Before you confirm',`${summary(draft)}<p>${draft.purpose}</p>
    <h4>Bring these to the library</h4>${checklist(draft.purpose)}
    <p class="sub">These sample requirements are for classroom use. No real room will be reserved.</p>
    <form data-form="confirm"><label class="agree"><input name="ack" type="checkbox" required> I have reviewed the schedule and checklist.</label>
    <div class="row">${button('back','Back','alt')}<button class="solid">Confirm booking</button></div></form>`);
}
function details(b,success=false){
  const upcoming=!b.cancelled && (b.day>state.today || (b.day===state.today && b.start>state.hour));
  openModal(success?'Booking confirmed':b.cancelled?'Cancelled booking':'Booking details',`
    <div class="code"><span>Reference code</span><b>${b.ref}</b></div>
    ${summary(b)}<p>${b.purpose}</p>${identity()}
    ${b.cancelled?'':`<h4>Preparation checklist</h4>${checklist(b.purpose)}`}
    <div class="row">${button('print','Print / PDF','alt')}${success?button('mine','My bookings','solid'):button('close','Done','solid')}</div>
    ${!success&&upcoming?button('cancel','Cancel booking','link full',b.ref):''}`,
    success?`<div class="success">${icon('yes')}</div>`:'');
}
function myBookings(){
  const list=history.map(b=>{
    const past=b.day<state.today, same=b.day===state.today;
    const status=b.cancelled?'Cancelled':past||(same&&b.start+b.hours<=state.hour)?'Completed':same&&b.start<=state.hour?'In progress':'Upcoming';
    return {...b,status};
  });
  const cards=items=>items.map(b=>`<article class="record">
    <div class="thumb">${artwork(b.room_id)}</div>
    <div class="body"><span class="pill ${b.status.split(' ')[0]}">${b.status}</span>
      <h3>${room(b.room_id).name} Room</h3>
      <div>${pretty(b.day)} · ${range(b)} · ${people(b.party)}</div>
      <div class="meta">${room(b.room_id).library} · ${b.purpose} · ${b.ref}</div>
    </div><div class="actions">${button('details','View details','alt',b.ref)}${b.status==='Upcoming'?button('cancel','Cancel booking','link',b.ref):''}</div></article>`).join('');
  const active=list.filter(b=>['Upcoming','In progress'].includes(b.status)), old=list.filter(b=>!active.includes(b)).reverse();
  main.innerHTML=`<div class="wrap history"><div class="bar"><h1>My bookings</h1>${button('find','Find a room','solid')}</div>
    <h2>Active (${active.length})</h2>${cards(active)||'<div class="notice">No active bookings. Choose a room and a time to get started.</div>'}
    <h2>History (${old.length})</h2>${cards(old)||'<p>Completed and cancelled reservations will appear here.</p>'}</div>`;
}
function guide(){
  openModal('Booking guide',`<h4>Choose your schedule</h4>
  <p>Check opening hours for each room. Choose a start time for up to three consecutive hours within the next 30 days. Crossed-out times are booked, past or outside operating hours.</p>
  <h4>Check the room capacity</h4><p>The group size includes you. Only rooms large enough for your group appear.</p>
  <h4>Before your visit</h4><p>Review the checklist for your purpose and keep the reference code. Open My bookings to print it or cancel before your start time.</p>
  <div class="notice">This classroom prototype uses illustrative rooms, hours and policies. It does not connect to the university booking system.</div>${button('close','Got it','solid full')}`);
}
async function action(key,arg){
  switch(key){
    case 'close':dialog.close();resume=null;break;
    case 'mine': case 'find':return navigate(key);
    case 'guide':return guide();
    case 'login':case 'register':return auth(key);
    case 'demo':return signIn({mode:'demo',account:arg});
    case 'account':return openModal('My profile',identity()+button('logout',icon('out')+'Sign out','solid full'));
    case 'logout':
      await request('logout',{});resume=null;draft=null;history=[];return navigate('find');
    case 'reset':
      filters={lib:'All libraries',party:4,start:-1,hours:1};await load();render();break;
    case 'slot':{
      const [id,start]=arg.split(':').map(Number);
      draft={room:id,day:state.day,start,party:filters.party,hours:filters.hours,purpose:'Group study'};
      if(!state.user){resume='book';return auth()}
      return bookingForm();
    }
    case 'back':return bookingForm();
    case 'details':return details(history.find(b=>b.ref===arg));
    case 'cancel':{
      const b=history.find(row=>row.ref===arg);
      return openModal('Cancel this booking?',summary(b)+'<p>This releases your time for another group. Your record will stay in History.</p>'+
        `<div class="row">${button('close','Keep booking','alt')}${button('release','Yes, cancel','solid',arg)}</div>`);
    }
    case 'release':
      await request('bookings/'+arg+'/cancel',{});
      await navigate('mine');notify('Booking cancelled. The time is available again.');break;
    case 'print':window.print();break;
  }
}
async function submit(form){
  const mode=form.dataset.form;
  const data=Object.fromEntries(new FormData(form));
  if(mode==='review'){draft.purpose=data.purpose;return review()}
  if(mode==='confirm'){
    const {ref}=await request('bookings',{...draft,acknowledged:data.ack==='on'});
    dialog.close();
    await navigate('mine');
    return details(history.find(b=>b.ref===ref),true);
  }
  await signIn({mode,...data});
}
async function run(operation){
  if(locked)return;
  locked=true;
  try{await operation()}
  catch(err){
    const message=err instanceof TypeError?'Server unavailable. Check that RoomMate is running.':err.message;
    if(err.status===409&&dialog.querySelector('[data-form="confirm"]')){
      dialog.close(); await load(state.day);render();notify(message);
    }else if(dialog.open){$('#error').textContent=message;$('#error').scrollIntoView({block:'nearest'})}
    else if(!state)main.textContent=message;
    else notify(message);
  }finally{locked=false}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');
  if(!b)return;
  if(!dialog.open)resume=null;
  run(()=>action(b.dataset.action,b.dataset.arg));
});
document.addEventListener('submit',e=>{e.preventDefault();run(()=>submit(e.target))});
dialog.addEventListener('cancel',()=>{resume=null});
run(async()=>{await load();render()});
