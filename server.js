const http = require('node:http')
const fs = require('node:fs')
const {networkInterfaces} = require('node:os')
const {randomUUID} = require('node:crypto')
const {DatabaseSync} = require('node:sqlite')
const sharp = require('sharp')
const qr = require('qrcode')
const port = Number(process.env.PORT || 8787)
const addresses = Object.entries(networkInterfaces()).flatMap(([name,list]) =>
  list.filter(i=>i.family==='IPv4' && !i.internal).map(i=>({ip:i.address,name})))
  .sort((a,b)=>Number(/vpn|virtual|xray|tun/i.test(a.name))-Number(/vpn|virtual|xray|tun/i.test(b.name)))
const db = new DatabaseSync(process.env.TREE_DB || 'tree.sqlite')
db.exec('PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS event(id TEXT, title TEXT, closed INTEGER); CREATE TABLE IF NOT EXISTS photos(id INTEGER PRIMARY KEY AUTOINCREMENT, data BLOB)')
const current = ()=>db.prepare('SELECT * FROM event').get()
db.exec(`CREATE TABLE IF NOT EXISTS archive(
  id TEXT PRIMARY KEY,title TEXT NOT NULL,created INTEGER NOT NULL,
  total INTEGER NOT NULL,png BLOB,mp4 BLOB)`)
