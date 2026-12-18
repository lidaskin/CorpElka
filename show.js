const $=s=>document.querySelector(s), canvas=$('canvas'), ctx=canvas.getContext('2d')
const display=location.pathname==='/screen', net=$('select'), title=$('input')
document.body.classList.toggle('screen',display)
if(display) canvas.onclick=()=>document.documentElement.requestFullscreen()
else {
  const rail=$('nav')
  function arrows(){
    $('#prev').disabled=rail.scrollLeft<1
    $('#next').disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-1
  }
  function slide(direction){
    rail.scrollBy({left:direction*rail.clientWidth*.8,behavior:'smooth'})
  }
  $('#prev').onclick=()=>slide(-1)
  $('#next').onclick=()=>slide(1)
  rail.onscroll=arrows
  rail.onwheel=e=>{
    if(e.ctrlKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return
    e.preventDefault()
    rail.scrollLeft+=e.deltaY
  }
  new ResizeObserver(arrows).observe(rail)
  new MutationObserver(arrows).observe(rail,{childList:true,subtree:true,attributeFilter:['hidden']})
}
for(let i=0;i<90;i++){
  const flake=document.createElement('i')
  flake.style.cssText='left:'+Math.random()*100+'%;opacity:'+Math.random()*.8+';animation-duration:'+(7+Math.random()*14)+'s;animation-delay:-'+Math.random()*25+'s'
  $('#snow').append(flake)
}
let state, frame, selected, pictures=new Map()
function load(src){
  const image=new Image()
  image.src=src
  return image.decode().then(()=>image)
}
const background=load('/tree.jpg')
function layout(count){
  let rows=5
  while(rows*(rows+1)/2<count) rows++
  const step=(rows>6?695:635)/(rows-1), slots=[]
  for(let i=0;i<rows;i++){
    for(let j=0;j<=i;j++)slots.push([960+(j-i/2)*step*1.12,(rows>6?160:185)+i*step])
  }
  // Spread early arrivals across the full tree.
  const order=[]
  let index=slots.findIndex(([x,y])=>x===960 && y>=490)
  while(slots.length){
    order.push(slots.splice(index,1)[0])
    index=Math.floor((index+slots.length*.618)%slots.length)
  }
  return {order,r:step*.49}
}
function ballSprite(image,r){
  const tile=document.createElement('canvas')
  tile.width=tile.height=Math.ceil(r*4)
  const ctx=tile.getContext('2d'),x=tile.width/2,y=x
  r=x/1.4
  ctx.save()
  ctx.translate(x,y)
  ctx.beginPath()
  ctx.arc(0,0,r*.77,0,Math.PI*2)
  ctx.strokeStyle='#ffe2a0'
  ctx.lineWidth=r*.045
  ctx.stroke()
  ctx.clip()
  ctx.drawImage(image,-r*.77,-r*.77,r*1.54,r*1.54)
  ctx.restore()
  ctx.drawImage(glassLayer,x-r*1.4,y-r*1.4,r*2.8,r*2.8)
  return tile
}
function rimReflection(){
  const tile=document.createElement('canvas')
  tile.width=tile.height=280
  const c=tile.getContext('2d')
  c.translate(140,140)
  for(const angle of [0,Math.PI]){
    c.save()
    c.rotate(angle)
    if(angle)c.globalAlpha=.55
    const glow=c.createLinearGradient(0,-62,0,62)
    ;['#ffb14500','#ffbf5390','#fffde8','#ffe4a8aa','#ff9e3900'].forEach((color,i)=>glow.addColorStop(i/4,color))
    c.strokeStyle=glow
    c.shadowColor='#ffbb46'
    c.shadowBlur=12
    for(const [radius,width] of [[95,7],[80,2]]){
      c.lineWidth=width
      c.beginPath()
      c.arc(0,0,radius,-.82,.82)
      c.stroke()
    }
    c.fillStyle='#fffef4'
    c.beginPath()
    c.ellipse(94,0,5,11,0,0,Math.PI*2)
    c.fill()
    c.restore()
  }
  return tile
}
const reflection=rimReflection()
function ball(tile,x,y,r,id,now){
  const phase=id*2.39996
  const swing=trainMotion.matches?0:.044*Math.sin(now*(.00125+.00008*(id%7))+phase)
  ctx.save()
  ctx.translate(x,y-r*1.22)
  ctx.rotate(swing)
  ctx.translate(0,r*1.22)
  ctx.drawImage(tile,-r*1.4,-r*1.4,r*2.8,r*2.8)
  const light=phase+(trainMotion.matches?0:now*(.00068+.00005*(id%5)))
  ctx.rotate(light)
  ctx.globalAlpha=.76+.21*Math.sin(light*3)
  ctx.drawImage(reflection,-r*1.4,-r*1.4,r*2.8,r*2.8)
  ctx.restore()
}
const greeting=document.createElement('div')
greeting.id='greeting'
$('#stage').append(greeting)
const faces=Array.from({length:2},()=>{
  const face=document.createElement('canvas')
  face.width=640
  face.height=340
  greeting.append(face)
  return face
})
function drawGreeting(){
  const c=faces[0].getContext('2d')
  c.clearRect(0,0,640,340)
  c.font='bold 98px Georgia'
  c.textAlign='center'
  const lines=['']
  for(const word of state.title.split(/\s+/)){
    if(lines.at(-1)&&c.measureText(lines.at(-1)+word).width>584&&lines.length<3)lines.push('')
    lines[lines.length-1]+=word+' '
  }
  const gold=c.createLinearGradient(0,0,0,220)
  gold.addColorStop(0,'#ffdb85')
  gold.addColorStop(.5,'#fff6d8')
  gold.addColorStop(1,'#ffca69')
  c.fillStyle=gold
  c.shadowColor='#ff9b3888'
  c.shadowBlur=14
  if(lines.length===3)c.font='bold 80px Georgia'
  lines.forEach((s,i)=>c.fillText(s.trim(),320,94+i*(lines.length===3?87:104),584))
  c.save()
  c.translate(320,[0,151,257,310][lines.length])
  c.strokeStyle='#ffe4a0'
  c.lineWidth=3
  c.lineCap='round'
  c.lineJoin='round'
  c.beginPath()
  for(let i=0;i<6;i++){
    c.moveTo(0,0)
    c.lineTo(0,-24)
    for(const y of [8,15]){
      c.moveTo(-6,-y-5)
      c.lineTo(0,-y)
      c.lineTo(6,-y-5)
    }
    c.rotate(Math.PI/3)
  }
  c.stroke()
  c.restore()
  const back=faces[1].getContext('2d')
  back.clearRect(0,0,640,340)
  back.drawImage(faces[0],0,0)
}
// Свет сцены рассчитываем один раз, до отрисовки портретов.
function stageLighting(){
  const layer=canvas.cloneNode()
  const c=layer.getContext('2d')
  function ellipse(y,rx,ry,stops){
    c.save()
    c.translate(960,y)
    c.scale(rx,ry)
    const gradient=c.createRadialGradient(0,0,0,0,0,1)
    for(const [at,color] of stops)gradient.addColorStop(at,color)
    c.fillStyle=gradient
    c.fillRect(-2,-12,4,24)
    c.restore()
  }
  ellipse(535,1050,930,[[0,'#08010600'],[.44,'#08010600'],[.74,'#08010682'],[1,'#040003e8']])
  // Рассеянный луч расширяется к полу сцены.
  for(let y=0;y<1080;y++){
    const t=y/1080, half=210+565*t
    const beam=c.createLinearGradient(960-half,0,960+half,0)
    beam.addColorStop(0,'#ffe7b000')
    beam.addColorStop(.24,'#ffe7b0ce')
    beam.addColorStop(.5,'#fff2ce')
    beam.addColorStop(.76,'#ffe7b0ce')
    beam.addColorStop(1,'#ffe7b000')
    c.globalAlpha=.24*(1-t)**2+.035
    c.fillStyle=beam
    c.fillRect(0,y,1920,1)
  }
  c.globalAlpha=1
  ellipse(0,295,190,[[0,'#fff6d665'],[1,'#ffde9800']])
  ellipse(1020,680,105,[[0,'#ffcc7330'],[.74,'#ffce821f'],[1,'#ffce8200']])
  return layer
}
const lighting=stageLighting()
// Продолжаем складки бархата за рамку сцены, не растягивая ёлку.
function extendCurtains(){
  const backdrop=document.createElement('canvas')
  backdrop.id='curtains'
  backdrop.setAttribute('aria-hidden','true')
  document.body.append(backdrop)
  const c=backdrop.getContext('2d')
  function resize(){
    const rect=canvas.getBoundingClientRect()
    const w=backdrop.width=document.documentElement.clientWidth
    const h=backdrop.height=Math.round(rect.bottom)
    if(rect.top>0){
      c.drawImage(canvas,0,0,1920,3,0,0,w,rect.top+1)
      const shade=c.createLinearGradient(0,0,0,rect.top)
      shade.addColorStop(0,'#100003e0')
      shade.addColorStop(1,'#10000300')
      c.fillStyle=shade
      c.fillRect(0,0,w,rect.top)
    }
    if(rect.left>0){
      const side=rect.left+1
      c.setTransform(-1,0,0,1,w,0)
      c.drawImage(canvas,0,0,300,1080,w-side,0,side,h)
      c.drawImage(canvas,1620,0,300,1080,0,0,side,h)
    }
  }
  new ResizeObserver(resize).observe(document.body)
  resize()
}
// Овальный путь в плоскости пола. Продольная ось каждого вагона идёт по касательной.
const railway=canvas.cloneNode()
railway.style.cssText='position:absolute;top:0;pointer-events:none'
canvas.after(railway)
const rail=railway.getContext('2d')
const trackRadius=622, depth=345, pitch=.21, trackY=986
// Контуры крайних коробок и ветвей закрывают дальнюю половину пути.
const behindTree=new Path2D('M0 0 H1920 V1080 H0 Z M405 1000 V948 L427 935 L450 938 V900 L491 887 L504 824 V790 H1410 L1434 864 V930 L1462 918 L1488 937 V1000 Z')
function trackPoint(a,d=0){
  return [960+(trackRadius+d)*Math.sin(a),trackY+(depth+d)*Math.cos(a)*pitch]
}
function line(c,a,b,color,width){
  c.strokeStyle=color
  c.lineWidth=width
  c.beginPath()
  c.moveTo(...a)
  c.lineTo(...b)
  c.stroke()
}
function drawTrack(){
  ctx.save()
  ctx.clip(behindTree,'evenodd')
  for(let i=0;i<144;i++){
    const a=i*Math.PI/72
    line(ctx,trackPoint(a,-29),trackPoint(a,29),'#210f0a',6)
    line(ctx,trackPoint(a,-28),trackPoint(a,28),'#94572d',3)
  }
  for(const d of [-17,17]){
    for(const [dy,w,color] of [[2,5,'#1d1011'],[0,3,'#a97742'],[-1,1.3,'#ffe1a0']]){
      ctx.beginPath()
      ctx.ellipse(960,trackY+dy,trackRadius+d,(depth+d)*pitch,0,0,Math.PI*2)
      ctx.strokeStyle=color
      ctx.lineWidth=w
      ctx.stroke()
    }
  }
  ctx.restore()
}
// Таблица длины пути нужна для постоянной скорости и одинаковых зазоров в поворотах.
const pathAngles=[0]
let perimeter=0
for(let i=1;i<=2000;i++){
  const a=i*Math.PI/1000
  perimeter+=Math.hypot(trackRadius*Math.cos(a),depth*Math.sin(a))*Math.PI/1000
  while(pathAngles.length<=perimeter)pathAngles.push(a)
}
const roofDigits='2027'
const trainSpan=118*roofDigits.length
function carriage(a,index,travel,c){
  const [x,y]=trackPoint(a)
  const angle=Math.atan2(-depth*Math.sin(a),trackRadius*Math.cos(a))
  const u=Math.cos(angle),v=Math.sin(angle),side=u>=0?1:-1
  const p=(s,h,z=0)=>[x+s*u-z*v,y-h+(s*v+z*u)*pitch]
  function polygon(points,color){
    c.fillStyle=color
    c.beginPath()
    for(const point of points)c.lineTo(...point)
    c.closePath()
    c.fill()
  }
  function box(l,r,b,t,w,color,top,end){
    const z=side*w,edge=v>0?r:l
    const grad=c.createLinearGradient(x,y-t,x,y-b)
    grad.addColorStop(0,top)
    grad.addColorStop(.17,color)
    grad.addColorStop(1,end)
    polygon([p(l,b,z),p(r,b,z),p(r,t,z),p(l,t,z)],grad)
    polygon([p(edge,b,-w),p(edge,b,w),p(edge,t,w),p(edge,t,-w)],end)
    polygon([p(l,t,-w),p(r,t,-w),p(r,t,w),p(l,t,w)],top)
  }
  function gold(l,r,b,t,w){box(l,r,b,t,w,'#e4932f','#fff2ab','#9c5113')}
  function red(l,r,b,t,w){box(l,r,b,t,w,'#d22420','#ff7750','#680509')}
  function enamel(l,r,b,t,w){box(l,r,b,t,w,'#17493b','#529579','#05241e')}
  function dark(l,r,b,t,w){box(l,r,b,t,w,'#30242b','#76615a','#110e13')}
  function lamp(point,r){
    const [lx,ly]=point
    c.fillStyle='#fff4a8'
    c.shadowColor='#ffad25'
    c.shadowBlur=12
    c.beginPath()
    c.arc(lx,ly,r,0,Math.PI*2)
    c.fill()
    c.shadowBlur=0
  }
  c.fillStyle='#140503ad'
  c.beginPath()
  c.ellipse(x,y+1,Math.abs(u)*54+17,6+Math.abs(v)*6,0,0,Math.PI*2)
  c.fill()
  dark(-61,61,9,13,5)
  red(-51,51,13,21,21)
  gold(-51,51,20,23,22)
  if(index){
    const paint=index%2?enamel:red
    paint(-46,46,23,59,18)
    gold(-47,47,32,35,19)
    for(let i=-33;i<=33;i+=22){
      const z=19*side
      polygon([p(i-7,39,z),p(i+7,39,z),p(i+7,54,z),p(i-7,54,z)],'#ffda72')
      line(c,p(i,39,z),p(i,54,z),'#85420d',1.6)
      lamp(p(i,48,z),2)
    }
    gold(-50,50,59,62,21)
    dark(-51,51,62,68,22)
    red(-46,46,68,71,16)
    gold(-34,34,25,27,19)
    gold(-22,22,71,75,8)
    // На передней дуге последний вагон находится слева.
    const digit=roofDigits[roofDigits.length-index]
    c.save()
    c.translate(x,y-75)
    c.transform(Math.max(.16,Math.abs(u)),side*v*pitch,0,1,0,0)
    c.font='900 58px Arial'
    c.textAlign='center'
    c.lineJoin='round'
    c.lineWidth=5
    c.strokeStyle='#4b1904'
    c.strokeText(digit,2,1)
    c.fillStyle='#aa5509'
    c.fillText(digit,2,1)
    const foil=c.createLinearGradient(0,-43,0,0)
    ;['#fffbd1','#ffc545','#fff3ad','#e99516','#ffdc67'].forEach((color,i)=>foil.addColorStop(i/4,color))
    c.lineWidth=1.5
    c.strokeStyle='#fff0ae'
    c.strokeText(digit,0,0)
    c.fillStyle=foil
    c.fillText(digit,0,0)
    c.restore()
  }else{
    enamel(-10,43,23,49,16)
    for(const i of [-8,16,39])gold(i,i+3,23,50,17)
    dark(26,37,50,67,6)
    gold(23,40,65,70,9)
    red(23,40,70,74,9)
    gold(0,10,50,58,6)
    red(-46,-9,23,69,19)
    gold(-43,-12,40,65,20)
    dark(-40,-15,43,63,21)
    lamp(p(-27,53,22*side),6)
    gold(-51,-4,69,72,22)
    enamel(-53,-3,72,79,23)
    gold(43,48,29,44,9)
    lamp(p(49,37),6)
  }
  for(const s of [-33,0,33]){
    const [wx,wy]=p(s,11,side*20)
    c.save()
    c.translate(wx,wy)
    c.scale(Math.max(.23,Math.abs(u)),1)
    for(const [radius,color] of [[12,'#150f13'],[10,'#ffc056'],[8,'#a51813'],[3,'#fff0ae']]){
      c.fillStyle=color
      c.beginPath()
      c.arc(0,0,radius,0,Math.PI*2)
      c.fill()
    }
    for(let j=0;j<3;j++){
      const phase=side*travel/12+j*Math.PI/3
      const dx=8*Math.cos(phase),dy=8*Math.sin(phase)
      line(c,[-dx,-dy],[dx,dy],'#f6ae45',1.5)
    }
    c.restore()
  }
}
function drawTrain(distance,railContext=rail){
  if(railContext===rail)rail.clearRect(250,780,1420,300)
  const cars=Array.from({length:roofDigits.length+1},(_,i)=>({i,a:pathAngles[Math.floor((distance+perimeter-i*118)%perimeter)]}))
  cars.sort((a,b)=>Math.cos(a.a)-Math.cos(b.a))
  for(const car of cars){
    railContext.save()
    if(Math.cos(car.a)<0)railContext.clip(behindTree,'evenodd')
    carriage(car.a,car.i,distance,railContext)
    railContext.restore()
  }
}
const trainMotion=matchMedia('(prefers-reduced-motion: reduce)')
const trainStart=performance.now()
let trainLast=-100
function animateTrain(now){
  if(now-trainLast>=33){
    drawTrain(trainSpan/2+(now-trainStart)*.115)
    trainLast=now
  }
  if(!trainMotion.matches)requestAnimationFrame(animateTrain)
}
animateTrain(trainStart)
trainMotion.onchange=()=>{if(!trainMotion.matches)requestAnimationFrame(animateTrain)}
let scenery
function render(bg,fresh=[]){
  cancelAnimationFrame(frame)
  drawGreeting()
  const {order,r}=layout(state.ids.length)
  const tiles=state.ids.map(id=>ballSprite(pictures.get(id),r))
  if(!scenery){
    // Keep the star at the top and extend the side curtains to fill the frame.
    const w=bg.naturalWidth,h=bg.naturalHeight,edge=Math.round(w*.15)
    ctx.drawImage(bg,0,0,edge,h,0,0,369,1030)
    ctx.drawImage(bg,edge,0,w-2*edge,h,369,0,1182,1030)
    ctx.drawImage(bg,w-edge,0,edge,h,1551,0,369,1030)
    ctx.drawImage(bg,0,h-10,edge,10,0,1030,369,50)
    ctx.drawImage(bg,edge,h-10,w-2*edge,10,369,1030,1182,50)
    ctx.drawImage(bg,w-edge,h-10,edge,10,1551,1030,369,50)
    ctx.drawImage(lighting,0,0)
    drawTrack()
    if(!display&&!$('#curtains'))extendCurtains()
    scenery=canvas.cloneNode()
    scenery.getContext('2d').drawImage(canvas,0,0)
  }
  const start=performance.now()
  let last=start-50
  function paint(now){
    if(now-last<33){frame=requestAnimationFrame(paint);return}
    last=now
    ctx.drawImage(scenery,0,0)
    const t=Math.min(1,Math.max(0,(now-start)/930))
    state.ids.forEach((id,i)=>{
      const [x,y]=order[i], p=fresh.includes(id)?(1-t)**3:0
      ball(tiles[i],x,y+1000*p,r*(1+.5*p),id,now)
    })
    if((t<1 && fresh.length)||(!trainMotion.matches && tiles.length))frame=requestAnimationFrame(paint)
  }
  paint(start)
}
trainMotion.addEventListener('change',async()=>{if(state)render(await background)})
function network(){
  const ip=net.value
  $('aside').hidden=!!state.closed||!ip
  $('#url').hidden=!!state.closed||!ip
  $('#url').href='http://'+ip+':'+state.port+'/join/'+state.id
  if(ip&&!state.closed)$('aside img').src='/qr/'+ip
}
net.onchange=()=>{localStorage.treeIP=net.value;selected=net.value;network()}
async function sync(){
  try{
    const next=await (await fetch('/state')).json()
    const changed=next.id!==state?.id
    if(changed||JSON.stringify(next)!==JSON.stringify(state)){
      const fresh=next.ids.filter(id=>!pictures.has(id))
      const bg=await background
      const loaded=await Promise.all(next.ids.map(async id=>[id,pictures.get(id)||await load('/photo/'+id)]))
      const updateQR=changed||state.closed!==next.closed
      pictures=new Map(loaded)
      state=next
      if(changed){
        title.value=state.title
        net.replaceChildren(...state.addresses.map(a=>new Option(a.name+' · '+a.ip,a.ip)))
        selected=localStorage.treeIP
        if(state.addresses.some(a=>a.ip===selected)) net.value=selected
      }
      if(updateQR)network()
      $('#close').disabled=state.status==='saving'
      $('#close').textContent=({saving:'Сохраняем PNG и MP4…',failed:'Повторить сохранение',ready:'Открыть архив ↗'})[state.status]||'Завершить приём'
      $('#reset').disabled=state.closed && state.status!=='ready'
      title.disabled=$('form button').disabled=!!state.closed
      if(!display)$('#list').replaceChildren(...loaded.map(([id,img])=>{
        img.title=state.closed?'Приём завершён':'Удалить снимок'
        img.onclick=state.closed?null:()=>confirm('Удалить этот снимок?')&&manage('remove/'+id)
        return img
      }))
      render(bg,changed?[]:fresh)
    }
    if(localStorage.treeIP!==selected&&localStorage.treeIP){
      selected=localStorage.treeIP
      if(state.addresses.some(a=>a.ip===selected)){net.value=selected;network()}
    }
    $('output').hidden=true
  }catch{$('output').hidden=false}
  if(!exportingPage||!scenery)setTimeout(sync,900)
}
async function manage(op){
  if(!state)return
  try{
    const res=await fetch('/manage/'+state.id+'/'+op,{method:'POST',headers:{'X-Tree':'1'}})
    if(!res.ok)throw Error()
  }catch{alert('Не удалось выполнить действие. Проверьте подключение.')}
}
$('form').onsubmit=e=>{e.preventDefault();if(title.value.trim())manage('title/'+encodeURIComponent(title.value.trim()))}
$('#close').onclick=()=>{
  if(state?.status==='ready')return window.open('/archive','_blank','noopener')
  if(state?.status==='failed'||confirm('Завершить приём и сохранить фото и видео в архив? После закрытия изменить состав ёлки будет нельзя.'))manage('close')
}
$('#reset').onclick=()=>{
  const name=prompt('Название следующего мероприятия','С Новым годом!')
  const warning=state?.status==='ready'?'Исходные снимки будут удалены. Фото и видео останутся в архиве.':'Снимки будут удалены без сохранения фото и видео. Для сохранения сначала завершите приём.'
  if(name?.trim()&&confirm(warning+' Продолжить?'))manage('reset/'+encodeURIComponent(name.trim().slice(0,60)))
}
$('#save').onclick=async()=>{
  if(!state)return
  render(await background)
  const link=document.createElement('a')
  link.download=state.title+'.png'
  link.href=finalPhoto()
  link.click()
}
function finalPhoto(){
  const photo=canvas.cloneNode()
  const print=photo.getContext('2d')
  print.drawImage(canvas,0,0)
  drawTrain(trainSpan/2,print)
  print.drawImage(faces[0],0,0)
  return photo.toDataURL()
}
const exportingPage=display && location.hash==='#export'
if(exportingPage){
  window.exportReady=id=>state?.id===id && !!state.closed && !!scenery && pictures.size===state.ids.length
  window.finalVideo=async()=>{
    cancelAnimationFrame(frame)
    const count=state.ids.length
    const {order,r}=layout(count)
    const tiles=state.ids.map(id=>ballSprite(pictures.get(id),r))
    const output=document.createElement('canvas')
    output.width=1280
    output.height=720
    const movie=output.getContext('2d')
    movie.scale(2/3,2/3)
    const spread=Math.min(11,Math.max(3,(count-1)*.43))
    const duration=spread+4
    for(let n=0;n<Math.ceil(duration*24);n++){
      const t=n/24
      ctx.drawImage(scenery,0,0)
      for(let i=0;i<count;i++){
        const delay=count>1?spread*i/(count-1):0
        const age=t-.65-delay
        if(age<0)break
        const p=Math.max(0,1-age/.93)**3
        const [x,y]=order[i]
        ball(tiles[i],x,y+(1250-y)*p,r*(1+.5*p),state.ids[i],t*1000)
      }
      movie.drawImage(canvas,0,0)
      drawTrain(trainSpan/2+(t-duration)*115+perimeter,movie)
      movie.drawImage(faces[0],0,0)
      await window.writeFrame(output.toDataURL('image/jpeg',.94).split(',')[1])
    }
  }
}
sync()



