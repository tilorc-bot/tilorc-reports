// The same union of modules determines positions in all three revisions.
const pathOf=m=>(mods[1][m]||mods[0][m]).path.slice('sympy/assumptions/'.length)
const fileLabel=m=>pathOf(m).split('/').pop()
const directory=m=>pathOf(m).slice(0,-fileLabel(m).length)
const fileLink=m=>'<a href="#module/'+m+'">'+pathOf(m)+'</a>'
const groups=[...new Set(names.map(m=>directory(m)||pathOf(m)))].map(title=>({title,items:names.filter(m=>(directory(m)||pathOf(m))===title)}))
const folders=groups.map((g,i)=>g.items.length>1?i:-1).filter(i=>i>=0)
const positions={}
function column(x,ys,keys){keys.split(' ').forEach((m,j)=>positions[m]=[x,ys[j]])}
column(108,[50,162,274,386,498,610,722],'predicates predicates.common predicates.ntheory predicates.order predicates.sets predicates.matrices predicates.calculus')
column(328,[50,162,274,386,498,610,722],'handlers handlers.common handlers.ntheory handlers.order handlers.sets handlers.matrices handlers.calculus')
column(552,[50,178,356,555,722],'wrapper refine __init__ ask sathandlers')
column(766,[50,165,305,445,583,722],'relation relation.equality relation.binrel assume ask_generated satask')
column(978,[50,194,345,477,611,722],'rules rules.dispatch rules.search cnf lra_satask reasoning_engine')
column(1200,[50,194,345,498,630,722],'rules.matrices_generated rules.numbers_generated rules.reading facts rules.compiler rules.numbers')
positions['rules.matrices']=[978,850]
positions['rules.numbers']=[1200,850]
const compact={predicates:[108,380],handlers:[328,380],relation:[766,180],rules:[1090,240]}
let isolate=false,rev=0,layout=0,expanded=new Set(innerWidth<640?[]:folders),focusId='',calls=false,only=false,zoom=1,pan=[0,0],moved={},nodes,edges,internal,allPairs,cam,drag
const groupIndex=m=>groups.findIndex(g=>g.items.includes(m)),gid=m=>(!directory(m)||expanded.has(groupIndex(m)))?m:'@'+groupIndex(m)
const color={add:'#008472',del:'#cc4229',kept:'#8292b0',in:'#ab5a12',out:'#3459ce'}
function graph(){
 let wide=$('board')?.classList.contains('wide')
 $('view').innerHTML=`<section id="board">
 <div class="row between toolbar">
 <div class="row">${switches(['Diff','Before','After'],rev,'revision')}${switches(['Imports','Calls'],+calls,'changeKind')}</div>
 <div class="row"><select aria-label="Graph layout" id="layout" onchange="layout=this.selectedIndex;resetGraph()"><option>Layered</option><option>Force-directed</option><option>Circular</option></select>
 <select aria-label="Find a file" id="find" onchange="findNode(this.value)"><option value="">Find file…</option>${names.map(m=>'<option value="'+m+'">'+pathOf(m)+'</option>').join('')}</select></div></div>
 ${calls?'<div class="row toolbar">'+switches(['ask','_ask_recursive'],api,'graphApi')+'<select id=query aria-label="Call example" onchange="q=+this.value;focusId=\'\';draw()">'+db[0].traces.map(([s,,v],i)=>i%2===api?'<option value="'+(i>>1)+'" '+((i>>1)===q?'selected':'')+'>'+esc(s)+' · '+v+' → '+db[1].traces[i][2]+'</option>':'').join('')+'</select></div>':''}
 <div class="scope"><b>sympy/assumptions/</b><span>${calls?'Calls between files in this directory only':'Only internal imports are drawn · <a href="#" onclick="event.preventDefault();let panel=document.querySelector(&quot;#outside details&quot;);panel.open=true;panel.scrollIntoView({block:&quot;start&quot;})">Outside imports ↓</a>'}</span></div>
 <div id="plot"><svg id="network" role="group" aria-label="Directed module dependencies" xmlns="http://www.w3.org/2000/svg"></svg>
 <div id="gtools"><button title="Zoom out" onclick="scale(.8)">−</button><button title="Zoom in" onclick="scale(1.25)">+</button><button onclick="resetGraph()">Fit</button><button title="Toggle full screen" onclick="fullGraph()">Full screen</button></div></div>
 <div class="row between toolbar"><div class=row id=key></div><div class=row><button id=expand onclick="toggleAll()"></button><button onclick="saveSvg()">Save SVG ↓</button></div></div>
 <div id="context"></div><aside id="outside"></aside></section>
 <p class=muted>${calls?'Arrows connect the nearest recorded caller to a callee in a different module for this warm query. Counts are recorded entries.':'Arrows point from importer to imported module, including local imports.'} Grouped lines combine file pairs with the same change status. Folders combine files from the same directory. Select one to inspect its internal connections. On focus, retained outgoing arrows turn blue and incoming arrows turn amber. Drag nodes or the background, or zoom with the controls.</p>`
 if(wide)fullGraph();$('layout').selectedIndex=layout;draw()
}
function revision(i){rev=i;only=false;graph()}
function graphApi(i){api=i;graph()}
function changeKind(i){calls=!!i;focusId='';only=false;zoom=1;pan=[0,0];moved={};graph()}
function fullGraph(){$('board').classList.toggle('wide');$('gtools').lastElementChild.innerText=$('board').classList.contains('wide')?'Exit full screen':'Full screen';document.body.style.overflow=$('board').classList.contains('wide')?'hidden':''}
function findNode(m){if(!m)return;if(rev===1&&!mods[0][m]||only||calls&&!allPairs.some(e=>(e.a===m||e.b===m)&&(!rev||e.n[rev-1]))){calls=false;only=false;rev=0;graph()}if(directory(m))expanded.add(groupIndex(m));focusId=m;resetGraph()}
function toggleAll(){expanded=expanded.size===folders.length?new Set():new Set(folders);focusId='';resetGraph()}
function flipGroup(i){if(expanded.has(i))expanded.delete(i);else expanded.add(i);focusId='';resetGraph()}
function resetGraph(){zoom=1;pan=[0,0];moved={};draw()}
function pairs(){
 let result=new Map()
 function add(a,b,r){if(a===b)return;let key=a+' '+b
 if(!result.has(key))result.set(key,{a,b,n:[0,0]});result.get(key).n[r]++}
 db.forEach((d,r)=>{if(calls){let frames=d.traces[q*2+api][3];for(let [m,,,p] of frames)if(p>=0)add(frames[p][0],m,r)}
 else for(let m of names)for(let t of names)if(edge(r,m,t))add(m,t,r)})
 return [...result.values()].map(e=>({...e,k:e.n[0]?e.n[1]?'kept':'del':'add'}))
}
function position(list,links){
 let n=list.length,large=n>19,portrait=innerWidth<640&&layout!==2&&!large
 cam=layout===2?[large?2220:1300,large?1480:870]:[1320,expanded.has(groupIndex('rules'))?924:788]
 if(portrait)cam=[625,1015]
 let [w,h]=cam
 list.forEach((p,i)=>{
 let g=groups[p.i],a=i*2*Math.PI/n-Math.PI/2
 let key=p.items[0]
 ;[p.x,p.y]=p.items.length>1?compact[key]:positions[key]
 if(portrait){p.x=108+(i%3)*204;p.y=50+Math.floor(i/3)*155}
 if(layout===2){p.x=w/2+(w/2-117)*Math.cos(a);p.y=h/2+(h/2-43)*Math.sin(a)}
 })
 for(let iter=0;iter<230;iter++){
 if(layout===1&&iter<170)for(let {a,b} of links){
 let dx=b.x-a.x,dy=b.y-a.y,v=.018*(1-215/(Math.hypot(dx,dy)||1));a.x+=dx*v;b.x-=dx*v;a.y+=dy*v;b.y-=dy*v}
 list.forEach((p,i)=>{
 for(let b of list.slice(i+1)){
 let dx=p.x-b.x,dy=p.y-b.y,ax=Math.abs(dx),ay=Math.abs(dy)
 if(layout===1&&iter<170){let k=1900/Math.max(300,(dx*dx+dy*dy)**1.5);p.x+=dx*k;b.x-=dx*k;p.y+=dy*k;b.y-=dy*k}
 let gap=(p.w+b.w)/2+14
 if(ax<gap&&ay<81){if(gap-ax<81-ay){let f=(gap-ax)*.51*(dx<0?-1:1);p.x+=f;b.x-=f}else{let f=(81-ay)*.51*(dy<0?-1:1);p.y+=f;b.y-=f}}
 }
 p.x=Math.max(p.w/2+14,Math.min(w-p.w/2-14,p.x));p.y=Math.max(36,Math.min(h-44,p.y))
 })
 }
 list.forEach(p=>Object.assign(p,moved[p.id]))
}
function draw(){
 if(!$('network'))return
 allPairs=pairs()
 let map=new Map(),links=new Map();internal=[]
 names.forEach(m=>{let id=gid(m),i=groupIndex(m),g=groups[i]
 if(!map.has(id)){let items=id.startsWith('@')?g.items:[m],title=items.length===1?fileLabel(items[0]):g.title
 map.set(id,{i,id,items,title,w:Math.max(138,title.length*8.8+32),visible:false,new:items.every(s=>!mods[0][s])})}})
 nodes=[...map.values()]
 for(let e of allPairs){
 let a=map.get(gid(e.a)),b=map.get(gid(e.b))
 if(a===b){internal.push(e);continue}
 let key=[a.id,b.id,rev?'kept':e.k].join('|')
 if(!links.has(key))links.set(key,{a,b,k:rev?'kept':e.k,list:[]})
 links.get(key).list.push(e)
 }
 let include=e=>rev?e.n[rev-1]:!only||e.k!=='kept'
 let visiblePairs=allPairs.filter(include)
 nodes.forEach(p=>p.visible=calls||only?visiblePairs.some(e=>[e.a,e.b].some(m=>gid(m)===p.id)):!rev||p.items.some(m=>mods[rev-1][m]))
 position(nodes,[...links.values()])
 nodes=nodes.filter(p=>p.visible)
 edges=[...links.values()].map(e=>({...e,list:e.list.filter(include)})).filter(e=>e.list.length).sort((a,b)=>(a.k!=='kept')-(b.k!=='kept'))
 if(!nodes.some(p=>p.id===focusId)){focusId='';isolate=false}
 $('network').style.height=cam[0]===625?'min(150vw,68vh)':''
 $('expand').innerText=expanded.size===folders.length?'Collapse folders':'Expand all'
 $('key').innerHTML=rev?'<b>'+label[rev-1]+'</b> · '+visiblePairs.length+' file pairs':`<span style="color:#007663">━▶ Added</span><span style="color:#bb4229">┄▶ Removed</span><span style="color:#63728c">━▶ Retained</span><label><input type=checkbox ${only?'checked':''} onchange="only=this.checked;draw()"> Changes only</label>`
 $('network').innerHTML='<defs>'+Object.entries(color).map(([k,c])=>`<marker id="tip${k}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path fill="${c}" d="M0 0L10 5L0 10Z"/></marker>`).join('')+'</defs><g id="world">'+edges.map((e,i)=>`<g data-e="${i}"><path fill="none"/><path fill="none" stroke="transparent" stroke-width="13"><title>${e.list.map(x=>pathOf(x.a)+' → '+pathOf(x.b)).join('\n')}</title></path></g>`).join('')+nodes.map((p,i)=>`<g class="gn" tabindex="0" role="button" aria-label="${p.items.length===1?pathOf(p.items[0]):p.title}" data-i="${i}"><rect x="${-p.w/2}" y="-25" width="${p.w}" height="50" rx="10"/><text text-anchor="middle" y="-2" font-size="${p.title.length>19?14:p.title.length>14?15:16}" font-weight="650">${p.title}</text><text text-anchor="middle" y="15" font-size="13">${p.items.length>1?p.items.length+' files · +':(directory(p.items[0])||'assumptions/')+(p.new&&!rev?' · new':'')}</text><title>${p.items.map(pathOf).join(', ')}</title></g>`).join('')+'</g>'
 setup();paint();context()
}
function paint(id=focusId){
 let near=new Set([id])
 $('network').setAttribute('viewBox',[...pan.map((v,i)=>v+cam[i]*(1-1/zoom)/2),...cam.map(v=>v/zoom)].join(' '))
 edges.forEach(({a,b,k,list},i)=>{
 let g=$('world').children[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1
 let bend=edges.some(e=>e.b===a&&e.a===b)?34:0
 if(edges.some(e=>e.a===a&&e.b===b&&e.k!==k))bend+=k==='kept'?-23:23
 let cx,cy
 if(g.bend==null){
 let best=Infinity
 for(let offset of [0,60,-60,110,-110,175,-175,260,-260,360,-360]){
 let t=bend+offset;if(bend&&Math.sign(t)!==Math.sign(bend))continue
 let x=(a.x+b.x)/2-dy*t/len,y=(a.y+b.y)/2+dx*t/len,score=Math.abs(offset)
 for(let j=1;j<24;j++){
 let u=j/24,v=1-u,xx=v*v*a.x+2*v*u*x+u*u*b.x,yy=v*v*a.y+2*v*u*y+u*u*b.y
 if(xx<5||yy<6||xx>cam[0]-5||yy>cam[1]-6)score+=800
 for(let p of nodes)if(p!==a&&p!==b&&Math.abs(xx-p.x)<p.w/2+6&&Math.abs(yy-p.y)<32)score+=500
 }
 if(score<best){best=score;g.bend=t}if(!score)break
 }}
 bend=g.bend;cx=(a.x+b.x)/2-dy*bend/len;cy=(a.y+b.y)/2+dx*bend/len
 function end(p){let x=cx-p.x,y=cy-p.y,t=1/Math.max(Math.abs(x)/(p.w/2+2),Math.abs(y)/27,1);return [p.x+x*t,p.y+y*t]}
 let d='M'+end(a)+' Q'+cx+','+cy+' '+end(b)
 let active=id===a.id||id===b.id
 if(active){near.add(a.id);near.add(b.id)}
 let ink=active&&k==='kept'?(id===a.id?'out':'in'):k
 g.style.display=isolate&&id&&!active?"none":"";g.style.opacity=id&&!active?.09:k==='kept'&&!active?.69:1
 for(let path of g.children)path.setAttribute('d',d)
 let path=g.firstChild;path.setAttribute('stroke',color[ink]);path.setAttribute('stroke-width',active?3:k==='kept'?1.6:2.6);path.setAttribute('stroke-dasharray',k==='del'?'7 5':'none');path.setAttribute('marker-end','url(#tip'+ink+')')
 })
 nodes.forEach((p,i)=>{
 let g=$('world').children[i+edges.length],sel=id===p.id,n=p.new&&!rev
 g.setAttribute('transform','translate('+p.x+','+p.y+')');g.style.display=isolate&&id&&!near.has(p.id)?"none":"";g.style.opacity=!id||near.has(p.id)?1:.28
 g.firstChild.setAttribute('fill',sel?'#203b65':n?'#dcf8ee':'#fff')
 g.firstChild.setAttribute('stroke',sel?'#203b65':n?'#43b9a2':'#adc1db')
 g.setAttribute('fill',sel?'white':n?'#006555':'#203b65')
 })
}
function outside(p,arr){
 let box=$('outside')
 if(calls){box.innerHTML='';return}
 let files=p?p.items:arr?[...new Set(arr.map(e=>e.a))]:names
 let rows=[]
 for(let m of files){
 let targets=new Set(mods.flatMap(d=>Object.keys(d[m]?.imports||{})))
 for(let t of targets){
 if(names.includes(t)||rev&&!edge(rev-1,m,t)||only&&status(m,t)==='kept')continue
 rows.push('<div class=item>'+fileLink(m)+' → <code>'+esc(t)+'</code> '+(rev?'':display(m,t))+pair(r=>(!rev||rev===r+1)&&edge(r,m,t)?'<div><small>'+label[r]+'</small>'+imports(r,m,t)+'</div>':'')+'</div>')
 }}
 box.innerHTML='<details><summary>Outside sympy/assumptions/ · '+rows.length+' import pairs'+(p?' from '+(p.items.length===1?pathOf(p.items[0]):p.title):arr?' from selected files':'')+'</summary><p>Other SymPy packages and Python standard library imports are listed separately and excluded from the graph.</p>'+rows.join('')+'</details>'
}
function context(arr){
 let p=nodes.find(n=>n.id===focusId)
 outside(p,arr)
 if(!p&&!arr){isolate=false;$('context').innerHTML=nodes.length?'<b>Select a node or arrow</b> to inspect its connections. Double-click a folder to expand it.':'No changed connections for this example.';return}
 let items=arr||allPairs.filter(e=>(rev?e.n[rev-1]:!only||e.k!=='kept')&&(gid(e.a)===p.id||gid(e.b)===p.id))
 $('context').innerHTML='<div class="row between"><div class=row><b>'+(p?p.title:'Connection')+'</b>'+(p?'<button onclick="isolate=!isolate;paint();context()">'+(isolate?'Show all':'Isolate')+'</button>'+(p.items.length===1?fileLink(p.items[0]):'')+(groups[p.i].items.length>1?'<button onclick="flipGroup('+p.i+')">'+(expanded.has(p.i)?'Collapse folder':'Expand folder')+'</button>':''):'')+'</div><button onclick="focusId=\'\';paint();context()">Clear ×</button></div>'+(p&&p.items.length>1?p.items.map(fileLink).join(' · '):'')+
 items.map(e=>'<div class=item>'+(p?'<small>'+(gid(e.a)===p.id?gid(e.b)===p.id?'Internal':'Outgoing':'Incoming')+' · </small>':'')+fileLink(e.a)+' → '+fileLink(e.b)+' '+(rev?'':display(e.a,e.b)&&!calls?display(e.a,e.b):calls?({add:'Added',del:'Removed',kept:''})[e.k]:'')+(calls?' · '+(rev?e.n[rev-1]:e.n.join(' → '))+' entries':'<details><summary>Source lines</summary>'+pair(r=>!rev||rev===r+1?imports(r,e.a,e.b)?label[r]+imports(r,e.a,e.b):'':'')+'</details>')+'</div>').join('')
}
function scale(v){zoom=Math.min(5,Math.max(.55,zoom*v));paint()}
function setup(){
 let svg=$('network')
 svg.onpointerdown=e=>{
 let i=e.target.closest('[data-i]')?.dataset.i,j=e.target.closest('[data-e]')?.dataset.e,p=nodes[i]
 drag={x:e.clientX,y:e.clientY,p,j,s:svg.getScreenCTM().a,start:p?[p.x,p.y]:[...pan]}
 svg.setPointerCapture(e.pointerId)
 }
 svg.onpointermove=e=>{
 if(!drag){let p=nodes[e.target.closest('[data-i]')?.dataset.i];if(e.pointerType==='mouse')paint(isolate?focusId:p?.id||focusId);return}
 let {p,x,y,s,start}=drag,dx=(e.clientX-x)/s,dy=(e.clientY-y)/s
 if(!drag.did&&Math.hypot(dx,dy)*s<4)return
 drag.did=true
 if(p){moved[p.id]={x:start[0]+dx,y:start[1]+dy};Object.assign(p,moved[p.id])}else pan=[start[0]-dx,start[1]-dy]
 paint()
 }
 svg.onpointerleave=()=>{if(!drag)paint()}
 svg.onpointercancel=()=>drag=null
 function choose(p,j){isolate=false;focusId=p&&p.id!==focusId?p.id:'';paint();context(edges[j]?.list)}
 svg.onpointerup=e=>{if(drag&&!drag.did)choose(drag.p,drag.j);else if(drag?.p){for(let g of $('world').children)g.bend=null;paint()}drag=null}
 svg.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(nodes[e.target.dataset.i])}}
 svg.ondblclick=e=>{let p=nodes[document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-i]')?.dataset.i];if(p&&groups[p.i].items.length>1)flipGroup(p.i)}
 svg.onwheel=e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();scale(e.deltaY<0?1.15:.87)}}
}
function saveSvg(){
 let copy=$('network').cloneNode(true);copy.setAttribute('width',cam[0]);copy.setAttribute('height',cam[1]);copy.setAttribute('font-family','system-ui,sans-serif')
 let a=document.createElement('a');a.download='sympy-95-'+(calls?'calls':'imports')+'.svg';a.href=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('board')?.classList.contains('wide'))fullGraph()})