const archived=id=>db.prepare('SELECT mp4 IS NOT NULL AS ready FROM archive WHERE id=?').get(id)
let exporting=false, failed=false
async function finalize(event){
  if(exporting || archived(event.id)?.ready)return
  exporting=true
  failed=false
  try{
    const video=await require('./export')(port,event.id,photo=>{
      db.prepare('UPDATE archive SET png=? WHERE id=?').run(photo,event.id)
    })
    db.prepare('UPDATE archive SET mp4=? WHERE id=?').run(video,event.id)
  }catch(err){
    failed=true
    console.error('Ошибка экспорта:',err.message.slice(0,600))
  }finally{exporting=false}
}
function archivePage(){
  const rows=db.prepare('SELECT id,title,created,total,png IS NOT NULL AS photo,mp4 IS NOT NULL AS video FROM archive ORDER BY created DESC').all()
  const html=rows.map(row=>{
    const title=row.title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    const link=ext=>`<a href="/archive/${row.id}/${ext}" download>Скачать ${ext.toUpperCase()}</a>`
    return `<section><h2>${title}</h2><p>${new Date(row.created).toLocaleString('ru-RU')} · Фото гостей — ${row.total}</p><p style="line-height:4">${row.photo?link('png'):''} ${row.video?link('mp4'):failed?'Ошибка сборки. Повторите на пульте.':'Сохраняем файлы…'}</p></section>`
  }).join('')
  return `<!doctype html><html lang="ru"><meta charset="utf-8"><title>Архив мероприятий</title>
  ${exporting?'<meta http-equiv="refresh" content="4">':''}<link rel="stylesheet" href="/style.css">
  <h1>Архив мероприятий</h1>${html||'<p>Архив пока пуст</p>'}</html>`
}
function reset(title){
  db.exec('BEGIN; DELETE FROM photos; DELETE FROM event')
  db.prepare('INSERT INTO event VALUES(?,?,0)').run(randomUUID(),title)
  db.exec('COMMIT')
}
if(!current()) reset('С Новым годом!')
const ids = ()=>db.prepare('SELECT id FROM photos ORDER BY id').all().map(row=>row.id)
const busy = new Set()
const cooldown = new Map()
const assets = {'/tree.jpg':'image/jpeg','/style.css':'text/css','/guest.js':'text/javascript'}
http.createServer({requestTimeout:20000},async (req,res)=>{
  const path = req.url, ip=req.socket.remoteAddress, host=req.headers.host
  const local=ip==='127.0.0.1' && ['localhost:'+port,'127.0.0.1:'+port].includes(host)
  const event=current()
  const send=(data,status=200,type='text/plain')=>{
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"})
    res.end(data)
  }
  const file=(name,type)=>send(fs.readFileSync(name),200,type)
  const missing=()=>send('Ссылка недействительна',404)
  try {
    if(req.method==='GET'){
      if(Object.hasOwn(assets,path)) return file(path.slice(1),assets[path])
      if(path==='/join/'+event.id) return event.closed?send('Приём фото завершён',410):file('guest.html','text/html')
      if(!local) return missing()
      if(path==='/' || path==='/screen') return file('index.html','text/html')
      if(path==='/show.js') return file('show.js','text/javascript')
      if(path==='/archive')return send(archivePage(),200,'text/html')
      const saved=path.match(/^\/archive\/([a-f0-9-]{36})\/(png|mp4)$/)
      if(saved){
        const [,id,ext]=saved
        const row=db.prepare('SELECT '+ext+' AS data FROM archive WHERE id=?').get(id)
        if(!row?.data)return missing()
        res.setHeader('Content-Disposition','attachment; filename="tree-'+id+'.'+ext+'"')
        return send(row.data,200,ext==='png'?'image/png':'video/mp4')
      }
      if(path==='/state'){
        const status=event.closed?(archived(event.id)?.ready?'ready':failed?'failed':'saving'):null
        return send(JSON.stringify({...event,ids:ids(),addresses,port,status}),200,'application/json')
      }
      const addr=addresses.find(a=>path==='/qr/'+a.ip)
      if(addr) return send(await qr.toBuffer('http://'+addr.ip+':'+port+'/join/'+event.id,{width:500,margin:4}),200,'image/png')
      if(/^\/photo\/\d+$/.test(path)){
        const photo=db.prepare('SELECT data FROM photos WHERE id=?').get(Number(path.slice(7)))
        return photo?send(photo.data,200,'image/jpeg'):missing()
      }
      return missing()
    }
    if(req.method!=='POST' || req.headers.origin!=='http://'+host) return send('Нет доступа',403)
    if(local && path.startsWith('/manage/'+event.id+'/') && req.headers['x-tree']==='1'){
      const op=path.split('/')[3]
      if(op==='close'){
        if(!event.closed){
          db.exec('BEGIN')
          try{
            db.prepare('INSERT INTO archive(id,title,created,total) VALUES(?,?,?,?)').run(event.id,event.title,Date.now(),ids().length)
            db.exec('UPDATE event SET closed=1; COMMIT')
          }catch(err){db.exec('ROLLBACK');throw err}
        }
        void finalize(event)
        return send('OK')
      }
      if(event.closed && (op!=='reset'||!archived(event.id)?.ready))return send('Мероприятие закрыто. Дождитесь сохранения файлов.',409)
      if(op==='reset') reset(decodeURIComponent(path.split('/')[4]||'').trim().slice(0,60)||'С Новым годом!')
      else if(op==='title') db.prepare('UPDATE event SET title=?').run(decodeURIComponent(path.split('/')[4]).slice(0,60))
      else if(op==='remove') db.prepare('DELETE FROM photos WHERE id=?').run(Number(path.split('/')[4]))
      else return missing()
      return send('OK')
    }
    if(path!=='/join/'+event.id || event.closed) return send('Приём фото завершён',410)
    if(busy.size>=12 || busy.has(ip) || cooldown.get(ip)>Date.now()) return send('Попробуйте через несколько секунд',429)
    if(req.headers['content-type']!=='image/jpeg' || !(Number(req.headers['content-length'])<=800000)) return send('Нужен снимок JPEG',400)
    busy.add(ip)
    try{
      const chunks=[]
      for await(const part of req) chunks.push(part)
      const input=Buffer.concat(chunks)
      if(input[0]!==255 || input[1]!==216) return send('Неверный формат',400)
      const jpg=await sharp(input,{limitInputPixels:1048576}).resize(480,480).jpeg({quality:90}).toBuffer()
      const now=current()
      if(now.id!==event.id || now.closed) return send('Приём фото завершён',410)
    if(ids().length>=210) return send('На ёлке уже 210 игрушек',409)
      db.prepare('INSERT INTO photos(data) VALUES(?)').run(jpg)
      cooldown.set(ip,Date.now()+3000)
      send('OK')
    } finally {busy.delete(ip)}
  } catch {send('Не удалось обработать запрос',400)}
}).listen(port,'0.0.0.0',()=>{
  console.log('http://127.0.0.1:'+port)
  const event=current()
  if(event.closed){
    db.prepare('INSERT OR IGNORE INTO archive(id,title,created,total) VALUES(?,?,?,?)').run(event.id,event.title,Date.now(),ids().length)
    void finalize(event)
  }
})
