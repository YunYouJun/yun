function boot(){
  const all=s=>[...document.querySelectorAll(s)]
  const mark=(b,v)=>b.setAttribute('aria-pressed',String(v))
  const choose=(s,b)=>all(s).forEach(v=>mark(v,v===b))
  const group=(s,fn)=>{
    all(s).forEach(b=>b.onclick=()=>{choose(s,b);fn(b)})
  }
  let jumping=false
  mark($('#spring'),follow)
  $('#spring').onclick=()=>{
    follow=!follow
    library.get('new').spring.reset()
    mark($('#spring'),follow)
    draw()
  }
  const palette=new Map()
  for(const kit of library.values())kit.model.traverse(o=>{
    if(o.isMesh)palette.set(o.material,o.material.color.clone())
  })
  palette.set(soft,soft.color.clone())
  let night=false
  $('#night').onclick=()=>{
    night=!night
    const tint=new T.Color(night?0x9aaee8:0xffffff)
    for(const [mat,base] of palette)mat.color.copy(base).multiply(tint)
    stage.dataset.night=night?'yes':'no'
    mark($('#night'),night)
    draw()
  }
  const skeletons=new Map()
  for(const kit of library.values()){
    const sk=new T.SkeletonHelper(kit.model.getObjectByName('root'))
    sk.visible=false
    sk.renderOrder=5
    sk.material.depthTest=false
    sk.material.depthWrite=false
    sk.material.transparent=true
    sk.setColors(new T.Color(0x0059b7),new T.Color(0x00b8cd))
    scene.add(sk)
    skeletons.set(kit.model,sk)
  }
  let skeleton=skeletons.get(model)
  group('[data-look]',b=>{
    if(jumping&&b.dataset.look==='old')finishJump()
    const show=skeleton.visible
    skeleton.visible=false
    look(b.dataset.look)
    const old=b.dataset.look==="old"
    all("[data-m]").forEach(btn=>{btn.disabled=old&&!!btn.dataset.m&&face.morphTargetDictionary[btn.dataset.m]===undefined})
    $("#eyeMsg").hidden=!old
    skeleton=skeletons.get(model)
    skeleton.visible=show
    draw()
  })
  const play=$('#play')
  const seek=$('#seek')
  function finishJump(){
    if(!jumping)return
    running(false)
    jumping=false
    stage.dataset.trick='no'
    mix.stopAllAction()
    library.get('new').hello.reset().play()
    choose('[data-back]');mark($('#stunt'),false)
    seek.max='121'
    time(0);frame(0);choose('[data-a]',$('[data-a="0"]'))
  }
  function stuntFrame(frameNo,auto){
    if(!model||model!==library.get('new').model)$('[data-look=cel]').click()
    running(false);rotate(false)
    move(0);mix.stopAllAction()
    library.get('new').stunt.reset().play()
    jumping=true;stage.dataset.trick='yes'
    seek.max='97'
    choose('[data-a]');choose('[data-m]');choose('[data-t]')
    mark($('#stunt'),auto)
    const a=-79*Math.PI/180
    ctrl.target.set(0,1.334,-.235)
    camera.position.set(6*Math.sin(a),1.375,6*Math.cos(a)-.235)
    camera.zoom=.624;camera.updateProjectionMatrix();ctrl.update()
    time(frameNo/30)
    if(auto)running(true)
  }
  $('#stunt').onclick=()=>{choose('[data-back]');stuntFrame(0,true)}
  group('[data-back]',b=>stuntFrame(+b.dataset.back,false))
  function time(v,dt=0){
    if(jumping)v=Math.min(3.199999,v)
    move(v,dt)
    seek.value=String(Math.round(v*30)+1)
    $('#clock').textContent=seek.value.padStart(3,'0')+' / '+seek.max
  }
  function tick(now){
    raf=0
    if(document.hidden)return
    const dt=Math.min(.12,(now-prev)/1000)
    prev=now
    if(playing){
      if(jumping&&seconds+dt>=3.2){time(3.2);running(false)}
      else time(jumping?seconds+dt:(seconds+dt)%4,dt)
    }
    if(spin)ctrl.update(dt)
    if(playing||spin)raf=requestAnimationFrame(tick)
  }
  function start(){
    if(!raf&&(spin||playing)){prev=performance.now();raf=requestAnimationFrame(tick)}
  }
  function running(v){
    playing=v
    play.textContent=v?'暂停':'播放动作'
    mark(play,v)
    if(v){if(jumping&&seconds>=3.19999)time(0);choose('[data-back]');choose('[data-m]');choose('[data-t]');time(seconds);start()}
  }
  function rotate(v){
    spin=v
    ctrl.autoRotate=v
    ctrl.autoRotateSpeed=3
    mark($('#spin'),v)
    if(v){choose('[data-a]');start()}
  }
  group('[data-clip]',b=>clip(b.dataset.clip))
  group('[data-a]',b=>{
    rotate(false)
    const close=b.dataset.a==='head'
    if(close&&jumping){finishJump();choose('[data-a]',b)}
    stage.dataset.detail=close?'yes':'no'
    if(close)frame(-13,Math.min(1.9,stage.clientWidth/stage.clientHeight*1.85+.2),1.15)
    else if(jumping){
      const a=+b.dataset.a*Math.PI/180
      ctrl.target.set(0,1.334,-.235)
      camera.position.set(6*Math.sin(a),1.375,6*Math.cos(a)-.235)
      camera.zoom=.624;camera.updateProjectionMatrix();ctrl.update()
    }else frame(+b.dataset.a)
  })
  group('[data-t]',b=>{finishJump();running(false);choose('[data-m]');time(+b.dataset.t/30);if(b.hasAttribute('data-pose'))portrait()})
  group('[data-m]',b=>{finishJump();running(false);choose('[data-t]');time(0);morph(b.dataset.m)})
  seek.oninput=()=>{choose('[data-back]');running(false);choose('[data-m]');choose('[data-t]');time((Number(seek.value)-1)/30)}
  play.onclick=()=>running(!playing)
  $('#spin').onclick=()=>rotate(!spin)
  $('#bones').onclick=()=>{
    skeleton.visible=!skeleton.visible
    mark($('#bones'),skeleton.visible)
    $('#bones').textContent=skeleton.visible?'隐藏骨架':'显示骨架'
    draw()
  }
  ctrl.addEventListener('start',()=>{rotate(false);choose('[data-a]')})
  ctrl.addEventListener('change',()=>{stage.dataset.detail=camera.zoom>1.1?'yes':'no'})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)start()})
  const dialog=$('dialog')
  group('[data-ref]',b=>{
    const name=b.dataset.ref
    const data=id=>'data:image/png;base64,'+$('#'+id).textContent.trim()
    $('#pair').hidden=name!=='pair'
    $('#refImage').hidden=name==='pair'
    if(name==='pair'){
      if(!$('#posed').getAttribute('src')){
        $('#original').src=data('origData')
        $('#posed').src=data('portraitData')
      }
      $('#refNote').textContent='左边是视频使用的二维立绘，右边是 Q5.2 三维模型在「立绘」姿势下的正面渲染。'
      return
    }
    $('#refImage').src=data(name)
    $('#refNote').textContent=name==='art'?'Q2 建模设定，基于 flat-v2 与主立绘。侧面与背面为推定。':'Q5.2 三渲二正交视图，无项目发卡，低 A 姿势。'
  })
  $('#reference').onclick=()=>{running(false);rotate(false);$('[data-ref]').click();dialog.showModal()}
  $('#exit').onclick=()=>dialog.close()
  $('button[data-look]').click()
  $('button[data-a]').click()
  $('button[data-pose]').click()
  $('button[data-clip]').click()
  mark($('#bones'),false)
}
