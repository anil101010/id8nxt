import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

export function clean(input) {
  const seen = new Map()
  const report = {invalid:0, duplicates:0}
  for (const row of input) {
    const {date,requests,errors} = row ?? {}
    const service = typeof row?.service === 'string' && row.service.trim().toLowerCase()
    if (!service || typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date)
      || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date
      || ![requests,errors].every(Number.isSafeInteger) || errors<0 || errors>requests) {
      report.invalid++
      continue
    }
    const key = date+service
    if (seen.has(key)) report.duplicates++
    seen.set(key,{service,date,requests,errors})
  }
  return {rows:[...seen.values()].sort((a,b)=>a.date.localeCompare(b.date)),report}
}

function demo() {
  const names=['Gateway','Payments','Search','Identity','Storage','Messaging','Analytics','Billing']
  const volume=[71,49,57,43,38,26,31,17]
  const pattern=[83,90,87,99,96,72,68,92,101,96,106,103,82,79,102,109,97,112,107,91,83,108,115,111,119,126,98,94,118,132]
  const rows=pattern.flatMap((v,i)=>names.map((name,j)=>{
    const requests=Math.round(volume[j]*v*(100+9*Math.sin(i*2+j*4)))
    const rate=[.21,.53,.37,.18,.23,.42,.31,.16][j]+.07*Math.sin(i+j)+(j===1?Math.max(0,i-21)*.42:0)
    return {date:'2026-11-'+String(i+1).padStart(2,'0'),service:i===2?' '+name.toUpperCase():name,requests,errors:Math.round(requests*rate/100)}
  }))
  return [...rows,rows[2],{...rows[3],errors:-1}]
}

if (import.meta.url===pathToFileURL(process.argv[1]).href) {
  const file=process.env.USAGE_FILE
  const data=clean(file?JSON.parse(readFileSync(file,'utf8')):demo())
  if(!data.rows.length) throw Error('No valid usage records')
  const routes=new Map([['/api/usage',['application/json',JSON.stringify({...data,demo:!file})]]])
  for(const [name,type] of [['index.html','text/html'],['app.js','text/javascript'],['style.css','text/css']]){
    routes.set(name==='index.html'?'/':'/'+name,[type,readFileSync(new URL('./public/'+name,import.meta.url))])
  }
  const port=Number(process.env.PORT||3000)
  createServer((req,res)=>{
    const [type,body]=routes.get(req.url.split('?')[0])||[]
    res.writeHead(body?200:404,{'Content-Type':(type||'text/plain')+'; charset=utf-8'})
    res.end(body||'Not found')
  }).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
}
