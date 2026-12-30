// Glow Worms matchmaking server: npm install && npm start
const http=require('http'),WebSocket=require('ws');
const ARENA=14000,CAP=200,FOOD_COUNT=5600,COIN_COUNT=900,CELL=200,COLS=70,SKIN_N=18,FOODS=[{xp:5,r:14,w:60},{xp:15,r:19,w:25},{xp:30,r:23,w:11},{xp:100,r:26,w:3},{xp:250,r:29,w:1}];
const NAMES=['Mimi','Rafi','Nila','Tuli','Sabbir','Joy','Riya','Tanvir','Pori','Nayeem','Sumi','Arif','Lamia','Hasan','Mitu','Rakib','Sadia','Fahim','Jui','Shuvo','Ritu','Imran','Keya','Naim','Oishi','Rony','Tisha','Sakib','Moon','Bappi'];
const rand=(a,b)=>a+Math.random()*(b-a),SKINS={length:SKIN_N};
let G=null,ids=1; // G = এখন যে ম্যাচের হিসাব চলছে
function newFood(x,y,type){if(type===undefined){let n=Math.random()*100;type=FOODS.findIndex(f=>(n-=f.w)<0)}return{x:x??rand(40,ARENA-40),y:y??rand(40,ARENA-40),t:type}}
function newWorm(x,y,color,score,name){const a=rand(0,6.28),w={x,y,a,want:a,color,score,name,trail:[],seg:[],box:[0,0,0,0],tick:0};grow(w);for(let i=200;i>0;i--)w.trail.push({x:x-Math.cos(a)*i*5,y:y-Math.sin(a)*i*5});segments(w);return w}
function grow(w){const q=Math.sqrt(w.score);w.n=Math.round(22+q*.8);w.r=Math.min(35,18+q*.2)}
// বিন্দুর অবজেক্ট বারবার নতুন না বানিয়ে পুনর্ব্যবহার (GC ঝাঁকি কমে)
// বিন্দুর অবজেক্ট বারবার নতুন না বানিয়ে পুনর্ব্যবহার (GC ঝাঁকি কমে)
function segments(w){const t=w.trail,gap=w.r*.42,out=w.seg;let k=0,px=w.x,py=w.y,acc=0,i=t.length-1,a=px,b=py,c=px,e=py;
const put=(x,y)=>{const p=out[k]||(out[k]={x,y});p.x=x;p.y=y;k++;if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>e)e=y};put(px,py);
while(k<w.n&&i>=0){const q=t[i],dx=q.x-px,dy=q.y-py,l=Math.sqrt(dx*dx+dy*dy);if(l&&acc+l>=gap){const f=(gap-acc)/l;px+=dx*f;py+=dy*f;put(px,py);acc=0}else{acc+=l;px=q.x;py=q.y;i--}}
while(k<w.n)put(px,py);out.length=k;if(i>200)t.splice(0,i-40);const m=w.box;m[0]=a;m[1]=b;m[2]=c;m[3]=e}
// খাবার গ্রিডে রাখা, যাতে শুধু কাছের খাবার খোঁজা হয়
const cell=v=>Math.max(0,Math.min(COLS-1,v/CELL|0));
function addFood(f){G.grid[cell(f.y)*COLS+cell(f.x)].push(f);G.total++}
function around(x0,y0,x1,y1,fn){for(let y=cell(y0);y<=cell(y1);y++)for(let x=cell(x0);x<=cell(x1);x++){const l=G.grid[y*COLS+x];for(let i=l.length-1;i>=0;i--)fn(l[i],l,i)}}
function hitList(list,x,y,r,skip){for(const o of list){if(o===skip)continue;const q=(r+o.r)*.8,m=o.box;if(x<m[0]-q||y<m[1]-q||x>m[2]+q||y>m[3]+q)continue;const s=o.seg;for(let i=0;i<s.length;i+=2){const dx=s[i].x-x,dy=s[i].y-y;if(dx*dx+dy*dy<q*q)return true}}return false}
const hits=(x,y,r,self)=>hitList(G.all,x,y,r,self);
const outside=w=>w.x<w.r||w.y<w.r||w.x>ARENA-w.r||w.y>ARENA-w.r;
// মানুষের মতো আচরণ: লক্ষ্য ধরে চলে, সামনের খাবার খায়, মাঝে মাঝে শিকার করে
function think(w){const near=G.all.filter(o=>{const m=o.box;return o!==w&&w.x>m[0]-300&&w.y>m[1]-300&&w.x<m[2]+300&&w.y<m[3]+300});
const now=G.clock??G.frame,dist=p=>Math.hypot(p.x-w.x,p.y-w.y),dir=p=>Math.atan2(p.y-w.y,p.x-w.x),off=a=>Math.abs(Math.atan2(Math.sin(a-w.a),Math.cos(a-w.a)));
if(w.side===undefined){w.side=Math.random()<.5?1:-1;w.bold=Math.random()<.4;w.noise=0}
if(Math.random()<.04)w.noise=rand(-.2,.2);
if(w.prey&&(now>w.until||dist(w.prey)>550||!G.all.includes(w.prey)))w.prey=null;
if(!w.prey&&w.bold&&Math.random()<.04){w.prey=near.find(o=>dist(o)<380&&o.score<w.score*1.3)||null;w.until=now+rand(90,220)}
if(!w.dest||dist(w.dest)<400)w.dest={x:rand(900,ARENA-900),y:rand(900,ARENA-900)};const way=dir(w.dest);
let hot=G.hot.find(h=>h!==w.visited&&dist(h)<700),crowd=0,strong=0;
if(hot){for(const o of G.all)if(o!==w&&Math.abs(o.x-hot.x)<250&&Math.abs(o.y-hot.y)<250){crowd++;if(o.score>w.score*1.5)strong++}
if(crowd>3||strong>1||dist(hot)<120){w.visited=hot;hot=null}}let goal;w.rush=false;
if(w.prey){const p=w.prey;goal=Math.atan2(p.y+Math.sin(p.a)*140-w.y,p.x+Math.cos(p.a)*140-w.x);w.rush=true}
else if(hot){goal=dir(hot);w.rush=crowd<2&&w.score>600&&dist(hot)>300}
else{if(!w.food||w.food.gone||now>w.giveUp||off(dir(w.food))>1.3){w.food=null;let bd=1e12;around(w.x-450,w.y-450,w.x+450,w.y+450,f=>{const a=dir(f),o=off(a);if(o>1||Math.abs(Math.atan2(Math.sin(a-way),Math.cos(a-way)))>1.2)return;const q=((f.x-w.x)**2+(f.y-w.y)**2)*(1+o*2)/(f.loot?5:1+f.t);if(q<bd){bd=q;w.food=f}});w.giveUp=now+120}
goal=w.food?dir(w.food):way}
goal+=w.noise;const edge=w.r+90;
for(const k of [0,.4,-.4,.9,-.9,1.5,-1.5,2.3,-2.3]){const a=goal+k*w.side,c=Math.cos(a),s=Math.sin(a);
if([25,55,90,135,185].every(L=>{const x=w.x+c*(L+w.r),y=w.y+s*(L+w.r);return x>edge&&y>edge&&x<ARENA-edge&&y<ARENA-edge&&!hitList(near,x,y,w.r*1.6+16)&&!(L<100&&near.some(o=>Math.hypot(o.x+Math.cos(o.a)*60-x,o.y+Math.sin(o.a)*60-y)<w.r+o.r+14))})){w.want=a;if(k){w.food=null;if(Math.abs(k)>1)w.dest=null}return}}
w.want=w.a+w.side*1.6}
// প্লেয়ারদের মতো নানা ধরনের নাম
function botName(i){const n=NAMES[i%NAMES.length],k=i/NAMES.length|0,t=10+i*37%89;return[n,n+t,'x'+n,n+'_BD',n.toLowerCase()+t,'Guest '+(10000+i*7919%89999),'Pro '+n][k%7]}
function move(w,speed,dt){const diff=Math.atan2(Math.sin(w.want-w.a),Math.cos(w.want-w.a)),turn=Math.min(10,speed/(w.r*1.1))*dt;w.a+=Math.max(-turn,Math.min(turn,diff));
w.x+=Math.cos(w.a)*speed*dt;w.y+=Math.sin(w.a)*speed*dt;const l=w.trail[w.trail.length-1];if((w.x-l.x)**2+(w.y-l.y)**2>=16)w.trail.push({x:w.x,y:w.y});segments(w)}
function drain(w,dt){w.debt=(w.debt||0)+30*dt;const n=Math.min(w.score,w.debt|0);if(n){w.score-=n;w.debt-=n;grow(w)}}
const rooms=new Set(),gold=()=>({x:rand(60,ARENA-60),y:rand(60,ARENA-60)});
function free(){let x,y,n=0;do{x=rand(500,ARENA-500);y=rand(500,ARENA-500)}while(n++<30&&hitList(G.all,x,y,400));return[x,y]}
function bot(){const i=G.bots++,[x,y]=free(),w=newWorm(x,y,(i+1)%SKIN_N,Math.floor(i<30?rand(1200,3500):rand(0,700)),botName(i));w.id=ids++;G.all.push(w)}
function newRoom(mode){const r={mode,all:[],humans:0,bots:0,frame:0,hot:[],total:0,grid:Array.from({length:COLS*COLS},()=>[]),gold:Array.from({length:COIN_COUNT},gold)};G=r;
for(let i=0;i<FOOD_COUNT;i++)addFood(newFood());while(r.all.length<CAP)bot();rooms.add(r);return r}
// রিয়েল প্লেয়ার এলে একটা কম্পিউটার সরে যায়; ২০০ রিয়েল হলে নতুন ম্যাচ
function join(ws,m){const mode=String(m.j).slice(0,12);let r=[...rooms].filter(r=>r.mode==mode&&r.humans<CAP).sort((a,b)=>b.humans-a.humans)[0]||newRoom(mode);G=r;
if(r.all.length>=CAP){const bots=r.all.filter(w=>!w.ws),low=bots.sort((a,b)=>a.score-b.score)[0];r.all.splice(r.all.indexOf(low),1)}
const int=(v,n)=>v>0&&v<n?v|0:0,l=m.look||{},[x,y]=free(),w=newWorm(x,y,int(m.skin,SKIN_N),0,String(m.name||'Player').replace(/[<>&"]/g,'').slice(0,16));
Object.assign(w,{id:ids++,ws,room:r,look:{hat:int(l.hat,4),glasses:int(l.glasses,4),acc:int(l.acc,4),pat:int(l.pat,3)},count:0,coins:0,safe:3,known:new Set()});r.all.push(w);r.humans++;ws.w=w;
send(ws,{hi:[w.id,w.x,w.y,w.a],mode})}
const send=(ws,o)=>ws.readyState==1&&ws.bufferedAmount<1e6&&ws.send(JSON.stringify(o));
function remove(w){const r=w.room;const i=r.all.indexOf(w);if(i<0)return;r.all.splice(i,1);r.humans--;if(!r.humans)rooms.delete(r)}
function die(w){const s=w.seg,clip=v=>Math.max(40,Math.min(ARENA-40,v));for(let k=0;k<s.length&&G.total<9000;k+=3){const f=newFood(clip(s[k].x+rand(-18,18)),clip(s[k].y+rand(-18,18)),2);f.loot=1;addFood(f)}
G.hot.push({x:clip(w.x),y:clip(w.y),life:7});if(w.ws){send(w.ws,{dead:[w.score,w.n,w.count,w.coins]});remove(w)}else G.all.splice(G.all.indexOf(w),1)}
function eat(w){const reach=w.r+6;let got=0;around(w.x-reach-25,w.y-reach-25,w.x+reach+25,w.y+reach+25,(f,l,i)=>{const q=reach+FOODS[f.t].r;if((f.x-w.x)**2+(f.y-w.y)**2>=q*q)return;f.gone=1;l[i]=l[l.length-1];l.pop();G.total--;got+=FOODS[f.t].xp;if(w.ws)w.count++});if(got){w.score+=got;grow(w)}
if(w.ws)for(const c of G.gold)if((c.x-w.x)**2+(c.y-w.y)**2<(w.r+18)**2){w.coins++;Object.assign(c,gold())}}
function tick(r,dt){G=r;r.frame++;for(const w of [...r.all]){if(!r.all.includes(w))continue;
if(!w.ws){if(--w.tick<0){w.tick=7;think(w)}w.boost=w.rush&&w.score>300}else w.boost=w.press&&w.score>0;
if(w.boost)drain(w,dt);move(w,w.boost?384:228,dt);eat(w);w.safe-=dt;if(outside(w)||(!(w.safe>0)&&hits(w.x,w.y,w.r*.8,w)))die(w)}
for(let n=0;n<20&&r.total<FOOD_COUNT;n++)addFood(newFood());r.hot=r.hot.filter(h=>(h.life-=dt)>0);while(r.all.length<CAP)bot()}
function snapshot(r){G=r;const R=Math.round,top=(r.snaps=(r.snaps||0)+1)%10==1&&[...r.all].sort((a,b)=>b.score-a.score);
let sorted=top;for(const me of r.all){if(!me.ws)continue;const vis=(x,y,m)=>Math.abs(x-me.x)<1500+m&&Math.abs(y-me.y)<1000+m,s=[],seen=new Set();
for(const w of r.all){const b=w.box;if(w!==me&&(b[2]<me.x-1500||b[0]>me.x+1500||b[3]<me.y-1000||b[1]>me.y+1000))continue;const row=[w.id,R(w.x),R(w.y),+w.a.toFixed(2),w.score,w.boost?1:0];seen.add(w.id);
if(w!==me&&!me.known.has(w.id))row.push(w.name,w.color,w.look||0,w.seg.filter((_,i)=>i%4==0).flatMap(p=>[R(p.x),R(p.y)]));s.push(row)}me.known=seen;
const f=[];around(me.x-1500,me.y-1000,me.x+1500,me.y+1000,o=>f.push(R(o.x),R(o.y),o.t));
const o={s,f,g:r.gold.filter(c=>vis(c.x,c.y,0)).flatMap(c=>[R(c.x),R(c.y)]),me:[me.count,me.coins]};
const mustTop=!me.gotTop;if(top||mustTop){sorted=sorted||[...r.all].sort((a,b)=>b.score-a.score);me.gotTop=1;o.top=sorted.slice(0,10).map(w=>[w.name,w.score,w.id]);o.rank=sorted.indexOf(me)+1;o.total=r.all.length;o.dots=r.all.filter(w=>w!==me).flatMap(w=>[R(w.x/50)*50,R(w.y/50)*50,w.n>60?1:0])}send(me.ws,o)}}
const server=http.createServer((q,res)=>res.end(JSON.stringify([...rooms].map(r=>({mode:r.mode,real:r.humans,total:r.all.length})))));
new WebSocket.Server({server,maxPayload:512}).on('connection',ws=>{ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch(e){return}if(!m)return;
if(m.j&&!ws.w)join(ws,m);else if(ws.w&&Number.isFinite(m.a)){ws.w.want=m.a;ws.w.press=!!m.b}});ws.on('close',()=>ws.w&&remove(ws.w));ws.on('error',()=>{})});
let n=0,last=Date.now();setInterval(()=>{const t=Date.now(),dt=Math.min(.1,(t-last)/1000);last=t;n++;for(const r of rooms){tick(r,dt);if(n%3==0)snapshot(r)}},33);
server.listen(process.env.PORT||8080,()=>console.log('Glow Worms server ready'));
