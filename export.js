const {chromium}=require('playwright-core')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const ffmpeg=require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe')

async function exportEvent(port,id,savePhoto){
  const browser=await chromium.launch({channel:'msedge',headless:true})
  let encoder
  const timer=setTimeout(()=>browser.close().catch(()=>{}),300000)
  try{
    const page=await browser.newPage()
    page.on('pageerror',err=>console.error(err.message))
    await page.goto('http://127.0.0.1:'+port+'/screen#export')
    await page.waitForFunction(id=>window.exportReady?.(id),id)
    const photo=await page.evaluate(()=>window.finalPhoto())
    savePhoto(Buffer.from(photo.split(',')[1],'base64'))
    encoder=spawn(ffmpeg,['-hide_banner','-loglevel','error','-f','image2pipe','-framerate','24',
      '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','3','-preset','veryfast',
      '-crf','18','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov+default_base_moof',
      '-g','48','-f','mp4','pipe:1'],{windowsHide:true})
    const parts=[]
    let errors=''
    encoder.stdout.on('data',chunk=>parts.push(chunk))
    encoder.stderr.on('data',chunk=>{errors=(errors+chunk).slice(-1000)})
    encoder.stdin.on('error',err=>{errors=err.message})
    const done=once(encoder,'close').catch(err=>{errors=err.message;return [-1]})
    await page.exposeFunction('writeFrame',async jpeg=>{
      if(!encoder.stdin.writable)throw Error(errors||'FFmpeg stopped')
      await new Promise((resolve,reject)=>encoder.stdin.write(Buffer.from(jpeg,'base64'),e=>e?reject(e):resolve()))
    })
    await page.evaluate(()=>window.finalVideo())
    encoder.stdin.end()
    const [code]=await done
    if(code!==0 || !parts.length)throw Error(errors||'Video encoding failed')
    return Buffer.concat(parts)
  }finally{
    clearTimeout(timer)
    if(encoder && encoder.exitCode===null)encoder.kill()
    await browser.close().catch(()=>{})
  }
}
module.exports=exportEvent
