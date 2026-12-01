import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged,signInAnonymously,signInWithEmailAndPassword,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,collection,doc,onSnapshot,setDoc,deleteDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig,OWNER_EMAIL} from "./firebase-config.js";

const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const DAYS=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس"],PER=8;
const TYPES={lesson:"درس",prep:"تحضير",exam:"امتحان"};
const PERMS=[["t","الجدول"],["i","الدروس والامتحانات"],["n","الأخبار"],["c","حذف رسائل الدردشة"]];
const QUOTES=["العلم نور، والجهل ظلام.","من جدّ وجد، ومن زرع حصد.","اطلبوا العلم من المهد إلى اللحد.","النجاح رحلة وليس وجهة.","لا تؤجل عمل اليوم إلى الغد.","التعاون بين الزملاء سر النجاح.","الاجتهاد اليوم هو نجاحك غداً."];
const CH="ABCDEFGHJKMNPQRSTUVWXYZ23456789";
let cells={},people=[],items=[],news=[],chat=[],owner=false,tab="home",filter="all",me="",ready=false,failed=false,started=false;

const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const norm=s=>(s||"").replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/\s+/g," ").trim();
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k)||"";localStorage.setItem(k,v)}catch(e){return ""}};
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const gen=()=>{const a=new Uint32Array(5);crypto.getRandomValues(a);return[...a].map(x=>CH[x%CH.length]).join("")};
const myP=()=>people.find(p=>norm(p.n)===norm(me));
const known=()=>owner||!!(me&&myP());
const can=k=>owner||!!(myP()&&myP().p&&myP().p[k]);
const fail=()=>alert("تعذر الحفظ، تحقق من الاتصال والصلاحيات.");

// تشفير الكود (PBKDF2) بحيث لا يُخزَّن الكود نفسه
async function H(n,c){
  const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(c.trim().toUpperCase()),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(norm(n)+"|c7"),iterations:100000,hash:"SHA-256"},km,256);
  return[...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("");
}

