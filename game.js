// 游戏逻辑：拼字答题 + 生命/限时 + 提示/加时 + 地图 + BGM(WebAudio)
const TIER = {1:{nm:"入门",time:75},2:{nm:"进阶",time:60},3:{nm:"高手",time:50}};
const TIER_ORDER=[1,2,3];
const $=s=>document.querySelector(s);
const S = JSON.parse(localStorage.getItem("punned") || "{}");
if(!S.done) S.done=[];           // 已通关关卡索引
if(!S.best) S.best=0;
if(!S.sound) S.sound=true;
let cur=0,hp=3,timer=null,left=0,answered=false;

function save(){localStorage.setItem("punned",JSON.stringify(S));}

function show(id){document.querySelectorAll(".screen").forEach(x=>x.classList.remove("on"));$(id).classList.add("on");}

function homeRefresh(){
  $("#st-done").textContent=S.done.length;
  $("#st-best").textContent=S.best;
  const next=S.done.length>=LEVELS.length?LEVELS.length-1:S.done.length;
  $("#btn-start").textContent = S.done.length?"继续挑战 · 第"+(next+1)+"关":"开始游戏";
}

function toast(t){const x=$("#toast");x.textContent=t;x.classList.add("on");setTimeout(()=>x.classList.remove("on"),900);}

function loadLevel(i){
  cur=i;const L=LEVELS[i];hp=3;answered=false;
  const tier=TIER[L.d];
  $("#lv-line").innerHTML=`<span class="badge b${L.d}">${tier.nm}</span>第 ${i+1}/${LEVELS.length} 关`;
  $("#bar-i").style.width=((S.done.length)/LEVELS.length*100)+"%";
  $("#bigemoji").textContent=L.e;
  $("#hintcard").innerHTML=L.q;
  left=tier.time;
  $("#t-num").textContent=left;
  renderHP();renderSlots();renderTiles();
  $("#btn-hint").disabled=false;
  clearInterval(timer);
  timer=setInterval(()=>{left--;$("#t-num").textContent=left;
    if(left<=10)$("#t-num").style.color="var(--red)";else $("#t-num").style.color="";
    if(left<=0){clearInterval(timer);fail("时间到！");}},1000);
}

function renderHP(){$("#hp").innerHTML="❤️".repeat(hp)+"🖤".repeat(3-hp);}

function renderSlots(){
  const L=LEVELS[cur];$("#slots").innerHTML="";
  L.a.split("").forEach((ch,idx)=>{
    const d=document.createElement("div");d.className="slot";d.dataset.i=idx;
    d.onclick=()=>{ if(!d.classList.contains("filled"))return;
      const t=$("#tiles").querySelector(`[data-s='${d.dataset.s}']`);
      if(t){t.classList.remove("used");}
      d.classList.remove("filled");d.textContent="";delete d.dataset.s;};
    $("#slots").appendChild(d);});
}

function renderTiles(){
  const L=LEVELS[cur];
  const chars=[...L.a];
  const decoys="的一是了我有在和他人就发财不没过大文化画个说吧哦呀啊嗯呢哈".split("").filter(c=>!chars.includes(c));
  while(chars.length<8){chars.push(decoys[Math.floor(Math.random()*decoys.length)]);}
  // 打乱
  const arr=chars.map((c,i)=>({c,i:Math.random()})).sort((x,y)=>x.i-y.i);
  $("#tiles").innerHTML="";
  arr.forEach(o=>{
    const b=document.createElement("button");b.className="tile";b.textContent=o.c;
    b.onclick=()=>{ if(b.classList.contains("used"))return;
      const empty=[...$("#slots").children].find(s=>!s.classList.contains("filled"));
      if(!empty)return;
      empty.textContent=o.c;empty.classList.add("filled");empty.dataset.s=b.dataset.s||(b.dataset.s=Math.random());
      b.classList.add("used");
      // 把 tile 引用存到 slot
      empty.dataset.ti=[...$("#tiles").children].indexOf(b);
      check();};
    $("#tiles").appendChild(b);});
}


