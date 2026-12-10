// Shared arena FPS engine (bots, hitscan weapons) for the Krunker- and Shell Shockers-style games
function FPS(C){
const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(R.domElement);R.shadowMap.enabled=true;
const sc=new THREE.Scene();sc.background=new THREE.Color(C.sky);sc.fog=new THREE.Fog(C.sky,40,140);
const cam=new THREE.PerspectiveCamera(C.fov||80,1,.05,400);sc.add(cam);
function rs(){R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}rs();addEventListener('resize',rs);
sc.add(new THREE.HemisphereLight(0xffffff,0x667755,.75));const sun=new THREE.DirectionalLight(0xffffff,.7);sun.position.set(30,60,20);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-60,right:60,top:60,bottom:-60,far:200});sun.shadow.mapSize.set(2048,2048);sc.add(sun);
const boxes=[],solid=[];
function box(x,y,z,w,h,d,col,opt={}){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),opt.mat||new THREE.MeshLambertMaterial({color:col}));m.position.set(x,y+h/2,z);m.castShadow=m.receiveShadow=true;sc.add(m);boxes.push({x0:x-w/2,x1:x+w/2,y0:y,y1:y+h,z0:z-d/2,z1:z+d/2});solid.push(m);return m}
C.map(box,sc);const A=C.arena;
// HUD
const ui=document.createElement('div');ui.innerHTML=`<style>
#xh{position:fixed;left:50%;top:50%;width:22px;height:22px;margin:-11px;pointer-events:none}#xh:before,#xh:after{content:'';position:absolute;background:${C.xh||'#0f0'};box-shadow:0 0 2px #000}#xh:before{left:10px;top:0;width:2px;height:22px}#xh:after{top:10px;left:0;height:2px;width:22px}
#hit{position:fixed;left:50%;top:50%;width:30px;height:30px;margin:-15px;border:3px solid #fff;transform:rotate(45deg) scale(.6);opacity:0;pointer-events:none;transition:opacity .15s}
#hp{position:fixed;left:20px;bottom:20px;width:260px;height:26px;background:#0008;border:2px solid #fff;font:bold 16px Arial;color:#fff}#hp b{display:block;height:100%;background:${C.hpcol||'#3c3'}}#hp span{position:absolute;left:8px;top:3px}
#am{position:fixed;right:24px;bottom:18px;color:#fff;font:bold 40px Arial;text-shadow:2px 2px 0 #000;text-align:right}#am small{display:block;font-size:16px}
#kf{position:fixed;right:16px;top:14px;color:#fff;font:14px Arial;text-align:right}#kf div{background:#0007;padding:3px 8px;margin-bottom:3px;border-radius:3px}
#sb{position:fixed;left:16px;top:14px;color:#fff;font:bold 14px Arial;background:#0006;padding:8px 12px;border-radius:6px;min-width:170px}#sb .me{color:#ff0}
#dmg{position:fixed;inset:0;pointer-events:none;box-shadow:inset 0 0 120px #f00;opacity:0;transition:opacity .3s}
#zoom{position:fixed;inset:0;pointer-events:none;display:none;background:radial-gradient(circle,transparent 32%,#000 33%)}#zoom:after{content:'';position:absolute;left:0;right:0;top:50%;height:1px;background:#000}#zoom:before{content:'';position:absolute;top:0;bottom:0;left:50%;width:1px;background:#000}
#ov{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:${C.ovbg||'rgba(0,0,0,.6)'};color:#fff;font-family:Arial}
#ov h1{font-size:68px;${C.titleCss||''}}#ov button{margin-top:22px;font:bold 26px Arial;padding:12px 50px;border:0;border-radius:8px;background:${C.btn||'#2a7'};color:#fff;cursor:pointer}#ov p{margin-top:12px;text-align:center;line-height:1.5}
#ov select,#ov input{font:16px Arial;padding:6px;margin:4px}</style>
<div id="xh"></div><div id="hit"></div><div id="dmg"></div><div id="zoom"></div><div id="hp"><b></b><span></span></div><div id="am"></div><div id="kf"></div><div id="sb"></div>
<div id="ov"><h1>${C.title}</h1><div><input id="nm" placeholder="Name" maxlength="14" value="${localStorage.fpsName||'Guest'}"> ${C.classes?'<select id="cls">'+C.weapons.map((w,i)=>`<option value="${i}">${w.cls||w.name}</option>`).join('')+'</select>':''}</div><p id="res"></p><button id="go">PLAY</button><p>WASD move · Mouse aim · Click shoot · Right-click aim/scope · R reload · Space jump${C.slide?' · Shift slide':''} · Q switch weapon · Esc pause<br>First to ${C.goal||20} kills wins</p></div>`;document.body.appendChild(ui);
const $=id=>document.getElementById(id);
// actors
const NAMES=C.names;let actors=[],me,state='menu',kills={},feed=[],matchOver=false;
function spawnPt(){let best=null,bd=-1;for(let k=0;k<12;k++){const p=C.spawns[Math.random()*C.spawns.length|0];let d=1e9;for(const a of actors)if(a.alive&&a!==this)d=Math.min(d,Math.hypot(a.x-p[0],a.z-p[1]));if(d>bd){bd=d;best=p}}return best}
function mkActor(name,bot,wi){const a={name,bot,x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,hp:100,alive:true,wi:wi||0,ammo:[],reload:0,cd:0,ground:false,resp:0,k:0,d:0,slide:0,think:0,tgt:null,goal:null,strafe:1,lastSeen:0};
 a.ammo=C.weapons.map(w=>w.mag);if(bot){a.mesh=C.botMesh(Math.random());sc.add(a.mesh)}respawn(a);actors.push(a);kills[name]=0;return a}
