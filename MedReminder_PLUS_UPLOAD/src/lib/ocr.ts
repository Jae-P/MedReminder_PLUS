import Tesseract from 'tesseract.js'
export async function runOCRonBlob(blob:Blob):Promise<string>{
  const worker = await Tesseract.createWorker({
    workerPath:'https://unpkg.com/tesseract.js@5.0.5/dist/worker.min.js',
    langPath:'https://unpkg.com/tesseract.js-core@5.0.0/lang-data',
    corePath:'https://unpkg.com/tesseract.js-core@5.0.0/tesseract-core.wasm.js'
  })
  const res = await worker.recognize(blob as any,'eng')
  await worker.terminate()
  return res.data.text
}
export async function runOCRMultiple(blobs:Blob[]):Promise<string>{ let merged=''; for(const b of blobs){ merged+='\n'+await runOCRonBlob(b) } return normalize(merged) }
function normalize(t:string){ return t.replace(/[|]/g,'I').replace(/\s{2,}/g,' ').replace(/[^\x20-\x7E\n]/g,'').trim() }
export function parseDirections(text:string){
  const lines=text.split(/\n+/).map(s=>s.trim()).filter(Boolean)
  let name='Medication'
  for(let i=0;i<lines.length;i++){ const l=lines[i]; if(/(\d+\s?(mg|mcg|ml|units)|tablet|tab|capsule)/i.test(l)){ name=(lines[i-1]||l).replace(/[^A-Za-z0-9 \-]/g,'').slice(0,60); break } }
  if(name==='Medication'&&lines.length) name=lines[0].replace(/[^A-Za-z0-9 \-]/g,'').slice(0,60)
  const strength=(text.match(/(\d+\s?(mg|mcg|ml|units))/i)?.[0]||'').trim()
  const lower=text.toLowerCase(); const times:string[]=[]
  const dose=((/take\s*(\d+)\s*(tablet|tab|capsule|caps|ml)?/i.exec(text)?.[1])||'1')+' '+((/take\s*\d+\s*(tablet|tab|capsule|caps|ml)/i.exec(text)?.[1])||'tablet')
  if(/twice\s*a\s*day|bid|2x|two\s*times\s*daily/i.test(text)) times.push('08:00','20:00')
  else if(/once\s*a\s*day|daily|qd/i.test(text)) times.push('08:00')
  else if(/every\s*(\d+)\s*hours?/i.test(lower)){ const n=parseInt(lower.match(/every\s*(\d+)\s*hours?/i)![1],10)||8; return { name, strength, directionsRaw:text, parsed:{ dose, frequency:'every-x-hours', times:['08:00'], everyXHours:n, spokenText:`${name} ${strength}. Take ${dose} every ${n} hours.` } } }
  else times.push('08:00')
  return { name, strength, directionsRaw:text, parsed:{ dose, frequency:'daily', times, spokenText:`${name} ${strength}. Take ${dose} at ${times.join(', ')}.` } }
}