onAuthStateChanged(auth,u=>{
  if(!u){signInAnonymously(auth).catch(()=>{failed=true;render()});return}
  owner=!u.isAnonymous&&(u.email||"").toLowerCase()===OWNER_EMAIL.toLowerCase();
  if(!started){started=true;listen()}
  render();
});
function listen(){
  const err=()=>{failed=true;render()};
  onSnapshot(collection(db,"people"),q=>{people=q.docs.map(d=>({id:d.id,...d.data()}));ready=true;render()},err);
  onSnapshot(collection(db,"timetable"),q=>{cells={};q.docs.forEach(d=>cells[d.id]=d.data().v||"");render()},err);
  onSnapshot(collection(db,"items"),q=>{items=q.docs.map(d=>({id:d.id,...d.data()}));render()},err);
  onSnapshot(collection(db,"news"),q=>{news=q.docs.map(d=>({id:d.id,...d.data()}));render()},err);
  onSnapshot(collection(db,"chat"),q=>{chat=q.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.ts-b.ts).slice(-150);render()},err);
}
function render(){
  const ok=known();
  $("nav").classList.toggle("hide",!ok);$("login").classList.toggle("hide",ok);
  ["home","table","items","news","chat","students","admin"].forEach(k=>$("p-"+k).classList.toggle("hide",!ok||tab!==k));
  if(!ok){rLogin();return}
  if(tab==="admin"&&!owner)tab="home";
  buildNav();
  ({home:rHome,table:rTable,items:rItems,news:rNews,chat:rChat,students:rStu,admin:rAdmin})[tab]();
}
function buildNav(){
  const n=$("nav");n.textContent="";
  const L=[["home","الرئيسية"],["table","الجدول"],["news","أخبار الصف"],["items","الدروس والامتحانات"],["chat","الدردشة"],["students","الطلاب"]];
  if(owner)L.push(["admin","الإدارة"]);
  L.forEach(([k,t])=>{const b=el("button",tab===k?"on":"",t);b.onclick=()=>{tab=k;render()};n.appendChild(b)});
  const o=el("button","","خروج");o.onclick=()=>{me="";ls("c7me","");if(owner)signOut(auth);else render()};n.appendChild(o);
}
function rLogin(){
  const s=$("login"),a=document.activeElement;if(s.firstChild&&a&&s.contains(a))return;
  s.textContent="";const c=el("div","card login");c.appendChild(el("h2",0,"تسجيل الدخول"));
  if(failed){c.appendChild(el("p","note","تعذر الاتصال بالخادم. تحقق من الإنترنت ومن إعدادات Firebase."));s.appendChild(c);return}
  if(!ready){c.appendChild(el("p","note","جارٍ التحميل..."));s.appendChild(c);return}
  const er=el("p","note","");er.style.color="#a8311f";
  const st=el("div");c.appendChild(st);
  st.appendChild(el("label",0,"الاسم الثلاثي"));const i=el("input");i.placeholder="اسم الطالب";i.autocomplete="off";st.appendChild(i);
  st.appendChild(el("label",0,"الكود (5 أحرف)"));const k=el("input");k.maxLength=5;k.autocomplete="off";k.style.textTransform="uppercase";k.style.direction="ltr";st.appendChild(k);
  const go=async()=>{if(!i.value.trim()||!k.value.trim())return;
    const p=people.find(x=>norm(x.n)===norm(i.value));let h="";
    try{h=await H(i.value,k.value)}catch(e){er.textContent="المتصفح لا يدعم التحقق (استخدم رابط https).";return}
    if(p&&p.h===h){me=p.n;ls("c7me",me);tab="home";render()}else er.textContent="الاسم أو الكود غير صحيح.";};
  k.onkeydown=e=>{if(e.key==="Enter")go()};
  const b=el("button","pri","دخول");b.style.marginTop="12px";b.onclick=go;st.appendChild(b);
  const ow=el("div");ow.className="hide";
  ow.appendChild(el("label",0,"بريد المشرف العام"));const em=el("input");em.type="email";ow.appendChild(em);
  ow.appendChild(el("label",0,"كلمة المرور"));const pw=el("input");pw.type="password";ow.appendChild(pw);
  const ob=el("button","pri","دخول المشرف العام");ob.style.marginTop="12px";
  ob.onclick=()=>signInWithEmailAndPassword(auth,em.value.trim(),pw.value).catch(()=>er.textContent="البريد أو كلمة المرور غير صحيحة.");
  ow.appendChild(ob);c.appendChild(ow);
  const lk=el("p");const l=el("a","lnk","دخول المشرف العام");l.onclick=()=>{st.classList.toggle("hide");ow.classList.toggle("hide")};lk.appendChild(l);c.appendChild(lk);
  c.appendChild(er);s.appendChild(c);
}
const dayList=di=>Array.from({length:PER},(_,p)=>cells["d"+di+"p"+p]||"");
function itemEl(i,del,col){
  const d=el("div","item "+i.type),top=el("div");top.appendChild(el("span","tag",TYPES[i.type]||"خبر"));top.appendChild(el("b",0,i.title));d.appendChild(top);
  if(i.notes)d.appendChild(el("div",0,i.notes));
  d.appendChild(el("div","meta",[i.subject,i.date,i.by?"من: "+i.by:""].filter(Boolean).join(" · ")));
  if(del){const x=el("button","sec","حذف");x.style.marginTop="6px";x.onclick=()=>{if(confirm("حذف؟"))deleteDoc(doc(db,col,i.id)).catch(fail)};d.appendChild(x)}
  return d;
}
function rHome(){
  const s=$("p-home");s.textContent="";
  const now=new Date(),tm=new Date();tm.setDate(tm.getDate()+1);const tdi=tm.getDay();
  const h=el("div","hero");h.appendChild(el("h2",0,(now.getHours()<12?"صباح الخير":"مساء الخير")+(owner?" أيها المشرف":" يا "+me.split(" ")[0])));
  h.appendChild(el("p",0,"أهلاً بك في موقع الصف السابع. "+now.toLocaleDateString("ar-IQ",{weekday:"long",day:"numeric",month:"long"})));s.appendChild(h);
  const g=el("div","grid");
  const c1=el("div","card");c1.appendChild(el("h2",0,"جدول الغد"));
  if(tdi<=4){c1.appendChild(el("p","meta",DAYS[tdi]));dayList(tdi).forEach((x,p)=>{const r=el("div","slot");r.appendChild(el("span",0,"الحصة "+(p+1)));r.appendChild(el("b",0,x||"—"));c1.appendChild(r)})}
  else c1.appendChild(el("p",0,"غداً عطلة، استمتع بوقتك 🌙"));g.appendChild(c1);
  const c2=el("div","card");c2.appendChild(el("h2",0,"تحضير أو امتحان الغد"));
  const t=items.filter(i=>i.date===iso(tm)&&(i.type==="prep"||i.type==="exam"));
  if(!t.length)c2.appendChild(el("p",0,"لا يوجد تحضير أو امتحان غداً ✅"));t.forEach(i=>c2.appendChild(itemEl(i)));g.appendChild(c2);
  const c5=el("div","card");c5.appendChild(el("h2",0,"آخر أخبار الصف"));
  const nl=[...news].sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,2);
  if(!nl.length)c5.appendChild(el("p",0,"لا توجد أخبار بعد."));nl.forEach(i=>c5.appendChild(itemEl({...i,type:"news"})));g.appendChild(c5);
  const c3=el("div","card");c3.appendChild(el("h2",0,"أقرب امتحان"));
  const ex=items.filter(i=>i.type==="exam"&&i.date>=iso(now)).sort((a,b)=>a.date.localeCompare(b.date))[0];
  if(ex){const d=Math.round((new Date(ex.date+"T00:00:00")-new Date(iso(now)+"T00:00:00"))/864e5);c3.appendChild(el("div","big",d===0?"اليوم":d+" يوم"));c3.appendChild(el("p",0,ex.title+(ex.subject?" · "+ex.subject:"")))}
  else c3.appendChild(el("p",0,"لا توجد امتحانات قادمة."));g.appendChild(c3);
  const c4=el("div","card");c4.appendChild(el("h2",0,"حكمة اليوم"));c4.appendChild(el("p",0,"“"+QUOTES[Math.floor(now/864e5)%QUOTES.length]+"”"));
  c4.appendChild(el("p","meta","عدد الطلاب: "+people.filter(p=>p.st).length));g.appendChild(c4);s.appendChild(g);
}
// ---- الجدول: كل خانة وثيقة مستقلة، ولا يُعاد بناء الجدول أثناء الكتابة (هذا يحل مشكلة اختفاء الحصص)
function rTable(){
  const s=$("p-table"),ed=can("t");
  if(!s.firstChild||s.dataset.ed!==String(ed)){
    s.dataset.ed=ed;s.textContent="";const c=el("div","card");c.appendChild(el("h2",0,"جدول الحصص الأسبوعي"));
    const w=el("div","wrap"),t=el("table"),h=el("tr");h.appendChild(el("th",0,"اليوم"));for(let p=1;p<=PER;p++)h.appendChild(el("th",0,"الحصة "+p));t.appendChild(h);
    DAYS.forEach((d,di)=>{const r=el("tr");r.appendChild(el("td","day",d));
      for(let p=0;p<PER;p++){const k="d"+di+"p"+p,td=el("td");
        if(ed){const i=el("input");i.dataset.k=k;i.placeholder="المادة";let tm;
          const save=()=>{clearTimeout(tm);setDoc(doc(db,"timetable",k),{v:i.value.trim()}).catch(fail)};
          i.oninput=()=>{clearTimeout(tm);tm=setTimeout(save,700)};i.onchange=save;td.appendChild(i)}
        else{td.dataset.k=k}
        r.appendChild(td)}t.appendChild(r)});
    w.appendChild(t);c.appendChild(w);c.appendChild(el("p","note",ed?"اكتب اسم المادة في أي خانة وسيُحفظ تلقائياً.":"الجدول للعرض فقط."));s.appendChild(c);
  }
  s.querySelectorAll("[data-k]").forEach(e=>{const v=cells[e.dataset.k]||"";
    if(e.tagName==="INPUT"){if(document.activeElement!==e&&e.value!==v)e.value=v}else e.textContent=v||"—"});
}
function addForm(kind){
  const col=kind==="news"?"news":"items";
  const c=el("div","card");c.appendChild(el("h2",0,kind==="news"?"إضافة خبر":"إضافة جديد"));const f=el("div");
  f.innerHTML=(kind==="news"?'':'<div class="row"><div><label>النوع</label><select class="fT"><option value="lesson">درس</option><option value="prep">تحضير</option><option value="exam">امتحان</option></select></div><div><label>المادة</label><input class="fS"></div></div>')+'<div class="row"><div><label>التاريخ</label><input class="fD" type="date"></div><div><label>المضاف من قبل</label><input class="fB"></div></div><label>العنوان</label><input class="fH"><label>التفاصيل</label><textarea class="fN" rows="3"></textarea>';
  c.appendChild(f);const b=el("button","pri","إضافة");b.style.marginTop="10px";
  b.onclick=()=>{const g=k=>{const e=f.querySelector(k);return e?e.value.trim():""};if(!g(".fH")){alert("اكتب العنوان");return}
    const ts=Date.now();
    setDoc(doc(db,col,(kind==="news"?"n":"i")+ts),{type:kind==="news"?"news":g(".fT"),subject:g(".fS"),date:g(".fD")||iso(new Date()),by:g(".fB")||(owner?"المشرف":me),title:g(".fH"),notes:g(".fN"),ts}).catch(fail);
    f.querySelectorAll("input,textarea").forEach(x=>x.value="")};
  c.appendChild(b);return c;
}
function holder(s,key,ed,form){ // يبني النموذج مرة واحدة فقط حتى لا يضيع ما يكتبه المستخدم
  if(!s.firstChild||s.dataset.ed!==String(ed)){s.dataset.ed=ed;s.textContent="";const f=el("div");if(ed)f.appendChild(form());s.appendChild(f);const l=el("div","card");l.id=key;s.appendChild(l)}
  const l=$(key);l.textContent="";return l;
}
function rItems(){
  const c=holder($("p-items"),"itl",can("i"),()=>addForm("items"));
  c.appendChild(el("h2",0,"القائمة"));const bar=el("div","bar");
  [["all","الكل"],["lesson","الدروس"],["prep","التحاضير"],["exam","الامتحانات"]].forEach(([k,t])=>{const b=el("button","sec",t);if(filter===k){b.style.background="var(--navy)";b.style.color="var(--gold2)"}b.onclick=()=>{filter=k;render()};bar.appendChild(b)});
  c.appendChild(bar);
  const l=items.filter(i=>filter==="all"||i.type===filter).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.ts||0)-(a.ts||0));
  if(!l.length)c.appendChild(el("p","note","لا يوجد شيء بعد."));l.forEach(i=>c.appendChild(itemEl(i,can("i"),"items")));
}
function rNews(){
  const c=holder($("p-news"),"nwl",can("n"),()=>addForm("news"));
  c.appendChild(el("h2",0,"أخبار الصف اليومية"));
  const l=[...news].sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.ts||0)-(a.ts||0));
  if(!l.length)c.appendChild(el("p","note","لا توجد أخبار بعد."));l.forEach(i=>c.appendChild(itemEl({...i,type:"news"},can("n"),"news")));
}
function rChat(){
  const s=$("p-chat");let box=s.querySelector(".chat");
  if(!box){
    s.textContent="";const c=el("div","card");c.appendChild(el("h2",0,"دردشة الطلاب"));box=el("div","chat");c.appendChild(box);
    const row=el("div","send"),i=el("input");i.placeholder="اكتب رسالتك...";i.maxLength=500;const b=el("button","pri","إرسال");
    const send=()=>{const t=i.value.trim();if(!t)return;i.value="";const ts=Date.now();
      setDoc(doc(db,"chat","m"+ts+Math.floor(Math.random()*999)),{name:owner?"المشرف":me,text:t,ts}).catch(fail)};
    b.onclick=send;i.onkeydown=e=>{if(e.key==="Enter")send()};row.appendChild(i);row.appendChild(b);c.appendChild(row);
    c.appendChild(el("p","note","الدردشة خاصة بطلاب الصف، التزم بالاحترام."));s.appendChild(c);
  }
  box.textContent="";const mn=owner?"المشرف":me;
  chat.forEach(m=>{const d=el("div","msg"+(m.name===mn?" me":""));d.appendChild(el("small",0,m.name));d.appendChild(el("span",0,m.text));
    if(can("c")){d.appendChild(document.createTextNode(" "));const x=el("a","","✕");x.style.cursor="pointer";x.onclick=()=>deleteDoc(doc(db,"chat",m.id)).catch(fail);d.appendChild(x)}
    box.appendChild(d)});
  box.scrollTop=box.scrollHeight;
}
function rStu(){
  const s=$("p-students");s.textContent="";const l=people.filter(p=>p.st).sort((a,b)=>a.n.localeCompare(b.n,"ar"));
  const c=el("div","card");c.appendChild(el("h2",0,"طلاب الصف ("+l.length+")"));
  const ul=el("ul","stu");l.forEach((p,i)=>ul.appendChild(el("li",0,(i+1)+". "+p.n)));c.appendChild(ul);s.appendChild(c);
}
// ---- الإدارة (للمشرف العام فقط)
async function newCode(p){const c=gen();await setDoc(doc(db,"people",p.id),{h:await H(p.n,c)},{merge:true});prompt("الكود الجديد لـ "+p.n+" (انسخه الآن، لن يظهر مرة أخرى):",c)}
function rAdmin(){
  const s=$("p-admin");
  if(!s.firstChild){
    const c0=el("div","card");c0.appendChild(el("h2",0,"إضافة شخص"));
    const ni=el("input");ni.placeholder="الاسم";c0.appendChild(ni);
    c0.appendChild(el("label",0,"النوع"));const sel=el("select");sel.innerHTML='<option value="1">طالب</option><option value="0">مشرف من خارج الطلاب</option>';c0.appendChild(sel);
    const ab=el("button","pri","إضافة وتوليد كود");ab.style.marginTop="10px";
    ab.onclick=async()=>{const n=ni.value.trim().replace(/\s+/g," ");if(!n)return;if(people.some(p=>norm(p.n)===norm(n))){alert("الاسم موجود");return}
      const id="p"+Date.now(),code=gen();await setDoc(doc(db,"people",id),{n,h:await H(n,code),st:sel.value==="1",p:{}}).catch(fail);ni.value="";prompt("كود "+n+" (انسخه الآن):",code)};
    c0.appendChild(ab);s.appendChild(c0);
    const c1=el("div","card");c1.appendChild(el("h2",0,"استيراد عدة أسماء دفعة واحدة"));
    c1.appendChild(el("p","note","اسم في كل سطر. لتحديد كود بنفسك اكتب: الاسم|الكود. وإلا يُولَّد كود تلقائي."));
    const ta=el("textarea");ta.rows=8;c1.appendChild(ta);
    const ib=el("button","pri","استيراد");ib.style.marginTop="10px";
    const res=el("pre","res");res.id="bres";res.classList.add("hide");
    ib.onclick=async()=>{const out=[];let j=0;
      for(const line of ta.value.split("\n")){const [a,b]=line.split("|");const n=(a||"").trim().replace(/\s+/g," ");if(!n)continue;
        if(people.some(p=>norm(p.n)===norm(n))){out.push(n+" : (موجود مسبقاً)");continue}
        const code=(b||"").trim().toUpperCase()||gen();
        await setDoc(doc(db,"people","p"+Date.now()+"_"+(j++)),{n,h:await H(n,code),st:true,p:{}}).catch(fail);out.push(n+" : "+code)}
      res.textContent=out.join("\n");res.classList.remove("hide");ta.value=""};
    c1.appendChild(ib);c1.appendChild(res);s.appendChild(c1);
    const l=el("div","card");l.id="adl";s.appendChild(l);
  }
  const c=$("adl");c.textContent="";c.appendChild(el("h2",0,"المشرفون والصلاحيات"));
  c.appendChild(el("p","note","فعّل الصلاحيات لأي شخص ليصبح مشرفاً. الأكواد لا تُعرض، يمكنك فقط توليد كود جديد."));
  people.forEach(p=>{const r=el("div","perm");r.appendChild(el("span","n",p.n+(p.st?"":" (مشرف)")));
    PERMS.forEach(([pk,pt])=>{const l=el("label"),cb=el("input");cb.type="checkbox";cb.checked=!!(p.p&&p.p[pk]);
      cb.onchange=()=>setDoc(doc(db,"people",p.id),{p:{[pk]:cb.checked}},{merge:true}).catch(fail);l.appendChild(cb);l.appendChild(document.createTextNode(pt));r.appendChild(l)});
    const rc=el("button","sec","كود جديد");rc.onclick=()=>newCode(p);r.appendChild(rc);
    const dl=el("button","sec","حذف");dl.onclick=()=>{if(confirm("حذف "+p.n+"؟"))deleteDoc(doc(db,"people",p.id)).catch(fail)};r.appendChild(dl);
    c.appendChild(r)});
}