function respawn(a){const p=spawnPt.call(a);a.x=p[0];a.z=p[1];a.y=p[2]||0;a.vx=a.vy=a.vz=0;a.hp=100;a.alive=true;a.ammo=C.weapons.map(w=>w.mag);a.reload=0;a.prot=1.5;a.yaw=Math.atan2(-(0-a.x),-(0-a.z));if(a.mesh)a.mesh.visible=true}
// collision
const PR=.35,PH=1.7;
function collide(a,dt){const ax=['x','z'];a.ground=false;
 for(const k of ax){const v=k==='x'?a.vx:a.vz;a[k]+=v*dt;for(const b of boxes){if(a.x+PR>b.x0&&a.x-PR<b.x1&&a.z+PR>b.z0&&a.z-PR<b.z1&&a.y+PH>b.y0&&a.y<b.y1){if(b.y1-a.y<=.55&&a.ground!==null){a.y=b.y1;continue}if(k==='x')a.x=v>0?b.x0-PR:b.x1+PR;else a.z=v>0?b.z0-PR:b.z1+PR}}}
 a.vy-=(C.grav||24)*dt;a.y+=a.vy*dt;if(a.y<=0){a.y=0;a.vy=0;a.ground=true}
 for(const b of boxes)if(a.x+PR>b.x0&&a.x-PR<b.x1&&a.z+PR>b.z0&&a.z-PR<b.z1&&a.y+PH>b.y0&&a.y<b.y1){if(a.vy<=0&&a.y>b.y1-.6){a.y=b.y1;a.vy=0;a.ground=true}else if(a.vy>0){a.y=b.y0-PH;a.vy=0}}
 a.x=Math.max(-A+PR,Math.min(A-PR,a.x));a.z=Math.max(-A+PR,Math.min(A-PR,a.z))}
