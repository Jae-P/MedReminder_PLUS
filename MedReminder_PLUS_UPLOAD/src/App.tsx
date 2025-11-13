import React, { useEffect, useState } from 'react'
import { v4 as uuid } from 'uuid'
import CameraCaptureMulti from './components/CameraCaptureMulti'
import { Medication, User } from './lib/types'
import { loadMeds, loadUser, saveMeds, saveUser, loadLog, saveLog } from './lib/store'
import { runOCRMultiple, parseDirections } from './lib/ocr'
import { scheduleLocalNotifications, requestNotifyPermission } from './lib/scheduler'
import { speak } from './lib/speech'

export default function App(){
  const [user,setUser]=useState<User|null>(null)
  const [meds,setMeds]=useState<Medication[]>([])
  const [log,setLog]=useState<any[]>([])
  const [ocrPreview,setOcrPreview]=useState('')
  const [ocrLoading,setOcrLoading]=useState(false)
  const [addOpen,setAddOpen]=useState(false)
  const [thumb,setThumb]=useState('')
  const [allPhotos,setAllPhotos]=useState<string[]>([])

  useEffect(()=>{(async()=>{ const u=await loadUser(); if(u) setUser(u); const m=await loadMeds(); setMeds(m); const l=await loadLog(); setLog(l) })()},[])

  function timeslotFor(t:string){ const [h]=t.split(':').map(Number); if(h<11)return 'AM'; if(h<15)return 'Noon'; if(h<19)return 'PM'; return 'Night' }

  async function saveProfile(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault(); const fd=new FormData(e.currentTarget)
    const u:User={ id:uuid(), name:String(fd.get('name')||'User'), birthdate:String(fd.get('dob')||''), timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone, preReminderMinutes:30, repeatReminderMinutes:10, maxRepeats:3 }
    await saveUser(u); setUser(u); await requestNotifyPermission()
  }

  async function onCapturedMany(blobs:Blob[], urls:string[]){
    setOcrLoading(true); setThumb(urls[0]); setAllPhotos(urls)
    try{ const text=await runOCRMultiple(blobs); setOcrPreview(text) }catch{ setOcrPreview('Could not read label. You can add details manually.') } finally{ setOcrLoading(false) }
  }

  async function confirmFromOCR(){
    const parsed=parseDirections(ocrPreview)
    const med:Medication={ id:uuid(), name:parsed.name, strength:parsed.strength, image:thumb, sourcePhotos:allPhotos, directionsRaw:parsed.directionsRaw, parsed:parsed.parsed, startDate:new Date().toISOString().slice(0,10), createdAt:new Date().toISOString() }
    const next=[...meds,med]; setMeds(next); await saveMeds(next); setAddOpen(false)
  }

  function addManual(){
    const med:Medication={ id:uuid(), name:'Medication', strength:'', image:thumb||'', sourcePhotos:allPhotos||[], parsed:{ dose:'1 tablet', frequency:'daily', times:['08:00'], spokenText:'Take one tablet daily at 8 AM.' }, startDate:new Date().toISOString().slice(0,10), createdAt:new Date().toISOString() }
    const next=[...meds,med]; setMeds(next); saveMeds(next); setAddOpen(false)
  }

  async function removeMed(id:string){ const next=meds.filter(m=>m.id!==id); setMeds(next); await saveMeds(next) }
  async function took(m:Medication){ const entry={medId:m.id,timeISO:new Date().toISOString(),action:'took'}; const next=[...log,entry]; setLog(next); await saveLog(next) }
  async function snooze(m:Medication){ const entry={medId:m.id,timeISO:new Date().toISOString(),action:'snooze'}; const next=[...log,entry]; setLog(next); await saveLog(next); setTimeout(()=>{ try{ new Notification(`Snooze: ${m.name}`,{body:'Time to take your medication.'}) }catch{} },10*60*1000) }

  useEffect(()=>{ if(user && meds.length) scheduleLocalNotifications(user,meds) },[user,meds])

  if(!user){
    return (<div className="container"><div className="headerbar"><div className="title"><span className="dot"></span><h1>MedReminder</h1></div><span className="tag">PLUS</span></div><div className="card"><h2>Quick setup</h2><form onSubmit={saveProfile} className="grid-2"><div><label>Your name</label><input name="name" placeholder="e.g., Jae-P" required/></div><div><label>Date of birth</label><input type="date" name="dob" required/></div><div className="toolbar"><button className="btn" type="submit">Continue</button></div><p className="notice">We store everything locally on this device. You control your data.</p></form></div><div className="footer">Tip: Add meds by snapping multiple photos while rotating the bottle.</div></div>)
  }

  return (<div className="container">
    <div className="headerbar"><div className="title"><span className="dot"></span><h1>Hi {user.name.split(' ')[0]} — Today</h1></div>
      <div className="toolbar"><button className="btn" onClick={()=>setAddOpen(true)}>+ Add medication</button><button className="btn secondary" onClick={()=>requestNotifyPermission()}>Enable notifications</button></div></div>

    {addOpen && (<div className="row"><div style={{flex:1,minWidth:280}}><CameraCaptureMulti onCaptureMany={onCapturedMany}/></div>
      <div style={{flex:1,minWidth:320}}><div className="card"><h2>OCR result</h2>{ocrLoading?<div className="notice">Reading label...</div>:(<textarea value={ocrPreview} onChange={e=>setOcrPreview(e.target.value)} rows={14} placeholder="Extracted text will appear here..." />)}
      <div className="toolbar" style={{marginTop:10}}><button className="btn" onClick={confirmFromOCR} disabled={!ocrPreview}>Confirm</button><button className="btn ghost" onClick={addManual}>Add manually</button></div>
      <p className="notice">Take 2–3 frames turning the bottle if some lines are missing.</p></div></div></div>)}

    <div className="card"><h2>Pillbox</h2>
      <div className="pillbox">{(['AM','Noon','PM','Night'] as const).map(slot=>(<div className="slot" key={slot}><h3>{slot}</h3>
        {meds.filter(m=>m.parsed.times.some(t=>timeslotFor(t)===slot)).map(m=>(<div className="med" key={m.id}>
          {m.image?<img className="thumb" src={m.image} alt=""/>:<div className="thumb" style={{background:'#0b2630'}}/>}
          <div style={{flex:1}}><strong>{m.name}</strong><br/><small>{m.strength||''} • {m.parsed.dose} • {m.parsed.times.join(', ')}</small>
            {m.parsed.spokenText ? <div><button className="btn ghost speak" onClick={()=>speak(m.parsed.spokenText!)}>🔊 Speak</button></div> : null}
          </div>
          <div className="toolbar"><button className="btn" onClick={()=>took(m)}>Took it</button><button className="btn secondary" onClick={()=>snooze(m)}>Snooze 10m</button><button className="btn ghost" onClick={()=>removeMed(m.id)}>Remove</button></div>
        </div>))}</div>))}</div>
    </div>

    <div className="footer">Reminders: 30 min before + at the time. For reliable background alerts, we’ll wrap with Capacitor later.</div>
  </div>)
}
