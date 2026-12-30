import express from 'express';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { openDatabase, reserve, cancel, schedule, history, clock, shift,
         AppError, purposes, common, maxDays, maxHours } from './booking.js';

const derive = promisify(scrypt);
const profile = 'id,fullname,school_id,office,email';
function value(input, key, min, max) {
  const raw=input[key];
  const text=typeof raw==='string' ? (key==='password'?raw:raw.trim()) : '';
  if (text.length<min || text.length>max) throw new AppError('Check your '+key.replace('_',' ')+'.');
  return text;
}

async function register(db,body) {
  const name=value(body,'fullname',2,70), office=value(body,'office',2,80);
  const id=value(body,'school_id',4,30).toUpperCase(), email=value(body,'email',8,140).toLowerCase();
  if (!/^[A-Z0-9-]+$/.test(id) || id.startsWith('DEMO-'))
    throw new AppError('Enter a school ID using letters, digits or hyphens.');
  if (!/^[a-z0-9._+-]+@(?:g\.)?msuiit\.edu\.ph$/.test(email))
    throw new AppError('Use a sample @g.msuiit.edu.ph or @msuiit.edu.ph email.');
  const salt=randomBytes(16).toString('hex');
  const key=await derive(value(body,'password',8,128),salt,64);
  const result=await db.query(`INSERT INTO members(fullname,school_id,office,email,passhash)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING ${profile}`,
    [name,id,office,email,salt+':'+key.toString('hex')]);
  if(!result.rows.length) throw new AppError('Email or school ID already registered.',409);
  return result.rows[0];
}
async function login(db,body) {
  const login=value(body,'account',4,140);
  const {rows}=await db.query(`SELECT ${profile},passhash FROM members WHERE
    (school_id=$1 OR email=$2) AND passhash IS NOT NULL`,[login.toUpperCase(),login.toLowerCase()]);
  const [salt,hash]=(rows[0]?.passhash || 'unknown:').split(':');
  const key=await derive(value(body,'password',8,128),salt,64);
  if(!hash || !timingSafeEqual(key,Buffer.from(hash,'hex'))) throw new AppError('Incorrect sign-in details.',401);
  delete rows[0].passhash;
  return rows[0];
}

export function application(db,now=()=>new Date()) {
  const app=express(), sessions=new Map();
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    res.set('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    res.set('X-Content-Type-Options','nosniff');
    res.set('Referrer-Policy','no-referrer');
    next();
  });
  app.use(express.static(fileURLToPath(new URL('./public/',import.meta.url)),{index:'index.html'}));
  app.use('/api',express.json({limit:'12kb'}),(req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(req.method!=='GET' && (!req.is('application/json') || req.get('X-RoomMate')!=='1' ||
        !req.body || Array.isArray(req.body))) return next(new AppError('Invalid request.'));
    for(const [token,s] of sessions) if(s.until<=Date.now()) sessions.delete(token);
    req.token=(req.headers.cookie||'').match(/(?:^|;\s*)roommate=([a-f0-9]{64})(?:;|$)/)?.[1];
    req.member=sessions.get(req.token)?.user;
    next();
  });
  const signedIn=(req,res,next)=>req.member ? next() : next(new AppError('Sign in to manage bookings.',401));
  app.get('/api/schedule',async(req,res)=>{
    const time=clock(now());
    const day=req.query.day??shift(time.today,time.hour>=17?1:0);
    res.json({...await schedule(db,day,req.member?.id,time),user:req.member||null,
              purposes,common,maxDays,maxHours,lastDay:shift(time.today,maxDays)});
  });
  app.post('/api/session',async(req,res)=>{
    const body=req.body;
    let user;
    if(body.mode==='demo' && ['DEMO-001','DEMO-002'].includes(body.account)){
      user=(await db.query(`SELECT ${profile} FROM members WHERE school_id=$1 AND passhash IS NULL`,[body.account])).rows[0];
    }else if(body.mode==='register') user=await register(db,body);
    else if(body.mode==='login') user=await login(db,body);
    if(!user) throw new AppError('Choose a valid account.');
    sessions.delete(req.token);
    const token=randomBytes(32).toString('hex'), maxAge=8*60*60*1000;
    sessions.set(token,{user,until:Date.now()+maxAge});
    res.cookie('roommate',token,{httpOnly:true,sameSite:'strict',maxAge});
    res.json(user);
  });
  app.post('/api/logout',(req,res)=>{
    sessions.delete(req.token);
    res.clearCookie('roommate').json({ok:true});
  });
  app.get('/api/bookings',signedIn,async(req,res)=>res.json(await history(db,req.member.id)));
  app.post('/api/bookings',signedIn,async(req,res)=>res.status(201).json(await reserve(db,req.member.id,req.body,now)));
  app.post('/api/bookings/:ref/cancel',signedIn,async(req,res)=>res.json(await cancel(db,req.member.id,req.params.ref,now)));
  app.use((req,res)=>res.status(404).json({error:'Not found.'}));
  app.use((err,req,res,next)=>{
    if(err instanceof AppError) return res.status(err.status).json({error:err.message});
    if(err.code==='23505') return res.status(409).json({error:'Time already reserved. Refresh the schedule.'});
    if(err.status===400 || err.status===413) return res.status(err.status).json({error:'Invalid input.'});
    console.error('Server error',err.code || err.name);
    res.status(500).json({error:'Could not complete this action. Check the server.'});
  });
  return app;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.PORT||3010);
  const url='http://127.0.0.1:'+port+'/';
  console.log('Starting RoomMate. Please keep this window open.');
  const db=await openDatabase(process.env.ROOMMATE_DB || join(homedir(),'.roommate-library-v1').replaceAll('\\','/'));
  const server=application(db).listen(port,'127.0.0.1',()=>{
    console.log('RoomMate is ready at '+url+'  |  Ctrl+C to stop');
    if(process.argv.includes('--open') && process.platform==='win32')
      spawn('cmd.exe',['/c','start','',url],{stdio:'ignore',windowsHide:true});
  });
  server.on('error',async err=>{
    console.error(err.code==='EADDRINUSE'?'Port is busy. Check for an open RoomMate window.':err.message);
    await db.close();
    process.exitCode=1;
  });
  const stop=()=>server.close(async()=>{await db.close();process.exit(0)});
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
}