// procedural first-person gun models, one look per weapon type
let flashTex=null;
function getFlashTex(){if(flashTex)return flashTex;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,230,1)');gr.addColorStop(.3,'rgba(255,200,80,.9)');gr.addColorStop(1,'rgba(255,120,0,0)');x.fillStyle=gr;x.beginPath();for(let i=0;i<16;i++){const a=i/16*6.283,r=i%2?12:32;x.lineTo(32+Math.cos(a)*r,32+Math.sin(a)*r)}x.fill();flashTex=new THREE.CanvasTexture(c);return flashTex}
function buildGun(type,acc){const g=new THREE.Group(),M=c=>new THREE.MeshLambertMaterial({color:c}),dk=M(0x242424),md=M(0x4d4d4d),wd=M(0x7a4a25),ac=M(acc),u=g.userData;
 const bx=(w,h,d,m,x,y,z,rx=0)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.x=rx;g.add(o);return o};
 const cy=(r,l,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,l,12),m);o.rotation.x=Math.PI/2;o.position.set(x,y,z);g.add(o);return o};
 let my=.01;
 if(type==='sniper'){bx(.08,.1,.5,dk,0,0,0);bx(.085,.12,.36,ac,0,-.03,.38);bx(.06,.05,.2,ac,0,.05,.36);bx(.09,.09,.4,ac,0,-.01,-.42);cy(.018,.62,dk,0,.02,-.86);bx(.06,.045,.09,dk,0,.02,-1.18);u.muzzle=-1.23;my=.02;
  cy(.034,.42,dk,0,.13,-.02);cy(.05,.09,dk,0,.13,-.25);cy(.045,.07,dk,0,.13,.2);bx(.03,.06,.03,md,0,.075,-.12);bx(.03,.06,.03,md,0,.075,.1);
  u.bolt=bx(.11,.022,.022,md,.07,.02,.14);bx(.06,.07,.1,dk,0,-.08,-.02);bx(.05,.13,.06,dk,0,-.12,.18,-.3)}
 else if(type==='smg'){bx(.08,.11,.3,dk,0,0,0);cy(.03,.13,md,0,.01,-.21);cy(.016,.06,dk,0,.01,-.3);u.muzzle=-.34;u.mag=bx(.05,.27,.07,dk,0,-.18,-.06);bx(.055,.14,.06,ac,0,-.12,.1,-.3);
  bx(.015,.015,.3,md,.03,0,.28);bx(.015,.015,.3,md,-.03,0,.28);bx(.08,.1,.02,md,0,-.03,.43);bx(.03,.04,.04,ac,0,.075,.08);bx(.02,.04,.02,dk,0,.07,-.13)}
 else if(type==='lmg'){bx(.12,.14,.5,dk,0,0,0);bx(.09,.09,.42,md,0,.01,-.44);for(let i=0;i<5;i++)bx(.095,.02,.03,dk,0,.035,-.3-i*.07);cy(.026,.26,dk,0,.01,-.72);cy(.036,.07,dk,0,.01,-.86);u.muzzle=-.9;
  u.mag=bx(.17,.17,.17,ac,-.03,-.16,-.04);bx(.025,.025,.22,md,0,.15,-.05);bx(.02,.05,.02,md,0,.11,-.14);bx(.02,.05,.02,md,0,.11,.05);bx(.015,.015,.3,md,.03,-.06,-.6);bx(.015,.015,.3,md,-.03,-.06,-.6);
  bx(.06,.15,.07,dk,0,-.13,.16,-.35);bx(.09,.13,.3,dk,0,-.02,.38)}
 else if(type==='shotgun'){bx(.09,.12,.32,dk,0,0,0);cy(.028,.68,md,0,.03,-.49);cy(.022,.5,dk,0,-.035,-.4);u.pump=bx(.1,.085,.2,wd,0,-.035,-.38);u.muzzle=-.85;my=.03;
  const bead=new THREE.Mesh(new THREE.SphereGeometry(.012,8,6),ac);bead.position.set(0,.065,-.8);g.add(bead);bx(.08,.12,.34,wd,0,-.045,.32,.1);bx(.09,.15,.04,dk,0,-.07,.5,.1);bx(.02,.05,.08,dk,0,-.09,.08);bx(.03,.03,.1,ac,0,.07,0)}
 else if(type==='pistol'){u.slide=bx(.07,.07,.3,md,0,.03,-.06);bx(.065,.05,.26,dk,0,-.03,-.06);bx(.065,.19,.08,ac,0,-.14,.06,-.25);bx(.02,.04,.07,dk,0,-.075,-.04);bx(.02,.02,.02,dk,0,.075,-.19);bx(.04,.02,.02,dk,0,.075,.07);cy(.015,.03,dk,0,.03,-.22);u.muzzle=-.24;my=.03}
 else{bx(.09,.12,.46,dk,0,0,0);bx(.1,.1,.26,md,0,0,-.34);cy(.02,.22,dk,0,.01,-.56);cy(.03,.07,dk,0,.01,-.68);u.muzzle=-.72;bx(.05,.025,.5,dk,0,.075,-.1);bx(.04,.05,.05,ac,0,.11,.12);bx(.02,.06,.02,dk,0,.08,-.42);
  u.mag=bx(.06,.2,.1,ac,0,-.15,-.08,.25);bx(.06,.15,.07,dk,0,-.12,.14,-.35);bx(.07,.11,.26,dk,0,-.02,.36);bx(.08,.15,.04,md,0,-.03,.5)}
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(.3,.3),new THREE.MeshBasicMaterial({map:getFlashTex(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));fl.position.set(0,my,u.muzzle-.08);fl.visible=false;g.add(fl);u.flash=fl;
 if(u.mag)u.magY=u.mag.position.y;if(u.slide)u.slideZ=u.slide.position.z;if(u.pump)u.pumpZ=u.pump.position.z;if(u.bolt)u.boltZ=u.bolt.position.z;
 g.position.set(.22,-.2,-.45);return g}
