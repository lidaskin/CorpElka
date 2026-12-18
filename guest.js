// Общий слой стекла. Лучи ортографической камеры пересекают единичную сферу.
// Нормали, блики и окраска края адаптированы из GlassBall.jsx «Ёлки Забайкалья».
function makeGlass(){
  const layer=document.createElement('canvas')
  layer.width=layer.height=560
  const c=layer.getContext('2d')
  const pixels=c.createImageData(560,560)
  const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  const mix=(a,b,t)=>a+(b-a)*t
  const srgb=v=>255*(1.055*v**(1/2.4)-.055)
  const light=(a,b,d,p)=>{
    const len=Math.hypot(a,b,d)
    return (x,y,z)=>Math.max(0,(a*x+b*y+d*z)/len)**p
  }
  const key=light(-.57,.60,.59,105), pin=light(-.34,.73,.60,460), back=light(.69,-.55,.47,185)
  for(let j=0;j<560;j++)for(let i=0;i<560;i++){
    const x=(i-279.5)/200,y=(279.5-j)/200,r=Math.hypot(x,y)
    const k=(j*560+i)*4
    const hue=smooth((x-y+1.25)/2.5)
    const green=mix(.86,.37,hue),blue=mix(.47,.055,hue)
    if(r>1){
      pixels.data.set([255,srgb(green),srgb(blue),105*Math.exp((1-r)*13)],k)
      continue
    }
    const z=Math.sqrt(1-r*r),rim=(1-z)**2.4
    const shine=key(x,y,z)+pin(x,y,z)+back(x,y,z)
    const arc=smooth((y-.71)/.14)*smooth(z/.24)
    const highlight=Math.min(1,shine*2+arc*.65)
    pixels.data[k]=srgb(mix(mix(.97,1,rim),1,highlight))
    pixels.data[k+1]=srgb(mix(mix(.54,green,rim),.97,highlight))
    pixels.data[k+2]=srgb(mix(mix(.14,blue,rim),.81,highlight))
    pixels.data[k+3]=255*Math.min(.99,.035+rim*1.6+shine*1.5+arc*.46)
  }
  c.putImageData(pixels,0,0)
  c.translate(280,280)
  c.strokeStyle='#fff0b4'
  c.shadowColor='#ffad31'
  c.shadowBlur=10
  c.lineWidth=3
  c.beginPath()
  c.arc(0,0,198,0,Math.PI*2)
  c.stroke()
  for(let i=0;i<30;i++){
    const a=i*2.4,r=173+14*Math.sin(i*7)
    c.fillStyle=i%2?'#ffcd70':'#fff7db'
    c.beginPath()
    c.arc(Math.cos(a)*r,Math.sin(a)*r,1.4+i%4,0,Math.PI*2)
    c.fill()
  }
  const metal=c.createLinearGradient(-42,0,42,0)
  ;['#814114','#f2ad40','#fff7cf','#e69622','#934011','#ffe091'].forEach((color,i)=>metal.addColorStop(i/5,color))
  c.lineWidth=7
  c.beginPath()
  c.ellipse(0,-244,18,21,0,0,Math.PI*2)
  c.stroke()
  c.fillStyle=metal
  c.beginPath()
  c.roundRect(-41,-226,82,34,7)
  c.fill()
  c.shadowBlur=0
  c.fillRect(-44,-228,88,7)
  c.fillRect(-44,-198,88,6)
  return layer
}
const glassLayer=makeGlass()
if(document.querySelector('.guest')){
  document.querySelector('.orb').style.backgroundImage='url('+glassLayer.toDataURL()+')'
const $=s=>document.querySelector(s), canvas=$('canvas'), ctx=canvas.getContext('2d'), zoom=$('[type=range]'), msg=$('h2')
const files=document.querySelectorAll('[type=file]')
$('#take').onclick=()=>files[0].click()
$('#pick').onclick=()=>files[1].click()
let img,x,y,drag
const scale=()=>640/Math.min(img.width,img.height)*zoom.value
function draw(){
  const s=scale(), w=img.width*s, h=img.height*s
  x=Math.max(640-w,Math.min(0,x))
  y=Math.max(640-h,Math.min(0,y))
  ctx.drawImage(img,x,y,w,h)
}
for(const input of files) input.onchange=async()=>{
  if(!input.files.length)return
  try{
    const next=await createImageBitmap(input.files[0])
    img?.close()
    img=next
    zoom.value=previous=1
    x=(640-img.width*scale())/2
    y=(640-img.height*scale())/2
    draw()
    $('#edit').hidden=$('#send').hidden=false
    msg.textContent=''
  }catch{msg.textContent='Не удалось открыть фото. Выберите JPEG.'}
  input.value=''
}
let previous=1
zoom.oninput=()=>{
  const ratio=zoom.value/previous
  x=320+(x-320)*ratio
  y=320+(y-320)*ratio
  previous=Number(zoom.value)
  draw()
}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  drag=e
}
canvas.onlostpointercapture=()=>drag=null
canvas.onpointermove=e=>{
  if(!drag||!img)return
  x+=(e.clientX-drag.clientX)*640/canvas.clientWidth
  y+=(e.clientY-drag.clientY)*640/canvas.clientHeight
  drag=e
  draw()
}
$('#send').onclick=async()=>{
  $('#actions').hidden=$('#edit').hidden=true
  msg.textContent='Отправляем…'
  try{
    const body=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9))
    const res=await fetch(location.pathname,{method:'POST',body})
    if(!res.ok)throw Error(await res.text())
    msg.textContent='Готово! Ищите себя на ёлке'
    canvas.style.pointerEvents='none'
  }catch(e){
    $('#actions').hidden=$('#edit').hidden=false
    msg.textContent=e instanceof TypeError?'Проверьте соединение и повторите':e.message
  }
}

}

