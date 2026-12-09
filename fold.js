// All artwork and hit regions share the same 360 × 640 design coordinates.
function startGame(canvas, options) {
  const c = canvas.getContext('2d')
  const motionKey = 'foldByFoldReduceMotion'
  const lastPracticeKey = 'foldByFoldLastPractice'
  let motionSetting = false
  try {
    const stored=options.read(motionKey)
    motionSetting=stored===true || stored==='1'
  } catch (e) {}
  const reduceMotion = ()=>motionSetting || (options.reduceMotion ? options.reduceMotion() : false)
  function setReduceMotion(enabled){
    motionSetting=enabled
    try{options.save(motionKey,enabled)}catch(e){}
  }
  const ink = '#22342a', paper = '#f3eee3', green = '#3e5c46', peach = '#df987e'
  let screen = options.homeVisibility ? 'menu' : 'cover', solo = false, folds = [], hint = false, drag = null
  let notice = '', buttons = [], press = null, originX, originY, scale, width, height, ratio
  let foldCorrection = null
  let foldMotion = null
  const practiceZoom = 1.12
  const foldRetries = new Map()
  let practiceReview = ''
  let arrangement = [], selectedPiece = null, drawerDrag = null, drawerNotice = ''
  const clothes = [
    {id:'shirt',name:'短袖 T 恤',key:'foldByFoldFinished',icon:'tee',prep:'把 T 恤背面朝上铺平，理顺下摆。'},
    {id:'pants',name:'长裤',key:'foldByFoldPantsFinished',icon:'pants',prep:'把裤子铺平，理顺两条裤腿。'},
    {id:'sweater',name:'长袖衫',key:'foldByFoldSweaterFinished',icon:'sweater',prep:'把长袖衫铺平，理顺两只袖子。'},
    {id:'towel',name:'毛巾',key:'foldByFoldTowelFinished',icon:'towel',prep:'把毛巾摊开，抹平四个角。'},
    {id:'socks',name:'短袜',key:'foldByFoldSocksFinished',icon:'socks',prep:'把一双袜子摊平，袜尖朝同一方向。'}
  ]
  const deskBasketItems = clothes.filter(item=>['shirt','pants','socks'].includes(item.id))
  let lastPractice
  try {
    const stored=options.read(lastPracticeKey)
    lastPractice=clothes.find(item=>item.id===stored)
  } catch(e){}
  const basketCapacity = 3
  let todayBasket = []
  let chosenClothes = new Set()
  let basketMessage = ''
  const finished = new Set()
  function readFinished(){
    try {
      for(const item of clothes) if(options.read(item.key)) finished.add(item.id)
    } catch (e) {}
  }
  readFinished()
  function showCards(){
    readFinished()
    navigatePage('cards')
  }
  function resize(w, h, dpr) {
    width = w; height = h; ratio = Math.min(dpr || 1, 3)
    const top = options.top || 0, available = h - top - (options.bottom || 0)
    scale = Math.min(w / 360, available / 640)
    originX = (w - 360 * scale) / 2
    originY = top + (available - 640 * scale) / 2
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio)
    drag = press = drawerDrag = null
    draw()
  }
  function path(points, fill, stroke = ink, close = true) {
    c.beginPath()
    points.forEach(([x,y], i) => i ? c.lineTo(x,y) : c.moveTo(x,y))
    if (close) c.closePath()
    if (fill) { c.fillStyle = fill; c.fill() }
    if (stroke) { c.strokeStyle = stroke; c.stroke() }
  }
  function line(points, color = ink) { path(points, null, color, false) }
  function box(x,y,w,h,r,fill,stroke) {
    c.beginPath(); c.moveTo(x+r,y)
    c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r)
    c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath()
    if (fill) { c.fillStyle=fill; c.fill() }
    if (stroke) { c.strokeStyle=stroke; c.stroke() }
  }
  function label(value,x,y,size=16,color=ink,align='left',bold=false) {
    c.fillStyle=color; c.textAlign=align; c.textBaseline='middle'
    c.font=(bold?'bold ':'')+size+'px "PingFang SC","Microsoft YaHei",sans-serif'
    c.fillText(value,x,y)
  }
  function button(text,y,action,secondary=false,x=26,w=308) {
    box(x,y,w,48,12,secondary || !action?'#e9e6d9':green)
    label(text,x+w/2,y+24,17,action?(secondary?ink:'#fffaf0'):'#5c695e','center',true)
    if(action)buttons.push({x,y,w,h:48,action})
  }
  function heading(title,sub) {
    label('FOLD BY FOLD',26,28,12,green,'left',true)
    line([[26,46],[334,46]],'#b8c0af')
    label(title,26,90,32,ink,'left',true); label(sub,27,128,15)
  }
  function board() {
    box(24,164,312,324,20,'#fbf7ee','#ddd4c2')
  }
  function stack() {
    const colors=['#95a88a','#e5bd78',peach]
    colors.forEach((col,i)=>{
      const x=90+i*4,y=350-i*27
      box(x,y,176,33,12,col,ink)
      line([[x+16,y+23],[x+143,y+23],[x+151,y+20]],'#59634e')
    })
    path([[98,302],[128,270],[222,270],[269,300],[254,308],[108,308]],peach)
    line([[146,270],[153,278],[177,280],[189,270]])
    box(222,306,23,11,2,'#fff4d7',ink)
  }
  const coverButton = {x:24,y:554,w:312,h:54}
  const coverDuration = 400
  const requestFrame = typeof requestAnimationFrame==='function'
    ? requestAnimationFrame : callback=>setTimeout(callback,16)
  let pageMotion = null
  function navigatePage(destination,back=false){
    screen=destination
    startPageMotion('page',back?-12:12,back?180:200)
  }
  function returnToDesk(){navigatePage('menu',true)}
  function startPageMotion(kind,offset,duration){
    if(reduceMotion()){
      pageMotion=null
      return
    }
    const transition={destination:screen,kind,offset,duration,started:Date.now()}
    pageMotion=transition
    function advance(){
      if(pageMotion!==transition)return
      draw()
      if(pageMotion===transition)requestFrame(advance)
    }
    requestFrame(advance)
  }
  function pageMotionFrame(){
    if(!pageMotion)return null
    const {destination,kind,offset,duration,started}=pageMotion
    const progress=(Date.now()-started)/duration
    if(screen!==destination || progress>=1 || reduceMotion()){
      pageMotion=null
      return null
    }
    const remaining=(1-Math.max(0,progress))**3
    return {kind,offset:offset*remaining,opacity:1-.28*remaining}
  }
  let coverStartedAt = null
  let coverProgress = 0
  function drawCover(){
    c.save()
    c.globalAlpha = 1-Math.max(0,(coverProgress-.72)/.28)
    c.save()
    c.setTransform(ratio,0,0,ratio,0,0)
    c.fillStyle=paper
    c.fillRect(0,0,width,height)
    c.restore()
    label('叠叠有方',180,135,36,ink,'center',true)
    label('FOLD BY FOLD',180,173,12,green,'center')
    c.save()
    c.translate(28,215)
    line([[32,194],[272,194]],'#c9bfa9')
    path([[104,55],[127,49],[139,58],[156,58],[169,49],[196,55],[207,170],[104,172]],
      '#a8bfa7',green)
    line([[128,50],[135,62],[148,66],[161,62],[168,50]],green)
    const unfolded = Math.min(1,coverProgress/.75)
    const angle = Math.PI*(1+Math.cos(Math.PI*unfolded))/2
    c.save()
    c.translate(104,0)
    c.scale(Math.cos(angle),1)
    const side = angle>Math.PI/2 ? '#c5d2bc' : '#a8bfa7'
    path([[0,55],[-29,58],[-70,91],[-48,118],[-28,105],[-28,172],[0,172]],side,green)
    line([[-66,94],[-46,115]],green)
    c.restore()
    c.setLineDash([4,5])
    line([[104,64],[104,168]],green)
    c.restore()
    const pressed=!!press || coverStartedAt!==null
    const y=coverButton.y+(pressed?1:0)
    box(coverButton.x,y,coverButton.w,coverButton.h,16,pressed?'#314a38':green)
    label('打开叠衣桌',180,y+27,17,'#fff','center',true)
    line([[297,y+27],[311,y+27],[306,y+22]],'#fff')
    line([[311,y+27],[306,y+32]],'#fff')
    c.restore()
  }
  function openDesk(){
    if(coverStartedAt!==null)return
    if(reduceMotion()){
      screen='menu'
      return
    }
    coverStartedAt=Date.now()
    function advance(){
      coverProgress=Math.min(1,(Date.now()-coverStartedAt)/coverDuration)
      if(coverProgress===1 || reduceMotion())screen='menu'
      draw()
      if(screen==='cover')requestFrame(advance)
    }
    requestFrame(advance)
  }
  const wings = {
    left:[[144,234],[112,242],[72,280],[97,308],[118,293],[117,391],[144,391]],
    right:[[216,234],[248,242],[288,280],[263,308],[242,293],[243,391],[216,391]]
  }
  const shirtGuide = [
    {id:'left',card:'左侧衣身往中间折',hint:'把 T 恤背面朝上铺平，领口朝上。'},
    {id:'right',card:'右侧也往中间折',hint:'把右侧袖子随衣身一起折进去。'},
    {id:'bottom',card:'下摆向上折',hint:'把下摆折向领口，叠成小长方形。'}
  ]
  const shirtFoldOrder=shirtGuide.map(step=>step.id)
  const sweaterSleeveCrease = [[116,249],[88,277]]
  const [shoulderFold,armpitFold]=sweaterSleeveCrease
  const sweaterSideEdge = [armpitFold,[98,278],[123,271],[123,400],
    [146,400],[146,235],[126,240],shoulderFold]
  const sweaterSleeveEdge = [shoulderFold,[97,251],[52,254],[52,277],armpitFold]
  const sweaterCuffEdge = [[52,254],[61,253.4],[61,277],[52,277]]
  const leftSleeveCrease = sweaterSleeveCrease.map(([x,y])=>[292-x,y])
  const rightSleeveCrease = leftSleeveCrease.map(([x,y])=>[360-x,y])
  const diagonal = Math.SQRT1_2
  const sweaterFolds = [
    {id:'left',grab:[102,266],axis:[1,0],distance:82,area:[44,232,102,150],
      hint:'把左侧衣身和袖子一起向内折。',card:'左侧衣身向内折',crease:[[146,235],[146,398]]},
    {id:'leftCuff',grab:[235,265],axis:[-diagonal,diagonal],distance:56,area:[197,244,53,45],
      hint:'捏住左袖口，斜向内下方折，贴平衣身。',card:'左袖斜向下折，贴平衣身',crease:leftSleeveCrease},
    {id:'right',grab:[258,266],axis:[-1,0],distance:82,area:[214,232,102,150],
      hint:'把右侧衣身和袖子一起向内折。',card:'右侧衣身向内折',crease:[[214,235],[214,398]]},
    {id:'rightCuff',grab:[125,265],axis:[diagonal,diagonal],distance:56,area:[110,244,53,45],
      hint:'捏住右袖口，斜向内下方折，贴平衣身。',card:'右袖斜向下折，贴平衣身',crease:rightSleeveCrease},
    {id:'bottom',grab:[180,373],axis:[0,-1],distance:115,area:[145,324,70,78],
      hint:'两只袖口收好后，把下摆向领口折。',card:'下摆折向领口',crease:[[138,315],[222,315]]}
  ]
  const towelFolds = [
    {id:'bottom',grab:[180,366],axis:[0,-1],distance:92,area:[74,326,212,60],
      hint:'把下方长边向上折，与另一条长边对齐。',card:'对齐两条长边',crease:[[67,317],[293,317]]},
    {id:'left',grab:[103,283],axis:[1,0],distance:84,area:[70,248,75,74],
      hint:'沿左侧虚线，把左端向中间折一段。',tabletopHint:'把左边三分之一向中间折。',
      card:'左端向中间折一段',crease:[[145,248],[145,322]]},
    {id:'right',grab:[257,283],axis:[-1,0],distance:84,area:[215,248,75,74],
      hint:'沿右侧虚线，把右端盖到中间。',tabletopHint:'把右边三分之一折过来，盖住左端。',
      card:'右端盖到中间',crease:[[215,248],[215,322]]}
  ]
  const sockFolds = [
    {id:'align',grab:[119,282],axis:[1,0],distance:97,area:[86,244,79,125],
      hint:'把左袜叠到右袜上，对齐袜口和袜尖。',card:'两只袜子对齐叠放',crease:[[216,245],[216,369]]},
    {id:'toes',grab:[241,348],axis:[0,-1],distance:86,area:[181,311,85,63],
      hint:'捏住两只袜尖，一起折向袜口。',card:'两只袜尖一起折向袜口',crease:[[181,306],[259,306]]}
  ]
  const guidedFolds = {sweater:sweaterFolds,towel:towelFolds,socks:sockFolds}
  const tabletopGuides = {
    shirt:shirtGuide,
    pants:[
      {id:'left',card:'两条裤腿对齐',hint:'左裤腿盖到右裤腿上，两个裤脚对齐。'},
      {id:'cuffs',card:'裤脚折向裤腰',hint:'把两只裤脚一起向上折，对齐裤腰。'}
    ],
    ...guidedFolds
  }
  let tabletopItem, tabletopStep, tabletopReturn
  function progress(part,steps,gesture) {
    return gesture?.part===part?gesture.p:Number(steps.includes(part))
  }
  function foldPoint([x,y],[creaseX,creaseY],[nx,ny],progress){
    const distance=(x-creaseX)*nx+(y-creaseY)*ny
    const angle=Math.PI*progress
    const travel=distance*(Math.cos(angle)-1)
    return [x+travel*nx,y+travel*ny-Math.abs(distance)*Math.sin(angle)*.13]
  }
  function shirt(steps=folds, gesture=drag, warm=solo || basket, showGuide=!solo || hint) {
    const front=warm?'#e7b579':'#9bb69e', reverse=warm?'#f1ca93':'#bdd0b3'
    const bottom=progress('bottom',steps,gesture)
    c.save()
    if(bottom) { c.beginPath(); c.rect(30,170,300,146); c.clip() }
    path([[144,234],[162,228],[171,235],[189,235],[198,228],[216,234],[216,391],[144,391]],front)
    line([[162,228],[167,241],[180,245],[193,241],[198,228]],green)
    for(const part of ['left','right']) {
      const hinge=part==='left'?144:216, p=progress(part,steps,gesture)
      const transform=point=>foldPoint(point,[hinge,234],[1,0],p)
      path(wings[part].map(transform),p>.5?reverse:front)
      line((part==='left'?[[78,276],[102,303]]:[[282,276],[258,303]]).map(transform),green)
    }
    c.restore()
    if(bottom) {
      const turn=point=>foldPoint(point,[180,316],[0,1],bottom)
      path([[144,316],[216,316],[216,391],[144,391]].map(turn),bottom>.5?reverse:front)
      line([[150,385],[210,385]].map(turn),green)
    }
    if(steps.length<shirtGuide.length && showGuide && !gesture) {
      const correction=screen==='play'?foldCorrection:null
      const part=correction?correction.part:nextPart(steps)
      const x=part==='left'?99:part==='right'?261:181, y=part==='bottom'?369:278
      const hinge=part==='left'?144:216
      drawFoldCue({grab:[x,y],axis:part==='bottom'?[0,-1]:[part==='left'?1:-1,0],
        crease:part==='bottom'?[[135,316],[225,316]]:[[hinge,241],[hinge,397]]})
    }
  }
  function sweater(steps,gesture,showGuide){
    const front='#9d7197', reverse='#e2bad0', rib='#754b70'
    const bottom=progress('bottom',steps,gesture)
    c.save()
    if(bottom){c.beginPath();c.rect(30,170,300,145);c.clip()}
    path([[146,235],[162,229],[174,235],[186,235],[198,229],
      [214,235],[214,400],[146,400]],front)
    c.save();c.lineWidth=3.3
    line([[162,230],[169,242],[180,246],[191,242],[198,230]],rib)
    c.restore()
    line([[166,232],[172,239],[180,242],[188,239],[194,232]],'#dbb3cb')
    const rightOverLeft=steps.includes('right') || (gesture && gesture.part==='right')
    for(const side of rightOverLeft?['left','right']:['right','left']){
      const bodyFold=progress(side,steps,gesture)
      const cuffFold=progress(side+'Cuff',steps,gesture)
      c.save()
      if(side==='right'){c.translate(360,0);c.scale(-1,1)}
      const turnBody=point=>foldPoint(point,[146,235],[1,0],bodyFold)
      const bodyColor=bodyFold>.5?reverse:front
      const foldSleeve=point=>turnBody(foldPoint(point,shoulderFold,[diagonal,diagonal],cuffFold))
      if(cuffFold){
        path(sweaterSideEdge.map(turnBody),bodyColor)
        const flap=sweaterSleeveEdge.map(foldSleeve)
        if(cuffFold>.5 && cuffFold<1){
          c.save();c.globalAlpha*=.24*Math.sin(Math.PI*cuffFold)
          path(flap.map(([x,y])=>[x,y+4]),ink,null)
          c.restore()
        }
        const reverseSide=(bodyFold>.5)!==(cuffFold>.5)
        path(flap,reverseSide?reverse:front)
      } else {
        path(sweaterSideEdge.concat(sweaterSleeveEdge.slice(1,-1)).map(turnBody),bodyColor)
      }
      path(sweaterCuffEdge.map(foldSleeve),rib)
      line([[55,257],[55,274]].map(foldSleeve),'#d0a5bd')
      c.restore()
    }
    c.restore()
    if(bottom){
      const turn=point=>foldPoint(point,[180,315],[0,1],bottom)
      path([[146,315],[214,315],[214,400],[146,400]].map(turn),bottom>.5?reverse:front)
      line([[150,392],[210,392]].map(turn),rib)
    } else {
      c.save();c.setLineDash([3,3]);line([[147,393],[213,393]],rib);c.restore()
    }
    if(!gesture && showGuide)drawFoldCue(sweaterFolds[steps.length])
  }
  function drawFoldCue(step){
    if(!step)return
    const [x,y]=step.grab
    if(screen==='play' && foldCorrection && foldCorrection.highlight)drawGrabMark(x,y)
    const onTable=screen==='play'
    c.save();c.setLineDash([5,5])
    if(onTable){c.lineWidth=4;line(step.crease,'#fff8e9');c.lineWidth=1.8}
    line(step.crease,green);c.restore()
    c.save()
    c.translate(x,y)
    c.rotate(Math.atan2(step.axis[1],step.axis[0]))
    const arrow=[[20,-5],[27,0],[20,5]]
    if(onTable){c.lineWidth=4.5;line([[0,0],[27,0]],'#fff8e9');line(arrow,'#fff8e9');c.lineWidth=1.8}
    line([[0,0],[27,0]],green)
    line(arrow,green)
    if(onTable){
      c.beginPath();c.arc(0,0,6.4,0,Math.PI*2);c.fillStyle='#eac48a';c.fill()
      c.strokeStyle=ink;c.stroke()
      c.beginPath();c.arc(0,0,1.9,0,Math.PI*2);c.fillStyle=ink;c.fill()
    }
    c.restore()
  }
  function towel(steps,gesture,warm,showGuide){
    const front=warm?'#88b5a7':'#91ada1', back=warm?'#b8d5c9':'#c0cfc6'
    const seam='#547c70'
    const half=progress('bottom',steps,gesture)
    const sideMoving=gesture && (gesture.part==='left'||gesture.part==='right')
    const panels=steps.length<2 && !sideMoving ? [{x:74,w:212}] : [
      {x:145,w:70},
      {x:74,w:71,hinge:145,fold:'left'},
      {x:215,w:71,hinge:215,fold:'right'}
    ]
    // Paint the middle first, then lift either end over the cloth.
    for(const panel of panels){
      const flip=panel.fold?progress(panel.fold,steps,gesture):0
      const left=panel.x, right=panel.x+panel.w
      const top=254, middle=317, bottom=381
      const turnEnd=point=>flip?foldPoint(point,[panel.hinge,top],[1,0],flip):point
      if(half){
        const turnHalf=point=>turnEnd(foldPoint(point,[180,middle],[0,1],half))
        const halfColor=(half>.5)!==(flip>.5)?back:front
        path([[left,top],[right,top],[right,middle],[left,middle]].map(turnEnd),front)
        path([[left,middle],[right,middle],[right,bottom],[left,bottom]].map(turnHalf),halfColor)
        line([[left+2,375],[right-2,375]].map(turnHalf),seam)
      } else {
        box(left,top,panel.w,bottom-top,3,front,ink)
        line([[left+2,260],[right-2,260]],seam)
        line([[left+2,375],[right-2,375]],seam)
      }
    }
    if(!gesture && showGuide){
      drawFoldCue(towelFolds[steps.length])
      if(steps.length===1 || steps.length===2){
        const next=steps.length===1?215:145
        c.save();c.setLineDash([3,5]);line([[next,253],[next,317]],'#638579');c.restore()
      }
    }
  }
  function socks(steps,gesture,showGuide){
    const align=progress('align',steps,gesture), toes=progress('toes',steps,gesture)
    const cuff=[[-29,306],[-24,294],[-24,248],[15,248],[15,306]]
    const foot=[[15,306],[37,327],[43,338],[43,349],[37,358],[28,363],
      [17,362],[-21,341],[-29,331],[-31,318],[-29,306]]
    function drawSock(x,y,color){
      c.save();c.translate(x,y)
      if(toes){
        path(cuff,color)
        const turn=point=>foldPoint(point,[0,306],[0,1],toes)
        path(foot.map(turn),toes>.5?'#ebbfcb':color)
        line([[34,331],[31,343],[24,352],[14,359]].map(turn),'#9f6173')
      } else {
        path(cuff.concat(foot.slice(1,-1)),color)
        line([[34,331],[31,343],[24,352],[14,359]],'#9f6173')
      }
      line([[-23,258],[14,258]],'#9f6173')
      c.restore()
    }
    drawSock(216,0,'#cc8c9e')
    drawSock(119+95*align,-3*align-8*Math.sin(Math.PI*align),'#dfa5b4')
    if(!gesture && showGuide)drawFoldCue(sockFolds[steps.length])
  }
  let independentMode=false
  let garment = 'shirt', basket = false, packed = []
  const takeDuration = 320
  let takeProgress = 0
  const stowDuration = 450
  let stowProgress = 0
  let stowingItem = null
  const total = () => garment==='pants'?2:guidedFolds[garment]?guidedFolds[garment].length:shirtFoldOrder.length
  function drawGarment(id,steps,gesture,warm,showGuide){
    if(id==='sweater')sweater(steps,gesture,showGuide)
    else if(id==='towel')towel(steps,gesture,warm,showGuide)
    else if(id==='socks')socks(steps,gesture,showGuide)
    else if(id==='pants')pants(steps,gesture,showGuide)
    else shirt(steps,gesture,warm,showGuide)
  }
  function openBasket() {
    const back=screen==='basketChoose' || screen==='basketPreview'
    packed=[]
    todayBasket=[]
    chosenClothes=new Set()
    basketMessage=''
    practiceReview=''
    basket=true
    navigatePage('basketSetup',back)
  }
  function previewRandomBasket(){
    const pool=clothes.slice()
    for(let last=pool.length-1;last>0;last--){
      const index=Math.floor(Math.random()*(last+1))
      const item=pool[last]
      pool[last]=pool[index]
      pool[index]=item
    }
    const next=pool.slice(0,basketCapacity)
    if(pool.length>basketCapacity && next.every(item=>todayBasket.includes(item))){
      next[next.length-1]=pool[basketCapacity]
    }
    todayBasket=next
    if(screen!=='basketPreview')navigatePage('basketPreview')
  }
  function chooseForBasket(item){
    basketMessage=''
    if(chosenClothes.delete(item.id))return
    if(chosenClothes.size===basketCapacity){
      basketMessage='最多选 '+basketCapacity+' 件，先取消一件再选。'
      return
    }
    chosenClothes.add(item.id)
  }
  function startChosenBasket(){
    todayBasket=clothes.filter(item=>chosenClothes.has(item.id))
    navigatePage('basket')
  }
  function drawBasketSetup(){
    heading('今日衣篮','这一轮想怎么装篮？每篮最多 '+basketCapacity+' 件。')
    board()
    button('随机装篮',226,previewRandomBasket)
    label('随机抽取三件不同的衣物',180,296,15,ink,'center')
    button('自己选择',351,()=>navigatePage('basketChoose'),true)
    label('自己挑选一到三件衣物',180,421,15,ink,'center')
    button('回到主菜单',550,returnToDesk,true)
  }
  function drawBasketChoices(){
    heading('自己选择','点选一到三件，装进这一轮的衣篮。')
    board()
    clothes.forEach((item,index)=>{
      const selected=chosenClothes.has(item.id)
      const y=180+index*54, center=y+24
      box(40,y,280,48,12,selected?'#e4ede0':'#f1eadb','#c9bfa9')
      label(item.name,56,center,16,ink,'left',true)
      box(283,center-11,22,22,5,selected?green:'#fffdf6',green)
      if(selected)line([[288,center],[292,center+4],[300,center-5]],'#fffdf6')
      buttons.push({x:40,y,w:280,h:48,action:()=>chooseForBasket(item)})
    })
    label(basketMessage || '已选 '+chosenClothes.size+' / '+basketCapacity+' 件',180,465,14,green,'center',true)
    button('开始练习',505,chosenClothes.size?startChosenBasket:null)
    button('返回装篮方式',562,openBasket,true)
  }
  function drawRandomPreview(){
    heading('随机装篮','这一篮抽到了这 '+todayBasket.length+' 件。')
    board()
    clothesBasket(235)
    todayBasket.forEach((item,index)=>label(item.name,slotX(index),418,14,ink,'center',true))
    button('开始练习',505,()=>navigatePage('basket'))
    button('换一篮',562,previewRandomBasket,true)
    label('装篮方式',332,28,14,green,'right')
    buttons.push({x:245,y:5,w:92,h:44,action:openBasket})
  }
  function pants(steps=folds, gesture=drag, showGuide=!solo || hint) {
    const leftLeg=[[180,231],[140,231],[133,397],[166,399],[180,285]]
    const moving=steps[0] || (gesture && gesture.part) || 'left'
    const mirror=moving==='right'
    const flip=progress(moving,steps,gesture), lift=progress('cuffs',steps,gesture)
    c.save()
    if(mirror){c.translate(360,0);c.scale(-1,1)}
    c.save()
    if(lift){c.beginPath();c.rect(114,220,132,95);c.clip()}
    const half=(map,tint)=>{
      path(leftLeg.map(map),tint)
      line([[140,242],[180,242]].map(map))
      line([[137,390],[165,392]].map(map))
      line([[142,248],[153,246],[151,258],[141,263]].map(map),'#576c72')
    }
    half(([x,y])=>[360-x,y],'#7197a6')
    half(point=>foldPoint(point,[180,231],[1,0],flip),flip>.5?'#c3dae0':'#7197a6')
    c.restore()
    if(lift){
      const turn=point=>foldPoint(point,[180,315],[0,1],lift)
      path([[184,315],[224,315],[227,397],[194,399]].map(turn),lift>.5?'#c3dae0':'#7197a6')
      line([[196,391],[224,390]].map(turn),'#576c72')
    }
    c.restore()
    if(!gesture && steps.length<2 && showGuide){
      const correction=screen==='play'?foldCorrection:null
      if(steps.length){
        const x=mirror?149:211
        drawFoldCue({grab:[x,373],axis:[0,-1],crease:[[x-26,315],[x+26,315]]})
      }
      else {
        const right=correction && correction.part==='right'
        drawFoldCue({grab:[right?210:150,356],axis:[right?-1:1,0],crease:[[180,226],[180,405]]})
      }
    }
  }
  function basketGarment(id){
    if(id==='shirt'){
      path([[65,62],[85,39],[104,32],[124,38],[139,29],[159,35],
            [179,58],[165,73],[155,67],[158,112],[85,112],[87,69],[78,77]],'#e7b579')
      path([[104,32],[114,42],[125,45],[135,40],[139,29],[128,34],[119,35]],'#f5d3a4')
    } else {
      path([[200,32],[271,38],[281,112],[247,111],[234,77],[230,112],[190,112]],'#8da8b4')
      path([[200,32],[271,38],[273,49],[198,43]],'#aec3cb')
      line([[238,46],[235,68],[231,73]])
      line([[263,49],[258,60],[249,62]])
    }
  }
  function basketPreview(item,x){
    c.save()
    c.translate(x,70)
    if(item.id==='sweater'){
      c.scale(.32,.38)
      c.translate(-180,-313)
      sweater([],null,false)
    } else if(item.id==='towel'){
      c.scale(.36,.47)
      c.translate(-180,-318)
      towel([],null,true,false)
    } else if(item.id==='socks'){
      c.scale(.38,.51)
      c.translate(-173,-307)
      socks([],null,false)
    } else {
      const scale=item.id==='shirt' ? .71 : .82
      c.scale(scale,scale)
      c.translate(item.id==='shirt'?-122:-235,-70)
      basketGarment(item.id)
    }
    c.restore()
  }
  function clothesBasket(y, pendingGarment){
    c.save(); c.translate(0,y)
    // The back rim sits behind the garments; the shallow front hides their hems.
    box(48,67,264,69,22,'#ae8663',ink)
    for(const [index,item] of todayBasket.entries()){
      if(item.id===pendingGarment || packed.some(stored=>stored.id===item.id))continue
      const x=slotX(index)
      basketPreview(item,x)
      if(screen==='basket')buttons.push({x:x-42,y:y+29,w:84,h:74,action:()=>takeFromBasket(item.id)})
    }
    drawBasketFront()
    c.restore()
  }
  function drawBasketFront(){
    path([[45,101],[315,101],[302,153],[59,153]],'#dcb989')
    for(let i=0;i<10;i++)line([[61+i*25,107],[68+i*25,148]],'#b18d63')
    line([[53,122],[308,122]],'#b18d63');line([[57,138],[305,138]],'#b18d63')
    box(43,97,274,11,5,'#ecd0a4',ink)
  }
  function easeBetween(value,start,end){
    const t=Math.max(0,Math.min(1,(value-start)/(end-start)))
    return t*t*(3-2*t)
  }
  function drawTaking(){
    const y=packed.length?170:230
    const index=todayBasket.findIndex(item=>item.id===garment)
    const item=todayBasket[index]
    const basketX=slotX(index), basketCenterY=70
    const deckY=315
    const lift=easeBetween(takeProgress,0,.35)*(packed.length?37:47)
    const travel=easeBetween(takeProgress,.24,1)
    const blend=easeBetween(takeProgress,.35,.64)
    const x=basketX+(180-basketX)*travel
    const raisedY=y+basketCenterY-lift
    const centerY=raisedY+(deckY-raisedY)*travel
    if(takeProgress<.55)heading('今日衣篮','')
    else drawPracticeHeading(item)
    board()
    c.save()
    c.globalAlpha*=easeBetween(takeProgress,.46,.9)
    drawPracticeBoard()
    c.restore()
    c.save()
    c.globalAlpha=1-easeBetween(takeProgress,.26,.76)
    clothesBasket(y,garment)
    if(packed.length)drawer(352)
    c.restore()
    if(blend<1){
      c.save()
      c.globalAlpha=1-blend
      c.beginPath();c.rect(24,164,312,y+97-164);c.clip()
      c.translate(x-basketX,centerY-basketCenterY)
      basketPreview(item,basketX)
      c.restore()
    }
    if(blend>0){
      c.save()
      c.globalAlpha=blend
      c.translate(x,centerY)
      const startingWidth=garment==='pants' ? .77 : .36
      c.scale(startingWidth+(practiceZoom-startingWidth)*travel,.5+(practiceZoom-.5)*travel)
      c.translate(-180,-deckY)
      drawGarment(garment,[],null,true,false)
      c.restore()
    }
  }
  function foldedCenter(item){
    if(item.id==='towel')return {x:180,y:284}
    if(item.id==='socks')return {x:220,y:276}
    if(item.id!=='pants')return {x:180,y:272}
    return {x:item.steps[0]==='right'?157:203,y:274}
  }
  function drawFoldedItem(item,x,y,size,rotated=false){
    const center=foldedCenter(item)
    c.save()
    c.translate(x,y)
    if(rotated)c.rotate(Math.PI/2)
    c.scale(size,size)
    c.translate(-center.x,-center.y)
    drawGarment(item.id,item.steps,null,item.warm,false)
    c.restore()
  }
  const slotWidth = ()=>258/Math.max(1,todayBasket.length)
  const slotX = index=>51+slotWidth()*(index+.5)
  const slotY = 54
  const slotScale = .76
  function drawer(y, movingItem=null){
    box(42,y,276,112,12,'#d9b695',ink)
    box(51,y+8,258,78,8,'#ebd8b7',ink)
    for(let index=1;index<todayBasket.length;index++){
      const x=51+slotWidth()*index
      line([[x,y+10],[x,y+83]],'#b69a76')
    }
    const storedItems=basket?packed:[]
    storedItems.forEach((item,index)=>drawFoldedItem(item,slotX(index),y+slotY,slotScale))
    if(movingItem){
      const center=foldedCenter(movingItem)
      const t=stowProgress*stowProgress*(3-2*stowProgress)
      const lift=Math.sin(Math.PI*t)
      drawFoldedItem(movingItem,
        center.x+(slotX(storedItems.length)-center.x)*t,
        center.y+(y+slotY-center.y)*t-64*lift,
        1+(slotScale-1)*t+.06*lift)
    }
    // Paint the drawer front over the hem as the garment settles.
    c.save()
    box(43,y+1,274,110,11)
    c.clip()
    c.fillStyle='#d9b695'
    c.fillRect(43,y+85,274,26)
    line([[43,y+85],[317,y+85]],ink)
    box(161,y+94,38,5,2,ink)
    c.restore()
  }
  const drawerCellSize=70, drawerSide=3
  const drawerGrid={x:75,y:158,w:drawerSide*drawerCellSize,h:drawerSide*drawerCellSize}
  const drawerFootprints={shirt:[2,2],pants:[1,2],sweater:[1,2],towel:[1,1],socks:[1,1]}
  function openDrawerArrangement(){
    const entering=screen==='drawer'
    arrangement=packed.map(item=>({item,name:clothes.find(clothing=>clothing.id===item.id).name,
      cell:null,rotated:false}))
    selectedPiece=drawerDrag=null
    drawerNotice=''
    screen='arrangeDrawer'
    if(entering)startPageMotion('drawer',18,220)
  }
  function drawerFootprint(piece,rotated=piece.rotated){
    const [columns,rows]=drawerFootprints[piece.item.id]
    return rotated?[rows,columns]:[columns,rows]
  }
  function drawerPieceRect(piece,cell=piece.cell,rotated=piece.rotated){
    const [columns,rows]=drawerFootprint(piece,rotated)
    return {x:drawerGrid.x+cell.col*drawerCellSize,y:drawerGrid.y+cell.row*drawerCellSize,
      w:columns*drawerCellSize,h:rows*drawerCellSize}
  }
  function fitsDrawer(piece,cell,rotated=piece.rotated){
    const rect=drawerPieceRect(piece,cell,rotated)
    if(rect.x<drawerGrid.x || rect.y<drawerGrid.y || rect.x+rect.w>drawerGrid.x+drawerGrid.w ||
       rect.y+rect.h>drawerGrid.y+drawerGrid.h)return false
    return arrangement.every(other=>{
      if(other===piece || !other.cell)return true
      const occupied=drawerPieceRect(other)
      return rect.x>=occupied.x+occupied.w || occupied.x>=rect.x+rect.w ||
        rect.y>=occupied.y+occupied.h || occupied.y>=rect.y+rect.h
    })
  }
  function placeDrawerPiece(piece,cell){
    if(!fitsDrawer(piece,cell)){
      drawerNotice='这里放不下，换一格或转个方向。'
      return
    }
    piece.cell=cell
    selectedPiece=null
    drawerNotice=''
  }
  function rotateDrawerPiece(){
    const piece=selectedPiece
    if(piece.cell && !fitsDrawer(piece,piece.cell,!piece.rotated)){
      drawerNotice='旁边空间不够，先换个位置。'
      return
    }
    piece.rotated=!piece.rotated
    drawerNotice=''
  }
  function drawerTrayRect(index){
    return {x:180-(arrangement.length*102-8)/2+index*102,y:433,w:94,h:77}
  }
  function drawerCellAt(x,y){
    if(x<drawerGrid.x || x>=drawerGrid.x+drawerGrid.w || y<drawerGrid.y || y>=drawerGrid.y+drawerGrid.h)return null
    return {col:Math.floor((x-drawerGrid.x)/drawerCellSize),row:Math.floor((y-drawerGrid.y)/drawerCellSize)}
  }
  function drawerDragRect(gesture){
    const [columns,rows]=drawerFootprint(gesture.piece)
    const w=columns*drawerCellSize, h=rows*drawerCellSize
    return {x:gesture.x-w*gesture.gripX,y:gesture.y-h*gesture.gripY,w,h}
  }
  function drawerDropCell(gesture){
    if(!drawerCellAt(gesture.x,gesture.y))return null
    const rect=drawerDragRect(gesture)
    return {col:Math.round((rect.x-drawerGrid.x)/drawerCellSize),
      row:Math.round((rect.y-drawerGrid.y)/drawerCellSize)}
  }
  function drawDrawerPiece(piece,rect){
    const {x,y,w,h}=rect
    box(x+3,y+3,w-6,h-6,10,piece===selectedPiece?'#e4ede0':'#fbf7ee',green)
    drawFoldedItem(piece.item,x+w/2,y+h/2,Math.min(w,h)*.008,piece.rotated)
  }
  function drawDrawerArrangement(motion){
    const complete=arrangement.every(piece=>piece.cell)
    heading(complete?'抽屉整理好了':'整理小抽屉',complete?'这篮衣物都有自己的位置了。':'点选或拖动衣物，把它们放进抽屉。')
    c.save()
    if(motion){
      c.translate(0,motion.offset/scale)
      c.globalAlpha=motion.opacity
    }
    box(65,148,230,247,16,'#d9b695',ink)
    box(drawerGrid.x,drawerGrid.y,drawerGrid.w,drawerGrid.h,3,'#ebd8b7',ink)
    for(let index=1;index<drawerSide;index++){
      const edge=index*drawerCellSize
      line([[drawerGrid.x+edge,drawerGrid.y],[drawerGrid.x+edge,drawerGrid.y+drawerGrid.h]],'#b69a76')
      line([[drawerGrid.x,drawerGrid.y+edge],[drawerGrid.x+drawerGrid.w,drawerGrid.y+edge]],'#b69a76')
    }
    box(161,379,38,5,2,ink)
    c.restore()
    arrangement.forEach((piece,index)=>{
      if(drawerDrag?.moved && drawerDrag.piece===piece)return
      if(piece.cell){drawDrawerPiece(piece,drawerPieceRect(piece));return}
      const {x,y,w,h}=drawerTrayRect(index), center=x+w/2
      box(x,y,w,h,12,piece===selectedPiece?'#e4ede0':'#fbf7ee',piece===selectedPiece?green:'#c9bfa9')
      drawFoldedItem(piece.item,center,y+23,.36,piece.rotated)
      label(piece.name,center,y+52,13,ink,'center',true)
      const [columns,rows]=drawerFootprint(piece)
      label(columns+' × '+rows+' 格',center,y+68,10,green,'center')
    })
    const remaining=arrangement.filter(piece=>!piece.cell).length
    if(complete){
      button('再摆一次',510,openDrawerArrangement)
    } else {
      label(drawerNotice || (selectedPiece?'点一格作为衣物左上角。':'还有 '+remaining+' 件待摆放'),180,414,14,green,'center')
      const canRotate=selectedPiece && drawerFootprints[selectedPiece.item.id][0]!==drawerFootprints[selectedPiece.item.id][1]
      button('旋转',522,canRotate?rotateDrawerPiece:null,true,26,148)
      button('重新摆放',522,openDrawerArrangement,true,186,148)
    }
    button('返回练习结果',580,()=>navigatePage('drawer',true),true)
    if(drawerDrag?.moved){
      const {piece}=drawerDrag, cell=drawerDropCell(drawerDrag)
      const rect=cell && fitsDrawer(piece,cell)?drawerPieceRect(piece,cell):drawerDragRect(drawerDrag)
      c.save();c.globalAlpha=.78
      drawDrawerPiece(piece,rect)
      c.restore()
    }
  }
  function nextPart(steps=folds){return shirtFoldOrder.find(fold=>!steps.includes(fold))}
  function chooseTabletopClothes(){
    navigatePage('tabletopChoose',screen==='tabletopGuide')
  }
  function openTabletopGuide(item, from='tabletopChoose'){
    tabletopItem=item
    tabletopStep=0
    tabletopReturn=from
    navigatePage('tabletopGuide')
  }
  function drawTabletopChoices(){
    heading('桌边跟叠','选一件你手边的衣服。')
    board()
    clothes.filter(item=>tabletopGuides[item.id]).forEach((item,index)=>{
      const y=180+index*60
      const centerY=y+26
      box(40,y,280,52,14,'#f1eadb',green)
      c.save()
      c.translate(96,centerY)
      c.scale(.61,.61)
      c.translate(-96,-70)
      basketPreview(item,96)
      c.restore()
      label(item.name,145,centerY,19,ink,'left',true)
      label('›',296,centerY,23,green,'center')
      buttons.push({x:40,y,w:280,h:52,action:()=>openTabletopGuide(item)})
    })
    button('回到主菜单',568,returnToDesk,true)
  }
  function changeTabletopStep(direction){
    tabletopStep+=direction
    startPageMotion('step',0,150)
  }
  function drawTabletopGuide(stepOpacity){
    const lesson=tabletopGuides[tabletopItem.id]
    const step=lesson[tabletopStep]
    const steps=lesson.slice(0,tabletopStep).map(step=>step.id)
    const fromCard=tabletopReturn==='done'
    if(!step){
      heading('叠好了',tabletopItem.name)
      board()
      c.save()
      c.globalAlpha*=stepOpacity
      drawGarment(tabletopItem.id,steps,null,true,false)
      c.restore()
      button('再选一件',510,chooseTabletopClothes)
      button('回到主菜单',568,returnToDesk,true)
      return
    }
    const last=tabletopStep===lesson.length-1
    heading('桌边跟叠',tabletopItem.name+' · 第 '+(tabletopStep+1)+' / '+lesson.length+' 步')
    label(fromCard?'回到口诀卡':'返回选衣',332,28,14,green,'right',true)
    buttons.push({x:244,y:6,w:92,h:44,action:()=>navigatePage(tabletopReturn,true)})
    board()
    c.save()
    c.globalAlpha*=stepOpacity
    label(step.card,44,192,21,ink,'left',true)
    c.save()
    c.translate(180,310)
    c.scale(1.12,1.12)
    c.translate(-180,-310)
    drawGarment(tabletopItem.id,steps,null,true,true)
    c.restore()
    label(step.tabletopHint || step.hint,44,451,15)
    c.restore()
    button(last?'叠好了':'下一步',510,()=>{
      if(last && fromCard)navigatePage('done',true)
      else changeTabletopStep(1)
    })
    if(tabletopStep)button('上一步',568,()=>changeTabletopStep(-1),true)
  }
  function start(independent, item='shirt', inBasket=false) {
    garment=item; basket=inBasket
    foldRetries.clear();practiceReview=''
    solo=independent; folds=[]; foldMotion=null; hint=false; clearCorrection();screen='play'
  }
  function animateFold(part,from,to,duration,finish,easeInOut=false){
    if(reduceMotion()){finish();return}
    const movement={part,p:from}
    foldMotion=movement
    const started=Date.now()
    function advance(){
      if(foldMotion!==movement)return
      const time=Math.min(1,(Date.now()-started)/duration)
      if(time===1 || reduceMotion()){
        foldMotion=null
        finish()
        draw()
        return
      }
      const eased=easeInOut?time*time*(3-2*time):1-(1-time)**3
      movement.p=from+(to-from)*eased
      draw()
      requestFrame(advance)
    }
    requestFrame(advance)
  }
  function finishFold(part){folds.push(part);hint=false}
  function demonstrateFold(){
    const part=guidedFolds[garment]?.[folds.length]?.id ??
      (garment==='pants'?(folds.length?'cuffs':'left'):nextPart())
    clearCorrection()
    animateFold(part,0,1,720,()=>finishFold(part),true)
  }
  function undoFold(){
    clearCorrection()
    // 完成展开后再更新步骤，折线和抓取提示随新步骤出现。
    animateFold(folds[folds.length-1],1,0,360,()=>folds.pop(),true)
  }
  function startLastPractice(independent){
    if(!lastPractice)return
    packed=[]
    todayBasket=[lastPractice]
    start(independent,lastPractice.id,true)
    navigatePage('play')
  }
  function clearCorrection(){
    notice=''
    foldCorrection=null
  }
  function drawGrabMark(x,y){
    box(x-17,y-24,34,48,14,null,'#83531f')
  }
  function showFoldCorrection(part,message){
    const correction={part,highlight:true}
    foldCorrection=correction
    notice=message
    setTimeout(()=>{
      if(foldCorrection!==correction)return
      correction.highlight=false
      if(screen==='play')draw()
    },1400)
  }
  function correctFoldDrag(part,tooShort){
    if(guidedFolds[garment]){
      const step=guidedFolds[garment][folds.length]
      showFoldCorrection(part,tooShort?'沿箭头再拖远一点。':step.hint)
      return
    }
    let message
    if(part==='cuffs'){
      message=tooShort?'再向上拖一点，让裤脚对齐裤腰。':'捏住叠好的裤脚，向上折到裤腰。'
    } else if(part==='bottom'){
      message=tooShort?'再向上拖一点，让下摆对齐领口。':'捏住下摆，向上折到领口。'
    } else {
      const side=part==='left'?'左':'右'
      const direction=part==='left'?'右':'左'
      message=garment==='pants'
        ? '捏住'+side+'裤腿，向'+direction+'拖到另一条裤腿上。'
        : tooShort?'把'+side+'侧衣身再往中间拖一点。':'捏住'+side+'侧衣身，向'+direction+'折进中间。'
    }
    showFoldCorrection(part,message)
  }
  function prompt() {
    if(notice) return notice
    if(folds.length===total()) return '叠好了，把它放进抽屉吧。'
    if(garment==='sweater'){
      return solo?'两侧依次收，袖子斜向下折，下摆找领口。':sweaterFolds[folds.length].hint
    }
    if(garment==='towel'){
      return solo?'长边先合拢，两端各往中间折一段。':towelFolds[folds.length].hint
    }
    if(garment==='socks'){
      return solo?'袜口袜尖先对齐，两只一起对折。':sockFolds[folds.length].hint
    }
    if(solo) return garment==='pants'?'裤腿先对齐，裤脚找裤腰。':'两边往里收，下摆找领口。'
    if(garment==='pants') return folds.length?'提起叠好的裤脚，向上对齐裤腰。':'把一条裤腿向另一条对折。'
    return {left:'捏住左侧衣身，向中间折。',right:'捏住右侧衣身，向中间折。',bottom:'把下摆向上折，对齐领口。'}[nextPart()]
  }
  function storeGarment(item){
    lastPractice=clothes.find(clothing=>clothing.id===item.id)
    try{options.save(lastPracticeKey,item.id)}catch(e){}
    if(solo){
      let mostRetries=0
      for(const step of tabletopGuides[item.id]){
        const retries=foldRetries.get(step.id) || 0
        if(retries>mostRetries){
          mostRetries=retries
          practiceReview='下次留意 · '+lastPractice.name+' · '+step.card
        }
      }
      finished.add(item.id)
      try{options.save(lastPractice.key)}catch(e){}
    }
    if(basket){
      packed.push(item)
      screen=packed.length===todayBasket.length?'drawer':'basket'
      return
    }
    if(!solo && item.id==='pants'){screen='pantsStored';return}
    screen=solo?'done':'stored'
  }
  function startStowing(){
    const item={id:garment,steps:folds.slice(),warm:solo || basket}
    if(reduceMotion()){
      storeGarment(item)
      return
    }
    stowingItem=item
    stowProgress=0
    animateTransition('stowing',stowDuration,progress=>{stowProgress=progress},()=>{
      stowingItem=null
      storeGarment(item)
    })
  }
  function takeFromBasket(item){
    start(independentMode,item,true)
    if(reduceMotion())return
    takeProgress=0
    animateTransition('taking',takeDuration,progress=>{takeProgress=progress},()=>{screen='play'})
  }
  function animateTransition(transition,duration,update,finish){
    screen=transition
    const started=Date.now()
    function advance(){
      if(screen!==transition)return
      const progress=Math.min(1,(Date.now()-started)/duration)
      if(progress===1 || reduceMotion())finish()
      else {
        update(progress)
        requestFrame(advance)
      }
      draw()
    }
    requestFrame(advance)
  }
  function drawBasketCount(y){
    label('已收好 '+packed.length+' / '+todayBasket.length+' 件',180,y,16,green,'center',true)
  }
  function drawPracticeReview(y){
    if(practiceReview)label(practiceReview,180,y,13,green,'center')
  }
  function drawDeskModeIcon(y,independent,selected){
    c.save();c.translate(34,y)
    box(0,0,36,36,11,selected?'#35533e':'#efe7d7',ink)
    path([[7,12],[13,8],[17,11],[21,8],[27,12],[24,17],[22,16],[22,27],
      [12,27],[12,16],[10,17]],selected?'#fffdf6':'#a9c3a1')
    box(21,20,11,11,4,'#fffdf6',ink)
    if(independent)line([[23,25],[25,27],[29,23]])
    else path([[25,23],[29,25.5],[25,28]],green,null)
    c.restore()
  }
  function drawDeskArrow(x,y,color=green){
    line([[x-7,y],[x+7,y],[x+2,y-5]],color)
    line([[x+7,y],[x+2,y+5]],color)
  }
  function drawDeskBasket(){
    box(20,336,320,134,20,'#fffdf6',ink)
    label('今日衣篮',34,355,16,ink,'left',true)
    const items=deskBasketItems
    const spacing=258/items.length
    c.save()
    c.translate(180,357);c.scale(.86,.57);c.translate(-180,0)
    items.forEach((item,index)=>basketPreview(item,51+spacing*(index+.5)))
    drawBasketFront()
    c.restore()
    items.forEach((item,index)=>{
      const x=180+(51+spacing*(index+.5)-180)*.86
      label(item.name,x,457,12,ink,'center',true)
    })
  }
  function drawDesk(){
    const surface='#fffdf6', primary='#35533e', textSoft='#4e5a4e', divider='#d9cdb8'
    path([[22,19],[28,16],[33,18],[38,16],[44,19],[44,35],[22,35]],'#a9c3a1')
    line([[28,17],[30,22],[35,22],[38,17]])
    line([[22,30],[44,30]])
    label('叠叠有方',52,19,15,ink,'left',true)
    label('FOLD BY FOLD',52,36,10,textSoft)
    box(254,6,86,36,18,'#efe7d7',ink)
    label('口诀卡',297,24,14,ink,'center',true)
    buttons.push({x:254,y:2,w:86,h:44,action:showCards})
    line([[20,52],[340,52]],divider)

    label('我的叠衣桌',20,86,34,ink,'left',true)
    label('今天想怎么练？',20,122,13,ink,'left',true)
    c.save()
    box(20,136,320,136,20)
    c.clip()
    for(const [index,title] of ['跟练','独立训练'].entries()){
      const selected=independentMode===Boolean(index), y=136+index*68, center=y+34
      box(20,y,320,68,0,selected?'#e4ede0':surface)
      drawDeskModeIcon(center-18,Boolean(index),selected)
      label(title,82,center-9,16,ink,'left',true)
      label(index?'只看口诀':'有步骤提示',82,center+13,13,textSoft)
      box(306,center-10,20,20,10,selected?primary:surface,ink)
      if(selected)line([[311,center],[315,center+4],[321,center-4]],surface)
      buttons.push({x:20,y,w:320,h:68,action:()=>{independentMode=Boolean(index)}})
    }
    line([[82,204],[325,204]],divider)
    c.restore()
    box(20,136,320,136,20,null,ink)

    label('桌边跟叠',28,300,15,primary,'left',true)
    label('用手边的衣服练',99,300,12,textSoft)
    drawDeskArrow(325,300)
    line([[20,322],[340,322]],divider)
    buttons.push({x:20,y:278,w:320,h:44,action:chooseTabletopClothes})
    drawDeskBasket()

    let motionY=478
    if(lastPractice){
      label('上次练过',28,500,13,textSoft)
      label(lastPractice.name,92,500,15,primary,'left',true)
      label('再练一次',310,500,13,primary,'right',true)
      drawDeskArrow(325,500)
      line([[20,522],[340,522]],divider)
      buttons.push({x:20,y:478,w:320,h:44,action:()=>startLastPractice(independentMode)})
      motionY=528
    }
    const motionOn=reduceMotion()
    label('减少动态效果',22,motionY+22,14,textSoft,'left',true)
    box(291,motionY+9,47,26,13,motionOn?primary:'#efe7d7',ink)
    box(motionOn?317:295,motionY+13,18,18,9,motionOn?surface:primary)
    buttons.push({x:20,y:motionY,w:320,h:44,action:()=>setReduceMotion(!motionSetting)})

    box(20,580,320,48,16,primary)
    label('下一步 · 挑一件衣服',180,604,17,'#fff','center',true)
    drawDeskArrow(319,604,'#fff')
    buttons.push({x:20,y:580,w:320,h:48,action:openBasket})
  }
  function drawPracticeHeading(item){
    heading(item.name,'')
    label(solo?'独立训练':'跟练',27,65,12,green,'left',true)
  }
  function drawPracticeBoard(){
    c.save();c.lineWidth=2
    box(24,159,312,270,22,'#e7cba6',ink)
    c.lineWidth=1
    box(34,169,292,250,15,'#f4e6cc','#b69a72')
    for(const [x,y,dx,dy] of [[46,187,1,1],[314,187,-1,1],[46,401,1,-1],[314,401,-1,-1]]){
      line([[x+7*dx,y],[x,y],[x,y+7*dy]],'#b3946f')
    }
    c.restore()
  }
  function drawPractice(){
    const item=clothes.find(item=>item.id===garment)
    drawPracticeHeading(item)
    for(let i=0;i<total();i++)box(26+i*25,126,20,5,2,i<folds.length?green:'#d4c9b6')
    label('已完成 '+folds.length+' / '+total()+' 折',26+total()*25+7,129,13,green,'left',true)
    drawPracticeBoard()
    const gesture=drag || foldMotion
    c.save();c.translate(180,315);c.scale(practiceZoom,practiceZoom);c.translate(-180,-315)
    drawGarment(garment,folds,gesture,solo || basket,!solo || hint)
    c.restore()
    const showPrep=!folds.length && !gesture && !notice
    box(24,442,312,showPrep?51:43,10,'#fffbf3','#caba9d')
    box(30,450,3,showPrep?35:27,1,'#aa793e')
    const instruction=prompt()
    c.font='bold 14px "PingFang SC","Microsoft YaHei",sans-serif'
    const textSize=Math.min(14,Math.floor(280*14/Math.max(1,c.measureText(instruction).width)))
    label(instruction,43,showPrep?456:464,textSize,ink,'left',true)
    if(showPrep)label(item.prep,43,475,12,green)
    if(folds.length===total())button('放进抽屉',505,startStowing)
    else if(!solo)button('演示这一折',505,demonstrateFold)
    if(folds.length)button('撤回上一折',562,undoFold,true)
    label('主菜单',333,28,14,green,'right')
    buttons.push({x:258,y:5,w:80,h:40,action:returnToDesk})
  }
  function draw() {
    const motion=pageMotionFrame()
    const navigation=motion?.kind==='page'?motion:null
    c.setTransform(ratio,0,0,ratio,0,0);c.globalAlpha=1;c.fillStyle=paper;c.fillRect(0,0,width,height)
    c.translate(originX+(navigation?.offset || 0),originY);c.scale(scale,scale)
    c.globalAlpha=navigation?.opacity ?? 1;c.lineWidth=1.7;c.lineJoin='round';c.lineCap='round'
    if(options.homeVisibility)options.homeVisibility(screen==='menu',lastPractice,navigation)
    buttons=[]
    if(screen==='cover' && coverProgress===0){
      drawCover()
      if(coverStartedAt===null)buttons.push({...coverButton,action:openDesk})
      return
    }
    if(screen==='menu' || screen==='cover'){
      if(!options.homeVisibility)drawDesk()
    } else if(screen==='cards'){
      heading('叠衣口诀卡','选择衣物，查看口诀或去练习。')
      board()
      clothes.forEach((item,index)=>{
        const unlocked=finished.has(item.id)
        const towelLesson=item.id==='towel' && !unlocked
        const y=180+index*60
        box(40,y,280,52,12,'#f1eadb','#c9bfa9')
        label(item.name,56,y+16,17,ink,'left',true)
        label(unlocked?'已解锁':'独立训练完成后解锁',56,y+37,12,green)
        label(unlocked?'查看口诀 ›':towelLesson?'先跟练 ›':'去练习 ›',304,y+26,14,green,'right',true)
        buttons.push({x:40,y,w:280,h:52,action:()=>{
          start(!towelLesson,item.id)
          navigatePage(unlocked?'done':'play')
        }})
      })
      button('回到主菜单',550,returnToDesk,true)
    } else if(screen==='tabletopChoose'){
      drawTabletopChoices()
    } else if(screen==='tabletopGuide'){
      drawTabletopGuide(motion?.kind==='step'?motion.opacity:1)
    } else if(screen==='basketSetup'){
      drawBasketSetup()
    } else if(screen==='basketChoose'){
      drawBasketChoices()
    } else if(screen==='basketPreview'){
      drawRandomPreview()
    } else if(screen==='taking'){
      drawTaking()
    } else if(screen==='stowing'){
      heading(basket?'今日衣篮':'放进抽屉','')
      board()
      const last=basket && packed.length===todayBasket.length-1
      if(basket && !last){
        c.save()
        c.globalAlpha=Math.min(1,Math.max(0,(stowProgress-.35)/.55))
        clothesBasket(170,stowingItem.id)
        c.restore()
      }
      drawer(last?267:352,stowingItem)
      if(basket)drawBasketCount(last?452:514)
    } else if(screen==='basket'){
      heading('今日衣篮',packed.length?'点选篮里剩下的衣服，继续折叠。':'点一下篮里的衣服，开始折叠。')
      board()
      clothesBasket(packed.length?170:230)
      if(packed.length)drawer(352)
      drawBasketCount(514)
      drawPracticeReview(535)
      button('回到主菜单',550,returnToDesk,true)
    } else if(screen==='drawer' || screen==='pantsStored'){
      const both=screen==='drawer'
      heading(both?'衣篮收好了':'长裤收好了',both?'今天的衣服都收进抽屉了。':'裤腿先对齐，裤脚找裤腰。')
      board()
      if(both){
        drawer(267)
        drawBasketCount(452)
        drawPracticeReview(477)
        button('整理小抽屉',502,openDrawerArrangement)
        button('再收一篮',562,openBasket,true,26,148)
        button('回到主菜单',562,returnToDesk,true,186,148)
      } else {
        pants()
        button('开始长裤独立训练',510,()=>{
          start(true,'pants')
          navigatePage('play')
        })
        button('回到主菜单',568,returnToDesk,true)
      }
    } else if(screen==='arrangeDrawer'){
      drawDrawerArrangement(motion?.kind==='drawer'?motion:null)
    } else if(screen==='play') {
      drawPractice()
    } else {
      const done=screen==='done'
      const subtitles={shirt:'短袖 T 恤 · 抽屉折法',pants:'长裤 · 对折收纳',sweater:'长袖衫 · 袖口回折',towel:'毛巾 · 三折收纳',socks:'短袜 · 成对收纳'}
      heading(done?'叠衣口诀卡':'第一件，收好了',done?subtitles[garment]:'换一件颜色，试着自己叠一次。')
      board()
      if(done && guidedFolds[garment]){
        const plan=guidedFolds[garment]
        plan.forEach((step,index)=>{
          const y=plan.length>3?200+index*61:222+index*83
          c.save()
          c.translate(82,y)
          c.scale(.23,.23)
          c.translate(-180,-310)
          const steps=plan.slice(0,index+1).map(step=>step.id)
          drawGarment(garment,steps,null,true,false)
          c.restore()
          label(step.card,130,y,15)
        })
      } else if(done){
        const isPants=garment==='pants'
        const steps=isPants?['先把两条裤腿对齐','提起裤脚，对齐裤腰']:['左侧衣身往里收','右侧衣身往里收','提起下摆，对齐领口']
        const parts=isPants?['left','cuffs']:shirtFoldOrder
        steps.forEach((s,i)=>{
          c.save();c.translate(0,198+i*83);c.translate(19,-64);c.scale(.34,.34)
          const steps=parts.slice(0,i+1)
          if(isPants)pants(steps,null);else shirt(steps,null)
          c.restore()
          label(s,128,222+i*83,15)
        })
        if(isPants)label('拿一条自己的长裤试试吧。',180,452,15,green,'center',true)
        else {
          box(62,426,236,48,14,'#f1eadb',green)
          label('桌边跟叠',180,450,16,green,'center',true)
          buttons.push({x:62,y:426,w:236,h:48,action:()=>openTabletopGuide(clothes.find(item=>item.id===garment),'done')})
        }
      } else stack()
      if(done)drawPracticeReview(491)
      button(done?'再练一次':'开始独立训练',510,()=>{
        start(true,garment)
        navigatePage('play')
      })
      button('回到主菜单',568,returnToDesk,true)
    }
    if(screen==='cover'){
      buttons=[]
      drawCover()
    }
  }
  function position(x,y){return [(x-originX)/scale,(y-originY)/scale]}
  function practicePosition(x,y){
    const [tableX,tableY]=position(x,y)
    return [180+(tableX-180)/practiceZoom,315+(tableY-315)/practiceZoom]
  }
  function inside(b,x,y){return x>=b.x && x<=b.x+b.w && y>=b.y && y<=b.y+b.h}
  function inGuidedFold(step,x,y){
    const [left,top,w,h]=step.area
    return inside({x:left,y:top,w,h},x,y)
  }
  function drawerDown(x,y,id){
    if(arrangement.every(piece=>piece.cell))return
    for(const [index,piece] of arrangement.entries()){
      const rect=piece.cell?drawerPieceRect(piece):drawerTrayRect(index)
      if(!inside(rect,x,y))continue
      selectedPiece=piece
      drawerDrag={piece,id,x,y,startX:x,startY:y,moved:false,
        gripX:(x-rect.x)/rect.w,gripY:(y-rect.y)/rect.h}
      drawerNotice=''
      draw()
      return
    }
    const cell=drawerCellAt(x,y), piece=selectedPiece
    if(cell && piece){
      const target={x:drawerGrid.x+cell.col*drawerCellSize,y:drawerGrid.y+cell.row*drawerCellSize,
        w:drawerCellSize,h:drawerCellSize,action:()=>placeDrawerPiece(piece,cell)}
      press={target,id}
    }
  }
  function updateDrawerDrag(x,y){
    drawerDrag.x=x
    drawerDrag.y=y
    drawerDrag.moved=drawerDrag.moved || Math.hypot(x-drawerDrag.startX,y-drawerDrag.startY)>=8
  }
  function releaseDrawerDrag(x,y){
    updateDrawerDrag(x,y)
    const gesture=drawerDrag
    drawerDrag=null
    if(!gesture.moved)return
    const cell=drawerDropCell(gesture)
    if(cell)placeDrawerPiece(gesture.piece,cell)
    else if(y>=433 && y<=510 && x>=26 && x<=334){
      gesture.piece.cell=null
      drawerNotice=''
    } else drawerNotice='把衣物拖进格子里再松手。'
  }
  function down(px,py,id){
    if(pageMotion || foldMotion || drag || press || drawerDrag) return
    const [tableX,tableY]=position(px,py), target=buttons.find(b=>inside(b,tableX,tableY))
    if(target){
      press={target,id}
      if(screen==='cover')draw()
      return
    }
    if(screen==='arrangeDrawer'){drawerDown(tableX,tableY,id);return}
    if(screen!=='play'||folds.length===total())return
    const [x,y]=practicePosition(px,py)
    let part
    const plan=guidedFolds[garment]
    if(plan){
      const step=plan[folds.length]
      if(inGuidedFold(step,x,y))part=step.id
      else if(!solo && plan.some(other=>inGuidedFold(other,x,y))){
        showFoldCorrection(step.id,step.hint)
        draw()
        return
      }
    } else if(garment==='pants'){
      if(!folds.length && y>=232 && y<=405 && x>=130 && x<=230)part=x<180?'left':'right'
      const targetX=folds[0]==='left'?209:151
      if(folds.length===1 && y>=339 && y<=405 && Math.abs(x-targetX)<=24)part='cuffs'
      if(!solo && folds.length===1 && y>=232 && y<339 && Math.abs(x-targetX)<=24){
        showFoldCorrection('cuffs','从裤脚抓起，再往上折。')
        draw()
        return
      }
    } else {
      if(y>=237 && y<=396 && x>=68 && x<145)part='left'
      if(y>=237 && y<=396 && x>215 && x<=292)part='right'
      if(y>=323 && y<=402 && x>=144 && x<=216)part='bottom'
      if(part==='bottom' && folds.length<2){
        const message='先把两侧衣身折进来。'
        if(solo)notice=message
        else showFoldCorrection(nextPart(),message)
        draw()
        return
      }
      if(!solo && folds.length===2 && y>=232 && y<323 && x>=144 && x<=216){
        showFoldCorrection('bottom','从下摆抓起，再向上折。')
        draw()
        return
      }
      if(!solo && folds.includes(part)){
        const target=nextPart()
        const message=target==='bottom'?'两侧已折好，接着把下摆往上折。':'这一侧已折好，接着折另一侧。'
        showFoldCorrection(target,message)
        draw()
        return
      }
    }
    if(!part || folds.includes(part))return
    clearCorrection()
    drag={x,y,part,p:0,id}
    draw()
  }
  function move(px,py,id){
    if(drawerDrag && drawerDrag.id===id)updateDrawerDrag(...position(px,py))
    else if(drag && drag.id===id)updateDrag(...practicePosition(px,py))
    else return
    draw()
  }
  function updateDrag(x,y){
    if(guidedFolds[garment]){
      const {axis,distance}=guidedFolds[garment][folds.length]
      const travel=(x-drag.x)*axis[0]+(y-drag.y)*axis[1]
      drag.p=Math.max(0,Math.min(.96,travel/distance))
      return
    }
    const distance=(drag.part==='bottom'||drag.part==='cuffs')?(drag.y-y)/115:(x-drag.x)*(drag.part==='left'?1:-1)/82
    drag.p=Math.max(0,Math.min(.96,distance))
  }
  function up(px,py,id){
    if(press && id===press.id){
      const target=press.target;press=null
      if(inside(target,...position(px,py)))target.action()
    } else if(drawerDrag && drawerDrag.id===id){
      releaseDrawerDrag(...position(px,py))
    } else if(drag && drag.id===id){
      const [x,y]=practicePosition(px,py)
      updateDrag(x,y)
      const guidedPantsFirst=garment==='pants' && !solo && folds.length===0
      const dx=Math.abs(x-drag.x), rise=drag.y-y
      const liftedEarly=guidedPantsFirst && rise>=24 && rise>dx
      if(liftedEarly)showFoldCorrection(drag.part,'先把两条裤腿对齐，再往上折。')
      else if(drag.p>=.65){
        const {part,p}=drag
        drag=null
        animateFold(part,p,1,190,()=>finishFold(part))
        draw()
        return
      }
      else if(solo){
        if(Math.hypot(dx,rise)>=8){
          const part=garment==='pants' && !folds.length?'left':drag.part
          foldRetries.set(part,(foldRetries.get(part) || 0)+1)
        }
        notice=hint?'沿折线再拖远一点。':'还差一点，再试一次。'
      }
      else if(Math.hypot(dx,rise)>=8){
        const vertical=guidedFolds[garment]?guidedFolds[garment][folds.length].axis[1]!==0
          :drag.part==='bottom'||drag.part==='cuffs'
        const alongFold=vertical?Math.abs(rise)>=dx:dx>=Math.abs(rise)
        correctFoldDrag(drag.part,drag.p>0 && alongFold)
      }
      const {part,p}=drag
      drag=null
      if(p>0)animateFold(part,p,0,160,()=>{})
    }
    draw()
  }
  function cancel(){drag=press=drawerDrag=null;draw()}
  resize(options.width,options.height,options.ratio)
  return {down,move,up,cancel,resize,
    reduceMotion,setReduceMotion,
    basketItems:clothes.map(({name,icon})=>({name,icon})),
    deskBasketItems:deskBasketItems.map(({name,icon})=>({name,icon})),
    enterBasket(mode){independentMode=mode==='solo';openBasket();draw()},
    replayLastPractice(mode){
      startLastPractice(mode==='solo')
      draw()
    },
    openTabletop(){chooseTabletopClothes();draw()},
    openCards(){showCards();draw()}
  }
}
if(typeof module!=='undefined')module.exports=startGame