// line of sight + hitscan
const rc=new THREE.Raycaster();
function wallDist(o,d,max){rc.set(o,d);rc.far=max;const h=rc.intersectObjects(solid,false);return h.length?h[0].distance:max}
function eye(a){return new THREE.Vector3(a.x,a.y+(a.slide>0?.9:1.55),a.z)}
function dirOf(yaw,pitch){return new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))}
function rayActor(o,d,a){// returns distance & headshot to actor bounding box
 const b={x0:a.x-.4,x1:a.x+.4,y0:a.y,y1:a.y+PH+.1,z0:a.z-.4,z1:a.z+.4};let t0=0,t1=1e9;for(const[k,lo,hi]of[['x',b.x0,b.x1],['y',b.y0,b.y1],['z',b.z0,b.z1]]){const dk=d[k],ok=o[k];if(Math.abs(dk)<1e-9){if(ok<lo||ok>hi)return null}else{let ta=(lo-ok)/dk,tb=(hi-ok)/dk;if(ta>tb)[ta,tb]=[tb,ta];t0=Math.max(t0,ta);t1=Math.min(t1,tb);if(t0>t1)return null}}
 return{t:t0,head:o.y+d.y*t0>a.y+PH-.35}}
const tracers=[];
function fire(a){const W=C.weapons[a.wi];if(a.reload>0||a.cd>0||!a.alive)return;if(a.ammo[a.wi]<=0){startReload(a);return}
 a.ammo[a.wi]--;a.cd=W.rate;const o=eye(a);const scoped=a===me&&aiming&&W.zoom;let spr=W.spread*(scoped?.15:1)*(a.bot?C.botSpread||2.2:1)+(Math.hypot(a.vx,a.vz)>2?W.spread*.8:0)+(a.ground?0:W.spread);
 for(let p=0;p<(W.pellets||1);p++){const d=dirOf(a.yaw+(Math.random()-.5)*spr,a.pitch+(Math.random()-.5)*spr);const wd=wallDist(o,d,W.range||150);let best=null;
  for(const t of actors){if(t===a||!t.alive)continue;const h=rayActor(o,d,t);if(h&&h.t<wd&&(!best||h.t<best.h.t))best={t,h}}
  const end=best?best.h.t:wd;tracer(o,d,end,a===me);
  if(best)hurt(best.t,W.dmg*(best.h.head?(W.hs||1.6):1)*(best.h.t>(W.fall||60)?.6:1),a,best.h.head)}
 if(a===me){kick+=W.kick||.02;gunFx(W);snd(W.snd||'shot');if(a.ammo[a.wi]<=0)startReload(a)}else if(Math.hypot(a.x-me.x,a.z-me.z)<45)snd('far')}
