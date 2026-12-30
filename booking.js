import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

export const purposes = {
  'Group study': [],
  'Thesis consultation': ['Adviser signature on the room-use form'],
  'Presentation practice': ['Faculty or adviser signature'],
  'Class activity': ['Faculty or adviser signature'],
  'Project meeting': [],
  'Office meeting': ['Office head approval']
};
export const common = ['Valid school or employee ID', 'Completed room-use form'];
export const maxDays = 30;
export const maxHours = 3;

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Manila is UTC+8. Keep the reservation date as a civil date, independent of host locale.
export function clock(now = new Date()) {
  const iso = new Date(now.getTime()+8*3600000).toISOString();
  return { today: iso.slice(0,10), hour: Number(iso.slice(11,13)) };
}
export function shift(day, days) {
  return new Date(Date.parse(day+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
}
export function validateDay(day, time) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(Date.parse(day)) || shift(day,0)!==day ||
      day < time.today || day > shift(time.today,maxDays)) {
    throw new AppError('Choose a valid date from today through the next 30 days.');
  }
}
export async function openDatabase(path, now = new Date()) {
  const db = new PGlite(path);
  await db.exec(await readFile(new URL('schema.sql',import.meta.url),'utf8'));
  const {today} = clock(now);
  // Only the first week contains demo conflicts. Never overwrite a real booking.
  await db.query(`INSERT INTO sample_blocks(room_id,day,hour)
    SELECT r, $1::date + d, h FROM generate_series(0,6) d
    CROSS JOIN (VALUES(1,10),(1,11),(1,15),(2,8),(2,13),(2,14),(3,9),(3,12),(3,16),
                      (4,11),(4,15),(5,9),(5,10),(5,16),(6,13),(6,14)) AS cells(r,h)
    WHERE NOT EXISTS(SELECT 1 FROM sample_blocks) ON CONFLICT DO NOTHING`,[today]);
  return db;
}
export async function schedule(db, day, member, time) {
  validateDay(day,time);
  const rooms = (await db.query('SELECT * FROM rooms ORDER BY id')).rows;
  const busy = (await db.query(`SELECT room_id,hour,false AS mine FROM sample_blocks WHERE day=$1
    UNION ALL SELECT room_id,hour,member_id=$2 FROM occupied WHERE day=$1`,[day,member || -1])).rows;
  return {rooms,busy,day,...time};
}

export async function reserve(db, member, input, now = ()=>new Date()) {
  const {room,day,start,hours,party,purpose,acknowledged} = input;
  if (![room,start,hours,party].every(Number.isSafeInteger) ||
      room<1 || room>999 || start<0 || start>23 || hours<1 || hours>maxHours || party<1)
    throw new AppError('Use whole hours, a duration of 1–3 hours and a positive group size.');
  if (typeof purpose!=='string' || !Object.hasOwn(purposes,purpose) || acknowledged!==true)
    throw new AppError('Select a purpose and review the preparation checklist.');

  return db.transaction(async tx=>{
    const time = clock(now());
    validateDay(day,time);
    if (day===time.today && start<=time.hour) throw new AppError('Choose a future start time.');
    const location = (await tx.query('SELECT * FROM rooms WHERE id=$1 FOR UPDATE',[room])).rows[0];
    if (!location) throw new AppError('Room not found.',404);
      if (party > location.capacity) {
      throw new AppError(
        location.name + ' Room fits up to ' + location.capacity +
        ' people. You selected ' + party + '. Choose a larger room or reduce your group size.'
      );
    }
    if (start<location.opens || start+hours>location.closes)
      throw new AppError('Your booking must fit within library hours.');
    const {rows} = await tx.query(`SELECT hour FROM sample_blocks WHERE room_id=$1 AND day=$2
      AND hour>=$3 AND hour<$4 UNION ALL SELECT hour FROM occupied WHERE day=$2
      AND (room_id=$1 OR member_id=$5) AND hour>=$3 AND hour<$4`,
      [room,day,start,start+hours,member]);
    if (rows.length) throw new AppError('This time overlaps another reservation. Select a different time.',409);

    const ref='RM-'+randomBytes(5).toString('hex').toUpperCase();
    await tx.query(`INSERT INTO bookings (ref,member_id,room_id,day,first_hour,hours,party,purpose)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,[ref,member,room,day,start,hours,party,purpose]);
    await tx.query(`INSERT INTO occupied(room_id,day,hour,ref,member_id)
      SELECT $1,$2,h,$3,$4 FROM generate_series($5::int,$6::int) h`,[room,day,ref,member,start,start+hours-1]);
    return {ref};
  });
}
export async function history(db,member) {
  return (await db.query(`SELECT ref,room_id,day::text,first_hour AS start,hours,party,purpose,
    cancelled_at IS NOT NULL AS cancelled FROM bookings WHERE member_id=$1 ORDER BY day,first_hour`,[member])).rows;
}
export async function cancel(db,member,ref,now=()=>new Date()) {
  return db.transaction(async tx=>{
    const time=clock(now());
    const result=await tx.query(`UPDATE bookings SET cancelled_at=NOW()
      WHERE ref=$1 AND member_id=$2 AND cancelled_at IS NULL AND
      (day>$3 OR (day=$3 AND first_hour>$4)) RETURNING ref`,[ref,member,time.today,time.hour]);
    if (!result.rows.length) throw new AppError('Only your own upcoming reservations can be cancelled.',409);
    await tx.query('DELETE FROM occupied WHERE ref=$1',[ref]);
    return {ref};
  });
}