function guess(){
  const word=[...$("#slots").children].map(s=>s.textContent).join("");
  return word;
}
function check(){
  const L=LEVELS[cur];
  if([...$("#slots").children].every(s=>s.classList.contains("filled"))){
    const w=guess();
    if(w===L.a){pass();}else{hp--;renderHP();
      if(hp<=0){fail("心都用完了");}else{
        toast("不对哦，再想想");
        // 抖动
        $("#slots").animate?$("#slots").animate([{transform:"translateX(0)"},{transform:"translateX(-8px)"},{transform:"translateX(8px)"},{transform:"translateX(0)"}],{duration:260}):null;
      }
    }
  }
}
function pass(){
  clearInterval(timer);answered=true;
  const L=LEVELS[cur];
  const tier=TIER[L.d];
  const gain=10+(L.d-1)*30+left;
  if(!S.done.includes(cur))S.done.push(cur);
  S.best=Math.max(S.best,(S.best||0)+gain);
  save();
  $("#m-em").textContent="🎉";
  $("#m-title").textContent="答对了！"+L.a;
  $("#m-pun").innerHTML="<b>谐音小课堂：</b>"+L.why;
  $("#m-btn").textContent = cur+1>=LEVELS.length?"查看成绩":"下一关";
  $("#modal").classList.add("on");
}
function fail(msg){
  clearInterval(timer);answered=true;
  const L=LEVELS[cur];
  $("#m-em").textContent="😅";
  $("#m-title").textContent=msg+"，答案是「"+L.a+"」";
  $("#m-pun").innerHTML="<b>谐音小课堂：</b>"+L.why;
  $("#m-btn").textContent="再试一次";
  $("#modal").classList.add("on");
}
// 提示：亮出答案的第一个未填字
$("#btn-hint").onclick=()=>{
  if(answered)return;
  const L=LEVELS[cur];
  const slots=[...$("#slots").children];
  const w=slots.map(s=>s.textContent).join("");
  if(w===L.a.slice(0,w.length)&&w.length<L.a.length){
    const need=L.a[w.length];
    const t=[...$("#tiles").children].find(b=>b.textContent===need&&!b.classList.contains("used"));
    if(t)t.click();else{ // 字不在候选里（理论不发生），直接填
      const s=slots[w.length];s.textContent=need;s.classList.add("filled");check();}
  }
};
$("#btn-time").onclick=()=>{
  if(answered)return;
  left+=15;$("#t-num").textContent=left;toast("+15 秒");
};
$("#btn-back").onclick=()=>{clearInterval(timer);show("#play");/*stay*/;renderMap();show("#map");};
$("#btn-start").onclick=()=>{ homeNext(); };
$("#btn-map").onclick=()=>{renderMap();show("#map");};
function homeNext(){
  const next=S.done.length>=LEVELS.length?LEVELS.length-1:S.done.length;
  loadLevel(next);show("#play");
}
$("#m-btn").onclick=()=>{
  $("#modal").classList.remove("on");
  const L=LEVELS[cur];
  if($("#m-btn").textContent==="再试一次"){loadLevel(cur);return;}
  if(cur+1>=LEVELS.length){
    // 通关总结
    $("#m-em").textContent="🏆";$("#m-title").textContent="全部通关！";
    $("#m-pun").innerHTML=`50 关全部拿下，最终得分 <b>${S.best}</b>，谐音梗十级学者就是你！`;
    $("#m-btn").textContent="回到首页";return;
  }
  loadLevel(cur+1);
};
// 地图
function renderMap(){
  const tiers=$("#tiers");tiers.innerHTML="";
  TIER_ORDER.forEach(td=>{
    const t=TIER[td];
    const box=document.createElement("div");box.className="tier";
    const idxs=LEVELS.map((L,i)=>({L,i})).filter(x=>x.L.d===td);
    box.innerHTML=`<div class="th"><span class="badge b${td}">${t.nm}</span><span class="nm">${t.nm}</span><span class="ds">${idxs.length} 关 · 每关 ${t.time} 秒</span></div><div class="lvgrid"></div>`;
    const g=box.querySelector(".lvgrid");
    idxs.forEach(({L,i})=>{
      const d=document.createElement("div");
      const done=S.done.includes(i);
      const unlocked=done||i===S.done.length||S.done.length>=LEVELS.length;
      d.className="lv"+(done?" done":unlocked?"":" lock")+(i===S.done.length&&!done?" now":"");
      d.innerHTML=`<div class="e">${done?"✅":unlocked?"🎯":"🔒"}</div>${i+1}`;
      d.onclick=()=>{loadLevel(i);show("#play");};
      g.appendChild(d);});
    tiers.appendChild(box);});
}
// BGM：WebAudio 八音盒循环
let ac=null,bgmOn=S.sound;
function bgmLoop(){
  if(!ac)return;
  const notes=[261.63,220.00,174.61,196.00]; // C Am F G 根音
  const step=ac.currentTime;
  const beat=60/84;
  for(let i=0;i<16;i++){
    const f=notes[Math.floor(i/4)%4]*(i%8===6?1.5:1);
    const o=ac.createOscillator(),g=ac.createGain();
    o.type="sine";o.frequency.value=f;
    const t=step+i*beat*0.5;
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(0.12,t+0.02);
    g.gain.exponentialRampToValueAtTime(0.001,t+0.9);
    o.connect(g).connect(ac.destination);
    o.start(t);o.stop(t+1);
  }
  setTimeout(()=>{if(bgmOn&&ac)bgmLoop();},16*beat*0.5*1000-100);
}
function startBGM(){
  if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();
  if(ac.state==="suspended")ac.resume();
  bgmLoop();
}
const bbtn=$("#bgmbtn");
function syncBgmBtn(){bbtn.classList.toggle("off",!bgmOn);bbtn.textContent=bgmOn?"🎵":"🔇";}
syncBgmBtn();
bbtn.onclick=()=>{bgmOn=!bgmOn;S.sound=bgmOn;save();syncBgmBtn();
  if(bgmOn){startBGM();}else if(ac){ac.suspend();}};
document.addEventListener("pointerdown",function once(){if(bgmOn)startBGM();document.removeEventListener("pointerdown",once);},{once:true});
document.addEventListener("visibilitychange",()=>{if(!ac)return;document.hidden?ac.suspend():(bgmOn&&ac.resume());});
// 启动
homeRefresh();