function startReload(a){const W=C.weapons[a.wi];if(a.reload>0||a.ammo[a.wi]===W.mag)return;a.reload=W.reload;if(a===me)snd('reload')}
function hurt(t,dmg,by,head){if(t.prot>0)return;t.hp-=dmg;if(by===me){$('hit').style.opacity=1;$('hit').style.borderColor=head?'#f33':'#fff';setTimeout(()=>$('hit').style.opacity=0,90);snd(head?'head':'hit')}
 if(t===me){$('dmg').style.opacity=.8;setTimeout(()=>$('dmg').style.opacity=0,200)}
 if(t.bot&&!t.tgt)t.tgt=by;
 if(t.hp<=0&&t.alive){t.alive=false;t.d++;t.resp=3;if(t.mesh){t.mesh.visible=false;C.deathFx&&C.deathFx(sc,t)}by.k++;kills[by.name]=by.k;feed.unshift(`${by.name} ${head?'⊕':'→'} ${t.name}`);feed.length=Math.min(feed.length,5);
  if(by.k>=(C.goal||20))endMatch(by)}}
function tracer(o,d,len,mine){const g=new THREE.BufferGeometry().setFromPoints([o.clone().add(d.clone().multiplyScalar(mine?.6:0)).add(mine?new THREE.Vector3(0,-.15,0):new THREE.Vector3()),o.clone().add(d.clone().multiplyScalar(len))]);const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:C.tracer||0xffee88,transparent:true,opacity:.8}));sc.add(l);tracers.push({l,t:.06})}
// bots
function canSee(a,b){const o=eye(a),e=eye(b),d=e.clone().sub(o),L=d.length();d.normalize();return wallDist(o,d,L)>=L-.3}
function botAI(a,dt){const W=C.weapons[a.wi];a.think-=dt;
 if(a.think<=0){a.think=.25+Math.random()*.2;let best=null,bd=1e9;for(const t of actors){if(t===a||!t.alive)continue;const d=Math.hypot(t.x-a.x,t.z-a.z);if(d<(t===me?70:55)&&d<bd&&canSee(a,t)){bd=d;best=t}}a.tgt=best;if(!a.goal||Math.random()<.05)a.goal=C.spawns[Math.random()*C.spawns.length|0];if(Math.random()<.3)a.strafe*=-1}
 const t=a.tgt;let mx=0,mz=0;
 if(t&&t.alive){const dx=t.x-a.x,dz=t.z-a.z,dy=(t.y+1.4)-(a.y+1.55),d=Math.hypot(dx,dz);const wy=Math.atan2(-dx,-dz),wp=Math.atan2(dy,d);let dyw=Math.atan2(Math.sin(wy-a.yaw),Math.cos(wy-a.yaw));a.yaw+=dyw*Math.min(1,dt*(C.botTurn||5));a.pitch+=(wp-a.pitch)*Math.min(1,dt*6);
  const fwd=d>(W.pref||14)?1:d<6?-1:0;mx=-Math.sin(a.yaw)*fwd+Math.cos(a.yaw)*a.strafe*.7;mz=-Math.cos(a.yaw)*fwd-Math.sin(a.yaw)*a.strafe*.7;if(Math.abs(dyw)<.15&&Math.random()<dt*(W.auto?12:2.5))fire(a);if(Math.random()<dt*.4&&a.ground)a.vy=C.jump||8}
 else if(a.goal){const dx=a.goal[0]-a.x,dz=a.goal[1]-a.z,d=Math.hypot(dx,dz);if(d<2)a.goal=null;else{const wy=Math.atan2(-dx,-dz);a.yaw+=Math.atan2(Math.sin(wy-a.yaw),Math.cos(wy-a.yaw))*Math.min(1,dt*4);a.pitch*=.9;mx=-Math.sin(a.yaw);mz=-Math.cos(a.yaw)}
  if(a.stuck>1.2&&a.ground){a.vy=C.jump||8;a.goal=null;a.stuck=0}}
 const sp=(C.speed||8)*.8;a.vx+=(mx*sp-a.vx)*Math.min(1,dt*8);a.vz+=(mz*sp-a.vz)*Math.min(1,dt*8);const px=a.x,pz=a.z;collide(a,dt);a.stuck=(Math.hypot(a.x-px,a.z-pz)<dt*1.5&&(mx||mz))?(a.stuck||0)+dt:0;
 if(a.ammo[a.wi]<=0)startReload(a);a.mesh.position.set(a.x,a.y,a.z);a.mesh.rotation.y=a.yaw;C.botAnim&&C.botAnim(a,dt)}
