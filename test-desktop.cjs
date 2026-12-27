'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),{createAlarm}=require('./desktop/alarm.cjs');
const c={...E.defaults,alarm:true},d=Date.UTC(2026,11,28),a=E.anchors(d,c),due=a.today.times[1];
let t=due-1000,events=[];const s=createAlarm({now:()=>t,notify:e=>events.push(e)});
s.configure(c);t=due;assert.equal(s.tick().length,1);assert.equal(events[0].prayer,'Zuhur');t+=1000;assert.equal(s.tick().length,0);
t=due-1000;s.configure(c);t=due;assert.equal(s.tick().length,0); // no duplicates after settings sync
const due2=a.today.times[2];t=due2-6*E.MIN;s.configure({...c,lead:5});t=due2-5*E.MIN;assert.equal(s.tick().length,1);assert.equal(events[1].prayer,'Asar');
t=a.today.times[3]-1000;s.configure({...c,alarm:false});t+=1000;assert.equal(s.tick().length,0);
t=a.today.times[4]-1000;s.configure(c);t+=10*E.MIN;assert.equal(s.tick().length,0); // no stale notifications after sleep
const bad={...c,lat:90,lon:0,zone:'manual',tz:0};s.configure(bad);t+=1000;assert.equal(s.tick().length,0);
const raw=E.timetableHeader+'\n2026-12-27,04:00,05:30,12:00,15:00,18:00,19:00\n2026-12-28,04:00,05:30,12:01,15:00,18:00,19:00\n2026-12-29,04:00,05:30,12:00,15:00,18:00,19:00';
const imported={...c,timetable:E.importTimetable(raw,'Test only',c)},due3=E.schedule(d,imported).times[1];
t=due3-1000;s.configure(imported);t=due3;assert.equal(s.tick().length,1);assert.equal(events.at(-1).prayer,'Zuhur');
console.log('Desktop alarm: PASS (due, dedupe, lead, disabled, stale, invalid, import)');
