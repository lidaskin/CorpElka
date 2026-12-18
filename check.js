const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const server=require('node:child_process').spawn(process.execPath,['server.js'],{env:{...process.env,TREE_DB:':memory:',PORT:'8876'},stdio:['ignore','pipe','inherit']})
const base='http://127.0.0.1:8876'
;(async()=>{
 await new Promise(resolve=>server.stdout.once('data',resolve))
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const g=await b.newPage({viewport:{width:390,height:844}})
 for(const page of [p,g])page.on('pageerror',console.error)
 p.setDefaultTimeout(6000)
 await p.goto(base)
 await p.waitForSelector('#url[href]')
 await p.locator('aside img').evaluate(img=>img.decode())
 for(const [width,height] of [[390,844],[1920,1080],[1280,720]]){
   await p.setViewportSize({width,height})
   assert(await p.evaluate(()=>{
     const stage=document.querySelector('#stage').getBoundingClientRect()
     const bar=document.querySelector('footer').getBoundingClientRect()
     return bar.height===58 && Math.abs(stage.bottom-bar.top)<1 && stage.width>=Math.min(innerWidth,(innerHeight-58)*16/9)-1 && document.body.scrollWidth<=innerWidth
   }))
 }
 await p.click('#next')
 await p.waitForFunction(()=>document.querySelector('nav').scrollLeft>0)
 await p.click('#prev')
 await p.waitForFunction(()=>document.querySelector('nav').scrollLeft<1)
 const link=base+new URL(await p.locator('#url').getAttribute('href')).pathname
 await g.goto(link)
 await g.screenshot({path:'check-guest.png'})
 await g.locator('[type=file]').first().setInputFiles('tree.jpg')
 await g.click('#send',{timeout:4000})
 await p.waitForSelector('#list img')
 const screen=await b.newPage({viewport:{width:1280,height:720}})
 await screen.goto(base+'/screen')
 await screen.waitForTimeout(1200)
 await screen.screenshot({path:'check.png'})
 assert(await screen.evaluate(async()=>{
   const [x,y]=layout(1).order[0]
   const sample=()=>ctx.getImageData(x-100,y-100,200,200).data
   const before=sample()
   await new Promise(resolve=>setTimeout(resolve,480))
   return sample().some((value,i)=>value!==before[i])
 }))
 assert(await screen.evaluate(()=>{
   const visible=d=>{
     drawTrain(d)
     return rail.getImageData(250,780,1420,300).data.some(value=>value!==0)
   }
   return roofDigits==='2027' && visible(trainSpan/2) && visible(perimeter/4)
     && !visible(perimeter/2+trainSpan/2)
     && visible(perimeter*.75+trainSpan) && visible(perimeter+trainSpan/2)
 }))
 for(const [width,height] of [[1280,720],[1440,900],[1024,768]]){
   await screen.setViewportSize({width,height})
   assert(await screen.evaluate(()=>{
     const scene=document.querySelector('#stage>canvas').getBoundingClientRect()
     const qr=document.querySelector('aside').getBoundingClientRect()
     return scene.top===0 && scene.bottom===innerHeight && scene.left<=0 &&
       scene.right>=innerWidth && qr.right<=innerWidth && qr.bottom<=innerHeight
   }))
 }
 await p.screenshot({path:'check-host.png'})
 const dl=p.waitForEvent('download')
 await p.click('#save')
 const info=await require('sharp')(await (await dl).path()).metadata()
 assert.equal(info.width,1920)
 assert(await screen.evaluate(()=>{
   for(let n=1;n<=210;n++){
     const {order,r}=layout(n)
     if(order.length<n)return false
     for(const [i,[x,y]] of order.entries()){
       if(y+r>1080||y-r<0||x-r<0||x+r>1920)return false
       if(order.slice(0,i).some(([a,b])=>Math.hypot(x-a,y-b)<2*r))return false
     }
   }
   return true
 }))
 p.on('dialog',d=>d.accept(d.type()==='prompt'?'Test':undefined))
 await p.click('#close')
 await p.waitForSelector('#close:disabled')
 assert.equal((await fetch(link)).status,410)
 const closed=await (await fetch(base+'/state')).json()
 assert.equal(closed.status,'saving')
 const blocked=await fetch(base+'/manage/'+closed.id+'/reset/Test',{method:'POST',headers:{Origin:base,'X-Tree':'1'}})
 assert.equal(blocked.status,409)
 await p.waitForFunction(()=>!document.querySelector('#close').disabled,null,{timeout:150000})
 assert.equal((await (await fetch(base+'/state')).json()).status,'ready')
 await p.click('#reset')
 await p.waitForSelector('#list img',{state:'detached'})
 assert.equal((await fetch(link)).status,404)
 const saved=base+'/archive/'+closed.id+'/'
 const png=Buffer.from(await (await fetch(saved+'png')).arrayBuffer())
 assert.equal((await require('sharp')(png).metadata()).width,1920)
 const mp4=Buffer.from(await (await fetch(saved+'mp4')).arrayBuffer())
 assert.equal(mp4.toString('ascii',4,8),'ftyp')
 const video=require('node:child_process').spawnSync(require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'),
   ['-hide_banner','-i','pipe:0','-f','null','-'],{input:mp4,windowsHide:true})
 assert.equal(video.status,0)
 assert.match(video.stderr.toString(),/1280x720/)
 assert.match(video.stderr.toString(),/frame=\s*168\s/)
 console.log('PNG',png.length,'MP4',mp4.length)
 console.log('OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>server.kill())