// player
const keys={};let aiming=false,kick=0,bob=0,locked=false,paused=false;
const guns=C.weapons.map(W=>{const g=buildGun(W.model||'rifle',C.gunAccent||0xe8376d);g.scale.setScalar(.42);g.position.set(.132,-.12,-.27);g.visible=false;cam.add(g);return g});
let gun=guns[0];const gunBase=gun.position.clone();
function setGun(i){guns.forEach((g,j)=>g.visible=j===i);gun=guns[i];actT=0}
let rec=0,rroll=0,flashT=0,actT=0;const casings=[],brass=new THREE.MeshLambertMaterial({color:0xd4a437}),casGeo=new THREE.BoxGeometry(.012,.012,.03);
function animGun(dt,W){const u=gun.userData;rec=Math.max(0,rec-dt*(W.recRate||7));const rb=rec*rec*(3-2*rec);
 const rp=me.reload>0?1-me.reload/W.reload:0,rl=me.reload>0?Math.min(1,rp*6,(1-rp)*6):0;
 gun.position.set(gunBase.x*(aiming?.15:1)+Math.sin(bob)*.012*(me.ground?1:0)+rb*rroll*.01,gunBase.y+(aiming?.05:0)+Math.abs(Math.cos(bob))*.01-rl*.08+rb*.012,gunBase.z+rb*(W.back||.05));
 gun.rotation.set(rl*.5+rb*(W.lift||.22),rl*.3,rl*.5+rb*rroll*.06);
 if(u.mag)u.mag.position.y=u.magY-(me.reload>0?Math.sin(Math.PI*rp)*.4:0);
 if(u.slide)u.slide.position.z=u.slideZ+rb*.09;
 actT=Math.max(0,actT-dt);const ap=actT>0?Math.sin(Math.PI*(1-actT/u.actDur)):0;
 if(u.pump)u.pump.position.z=u.pumpZ+ap*.14;if(u.bolt){u.bolt.position.z=u.boltZ+ap*.1;u.bolt.rotation.z=ap*1.2}
 flashT-=dt;u.flash.visible=flashT>0&&gun.visible;
 for(let i=casings.length-1;i>=0;i--){const c=casings[i];c.t-=dt;c.v.y-=5*dt;c.m.position.addScaledVector(c.v,dt);c.m.rotation.x+=dt*15;c.m.rotation.y+=dt*9;if(c.t<=0){cam.remove(c.m);casings.splice(i,1)}}}
function gunFx(W){const u=gun.userData;rec=1;rroll=Math.random()-.5;flashT=.05;u.flash.rotation.z=Math.random()*6.28;u.flash.scale.setScalar(.8+Math.random()*.5);
 if(u.pump||u.bolt){actT=u.actDur=Math.min(.55,W.rate*.8);setTimeout(()=>snd('pump'),u.pump?120:60)}
 if(!aiming){const m=new THREE.Mesh(casGeo,brass);m.position.copy(gun.position).add(new THREE.Vector3(.03,.02,-.02));cam.add(m);casings.push({m,v:new THREE.Vector3(.6+Math.random()*.3,.7+Math.random()*.3,.15),t:.6})}}
addEventListener('keydown',e=>{keys[e.code]=1;if(state!=='play')return;if(e.code==='KeyR')startReload(me);if(e.code==='KeyQ'||e.code==='Digit1'||e.code==='Digit2'){if(C.weapons.length>1&&!C.classes){me.wi=e.code==='Digit1'?0:e.code==='Digit2'?1:(me.wi+1)%C.weapons.length;me.reload=0;setGun(me.wi)}else if(C.secondary!=null){me.wi=me.wi===me.cls?C.secondary:me.cls;me.reload=0;setGun(me.wi)}}if(e.code==='Space')e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=0);
let mdown=false;R.domElement.addEventListener('mousedown',e=>{if(state!=='play')return;if(!locked){R.domElement.requestPointerLock();return}if(e.button===0){mdown=true;fire(me)}if(e.button===2)aiming=true});
addEventListener('mouseup',e=>{if(e.button===0)mdown=false;if(e.button===2)aiming=false});addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===R.domElement;if(!locked&&state==='play'&&!matchOver){paused=true;$('ov').style.display='flex';$('go').textContent='RESUME';$('res').textContent='Paused'}});
addEventListener('mousemove',e=>{if(!locked)return;const s=.0022*(aiming&&C.weapons[me.wi].zoom?.35:1);me.yaw-=e.movementX*s;me.pitch=Math.max(-1.5,Math.min(1.5,me.pitch-e.movementY*s))});
function playerStep(dt){if(!me.alive){me.resp-=dt;if(me.resp<=0)respawn(me);return}
 const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
 let mx=-Math.sin(me.yaw)*f+Math.cos(me.yaw)*s,mz=-Math.cos(me.yaw)*f-Math.sin(me.yaw)*s;const l=Math.hypot(mx,mz)||1;mx/=l;mz/=l;
 let sp=(C.speed||8)*(aiming?.6:1);if(C.slide&&keys.ShiftLeft&&me.ground&&me.slide<=0&&Math.hypot(me.vx,me.vz)>4){me.slide=.7;me.vx*=1.6;me.vz*=1.6}
 if(me.slide>0){me.slide-=dt;me.vx*=1-dt*1.2;me.vz*=1-dt*1.2}else{const acc=me.ground?12:3;me.vx+=(mx*sp-me.vx)*Math.min(1,dt*acc);me.vz+=(mz*sp-me.vz)*Math.min(1,dt*acc)}
 if(keys.Space&&me.ground){me.vy=C.jump||8;if(C.bhop){me.vx*=1.08;me.vz*=1.08}}
 collide(me,dt);if(mdown&&C.weapons[me.wi].auto)fire(me)}
function endMatch(w){matchOver=true;state='over';document.exitPointerLock&&document.exitPointerLock();setTimeout(()=>{$('ov').style.display='flex';$('res').innerHTML=(w===me?'🏆 You won!':w.name+' won the match')+'<br>You: '+me.k+' kills / '+me.d+' deaths';$('go').textContent='PLAY AGAIN'},300)}
function start(){for(const a of actors)if(a.mesh)sc.remove(a.mesh);actors=[];kills={};feed=[];matchOver=false;localStorage.fpsName=$('nm').value||'Guest';
 const ci=C.classes?+$('cls').value:0;me=mkActor($('nm').value||'Guest',false,ci);me.cls=ci;
 for(let i=0;i<(C.bots||7);i++)mkActor(NAMES[i%NAMES.length],true,C.classes?Math.random()*C.weapons.length|0:0);setGun(me.wi)}
$('go').onclick=()=>{if(!paused||matchOver)start();paused=false;state='play';$('ov').style.display='none';R.domElement.requestPointerLock()};
// audio
const ac=new (window.AudioContext||window.webkitAudioContext)();const nb=ac.createBuffer(1,ac.sampleRate*.3,ac.sampleRate);{const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3)}
function snd(k){if(ac.state!=='running')ac.resume();const g=ac.createGain();g.connect(ac.destination);const t=ac.currentTime;
 if(k==='pump'){g.gain.value=.18;for(const d of[0,.13]){const s=ac.createBufferSource();s.buffer=nb;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=d?1300:2000;s.connect(f);f.connect(g);s.start(t+d,0,.05)}return}
 if(k==='shot'||k==='far'||k==='boom'){const s=ac.createBufferSource();s.buffer=nb;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=k==='far'?700:k==='boom'?600:2400;s.connect(f);f.connect(g);g.gain.value=k==='far'?.05:.25;s.start()}
 else{const o=ac.createOscillator();o.connect(g);o.type=k==='reload'?'square':'sine';o.frequency.value=k==='head'?1500:k==='hit'?900:300;g.gain.setValueAtTime(.08,t);g.gain.exponentialRampToValueAtTime(.001,t+(k==='reload'?.12:.08));o.start();o.stop(t+.15);if(k==='reload'){const o2=ac.createOscillator();o2.type='square';o2.frequency.value=200;o2.connect(g);o2.start(t+.4);o2.stop(t+.5)}}}
// loop
let lt=performance.now();
function loop(n){const dt=Math.min(.05,(n-lt)/1000);lt=n;
 if(state==='play'&&!paused&&me){for(const a of actors){a.cd-=dt;a.prot=(a.prot||0)-dt;if(a.reload>0){a.reload-=dt;if(a.reload<=0)a.ammo[a.wi]=C.weapons[a.wi].mag}if(a.bot){if(a.alive)botAI(a,dt);else{a.resp-=dt;if(a.resp<=0)respawn(a)}}}playerStep(dt)}
 for(let i=tracers.length-1;i>=0;i--){tracers[i].t-=dt;if(tracers[i].t<=0){sc.remove(tracers[i].l);tracers[i].l.geometry.dispose();tracers.splice(i,1)}}C.tick&&C.tick(dt);
 if(me){kick*=Math.pow(.001,dt);const sliding=me.slide>0;cam.position.set(me.x,me.y+(sliding?.9:1.55),me.z);cam.rotation.set(me.pitch+kick,me.yaw,0,'YXZ');
  const W=C.weapons[me.wi];const zoomed=aiming&&W.zoom;cam.fov+=((zoomed?(C.fov||80)/W.zoom:aiming?(C.fov||80)*.85:(C.fov||80))-cam.fov)*Math.min(1,dt*14);cam.updateProjectionMatrix();
  $('zoom').style.display=zoomed&&cam.fov<(C.fov||80)/W.zoom*1.3?'block':'none';gun.visible=!$('zoom').style.display.includes('block')&&me.alive;$('xh').style.display=aiming?'none':'block';
  const spd=Math.hypot(me.vx,me.vz);bob+=dt*spd*1.3;animGun(dt,W);
  $('hp').firstChild.style.width=Math.max(0,me.hp)+'%';$('hp').lastChild.textContent=me.alive?Math.ceil(me.hp)+' HP':'Respawning in '+Math.ceil(me.resp)+'…';
  $('am').innerHTML=(me.reload>0?'…':me.ammo[me.wi]+' / '+W.mag)+'<small>'+W.name+'</small>';$('kf').innerHTML=feed.map(f=>'<div>'+f+'</div>').join('');
  $('sb').innerHTML=actors.slice().sort((a,b)=>b.k-a.k).slice(0,8).map(a=>`<div class="${a===me?'me':''}">${a.k} &nbsp;${a.name}</div>`).join('')}
 R.render(sc,cam);requestAnimationFrame(loop)}
requestAnimationFrame(loop);
return{sc,box,get me(){return me},get actors(){return actors},start,fire,set state(v){state=v},get state(){return state}}}
