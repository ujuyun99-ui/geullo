{
const CATS=['일상','관계·가족','마음','진로·학업','직장','법률','돈·재무','건강','기타'];
const S={sb:null,session:null,me:null,nick:'',admin:false,posts:[],postsReady:false,experts:{},expNames:{},apps:[],appNames:{},myApp:null,
  cat:'전체',exCat:'전체',mineTab:'p',myCmtIds:[],notis:[],nset:{enabled:true,expert_only:false},notiTimer:null,notiSeen:null,route:'home',postId:null,post:null,cmts:[],failed:'',signup:false};
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>{const t=new Date(v).getTime(),d=new Date(t),n=Date.now()-t;if(n<6e4)return '방금';if(n<36e5)return Math.floor(n/6e4)+'분 전';if(n<864e5)return Math.floor(n/36e5)+'시간 전';return d.getFullYear()+'. '+(d.getMonth()+1)+'. '+d.getDate()+'.'};
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const needLogin='로그인해야 할 수 있어요. <a href="#login">로그인하기</a>';

const opts=CATS.map(c=>`<option>${c}</option>`).join('');
$('wCat').innerHTML=opts;$('aField').innerHTML=opts;

function chips(el,cur,key){
  el.innerHTML=['전체',...CATS].map(c=>`<button type="button" class="chip" data-c="${c}" aria-pressed="${c===cur}">${c}</button>`).join('');
  el.onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;
    if(el.id==='homeCats'){S.cat=b.dataset.c;location.hash='board'}else{S[key]=b.dataset.c;renderAll()}};
}
function card(p){
  const ex=p.expert_count;
  return `<a class="post" href="#post-${esc(p.id)}">
    <div class="meta"><span class="tag">${esc(p.cat)}</span>${ex?`<span class="ok">전문가 답변 ${ex}</span>`:'<span class="wait">답변 기다리는 중</span>'}</div>
    <h3>${esc(p.title)}</h3><p>${esc(p.body)}</p>
    <div class="meta" style="margin-top:8px"><span>${p.anon?'익명':esc(p.nickname||'회원')}</span><span>${fmt(p.created_at)}</span><span>덧글 ${p.comment_count}</span><span>공감 ${p.like_count||0}</span></div></a>`;
}
function emptyMsg(t){
  if(S.failed)return `<div class="empty">${esc(S.failed)}</div>`;
  if(!S.postsReady)return '<div class="empty">글을 불러오는 중이에요…</div>';
  return `<div class="empty">${t}</div>`;
}

function renderHome(){
  chips($('homeCats'),null,'cat');
  const r=S.posts.slice(0,3);
  $('recent').innerHTML=r.length?r.map(card).join(''):emptyMsg('아직 올라온 글이 없어요. 첫 이야기를 남겨 주세요.<br><br><a class="btn" href="#write">글 남기기</a>');
  $('statPosts').textContent=S.posts.length;
  $('statExperts').textContent=Object.keys(S.experts).length;
}
function renderBoard(){
  chips($('boardCats'),S.cat,'cat');
  const q=$('q').value.trim().toLowerCase(),st=$('status').value;
  const l=S.posts.filter(p=>(S.cat==='전체'||p.cat===S.cat)&&(!q||(p.title+' '+p.body).toLowerCase().includes(q))&&(st==='all'||(st==='done')===(p.expert_count>0)));
  $('boardList').innerHTML=l.length?l.map(card).join(''):emptyMsg(S.posts.length?'조건에 맞는 글이 없어요.':'아직 올라온 글이 없어요. 첫 이야기를 남겨 주세요.');
}
function renderExpert(){
  chips($('exCats'),S.exCat,'exCat');
  const l=S.posts.filter(p=>!p.expert_count&&(S.exCat==='전체'||p.cat===S.exCat));
  $('waitList').innerHTML=l.length?l.map(card).join(''):emptyMsg('지금은 답변을 기다리는 글이 없어요.');
  const mine=S.experts[S.me];
  $('meExpert').innerHTML=mine?`<div class="note" style="color:var(--ink)"><span class="badge">전문가</span>로 등록되어 있어요 · ${esc(mine.field)} · ${esc(mine.title)}</div>`:'';
  $('applyForm').hidden=!!mine;
  if(S.myApp&&!mine)$('aMsg').textContent='신청을 받았어요. 운영자 확인을 기다리는 중이에요.';
  $('adminBox').hidden=!S.admin;
  if(S.admin){
    const pend=S.apps.filter(a=>!S.experts[a.user_id]);
    $('appList').innerHTML=pend.length?pend.map(a=>`<div class="cmt"><b>${esc(S.appNames[a.user_id]||'회원')}</b> · ${esc(a.field)} · ${esc(a.title)}<div class="txt">${esc(a.intro)}</div>
      <div class="row"><button class="sm" data-ok="${esc(a.user_id)}">전문가로 등록</button><button class="sm ghost" data-no="${esc(a.user_id)}">거절</button></div></div>`).join(''):'<p class="hint">새 신청이 없어요.</p>';
    const ex=Object.entries(S.experts);
    $('exList').innerHTML=ex.length?ex.map(([id,e])=>`<div class="row" style="justify-content:space-between;margin-bottom:10px"><span><b>${esc(S.expNames[id]||'회원')}</b> · ${esc(e.field)} · ${esc(e.title)}</span><button class="sm ghost" data-rm="${esc(id)}">해제</button></div>`).join(''):'<p class="hint">아직 등록된 전문가가 없어요.</p>';
  }
}
function renderPost(){
  const p=S.post;
  if(!p){$('postBox').innerHTML=emptyMsg(S.postLoading?'글을 불러오는 중이에요…':'이 글을 찾을 수 없어요. 지워졌을 수 있어요.');$('cmtList').innerHTML='';$('cmtForm').hidden=true;$('cmtHead').hidden=true;return}
  $('cmtForm').hidden=false;$('cmtHead').hidden=false;
  $('postBox').innerHTML=`<article class="letter">
    <div class="meta"><span class="tag">${esc(p.cat)}</span><span>${p.anon?'익명':esc(p.nickname||'회원')}</span><span>${fmt(p.created_at)}</span></div>
    <h1 style="margin-top:12px">${esc(p.title)}</h1>
    <div class="body">${esc(p.body)}</div>
    <div class="row" style="margin-top:16px"><button class="sm like" id="likeBtn" aria-pressed="${!!p.liked}">${p.liked?'공감했어요':'공감해요'} ${p.like_count||0}</button>${(p.mine||S.admin)?`<button class="sm ghost" id="delPost">글 지우기</button>`:''}</div></article>`;
  const c=S.cmts;
  $('cmtHead').textContent='덧글 '+c.length;
  $('cmtList').innerHTML=c.length?c.map(m=>{const ex=m.expert_field;const who=m.author?esc(m.nickname||'회원'):'글쓴이';
    return `<div class="cmt ${ex?'ex':''}"><div class="meta"><b style="color:var(--ink)">${who}</b>${ex?`<span class="badge">전문가 · ${esc(m.expert_field)}</span><span>${esc(m.expert_title)}</span>`:''}${m.is_op?'<span class="tag">글쓴이</span>':''}<span>${fmt(m.created_at)}</span></div>
    <div class="txt">${esc(m.body)}</div>${(m.mine||S.admin)?`<button class="sm ghost" data-dc="${esc(m.id)}">지우기</button>`:''}</div>`}).join('')
    :'<div class="empty">아직 덧글이 없어요. 전문가의 의견을 기다리고 있어요.</div>';
  const ex=S.experts[S.me];
  $('cLabel').textContent=ex?'전문가로 의견 남기기':'덧글 남기기';
  $('cSubmit').textContent=ex?'전문가 의견 남기기':'덧글 남기기';
}
function renderLogin(){
  const inn=!!S.me;
  $('lIn').hidden=inn;$('lOut').hidden=!inn;
  $('lHead').textContent=inn?'내 정보':(S.signup?'회원가입':'로그인');
  $('tabIn').setAttribute('aria-pressed',!S.signup);$('tabUp').setAttribute('aria-pressed',S.signup);
  $('nickField').hidden=!S.signup;$('lSubmit').textContent=S.signup?'회원가입':'로그인';
  $('lPw').autocomplete=S.signup?'new-password':'current-password';
  if(inn){$('lWho').textContent=(S.session.user.email||'')+' 계정으로 로그인했어요.';if(document.activeElement!==$('lNick2'))$('lNick2').value=S.nick}
}
function loginFirst(t){return `<div class="empty">${t}<br><br><a class="btn" href="#login">로그인하기</a></div>`}
function renderMine(){
  [['mTabP','p'],['mTabC','c'],['mTabL','l']].forEach(([id,k])=>$(id).setAttribute('aria-pressed',S.mineTab===k));
  if(!S.me){$('mineList').innerHTML=loginFirst('로그인하면 내가 쓴 글을 모아 볼 수 있어요.');return}
  const t=S.mineTab,l=S.posts.filter(p=>t==='p'?p.mine:t==='l'?p.liked:S.myCmtIds.includes(p.id));
  $('mineList').innerHTML=l.length?l.map(card).join(''):emptyMsg(t==='p'?'아직 쓴 글이 없어요. <a href="#write">글 남기기</a>':t==='l'?'아직 공감한 글이 없어요.':'아직 덧글을 단 글이 없어요.');
}
function renderAlerts(){
  if(!S.me){$('alertList').innerHTML=loginFirst('로그인하면 내 글에 달린 새 덧글을 알려 드려요.');$('readAll').hidden=true;return}
  $('readAll').hidden=!S.notis.some(n=>!n.read);
  $('alertList').innerHTML=S.notis.length?S.notis.map(n=>`<a class="noti ${n.read?'':'new'}" href="#post-${esc(n.post_id)}" data-nid="${esc(n.id)}">
    <div class="meta">${n.from_expert?'<span class="ok">전문가 덧글</span>':'<span class="tag">새 덧글</span>'}<span>${fmt(n.created_at)}</span>${n.read?'':'<b style="color:var(--blue)">새 알림</b>'}</div>
    <h3 style="margin:6px 0 4px">${esc(n.post_title)}</h3><p class="hint" style="margin:0">${esc(n.preview||'')}</p></a>`).join('')
    :'<div class="empty">아직 알림이 없어요.</div>';
  $('nOn').checked=S.nset.enabled;$('nEx').checked=S.nset.expert_only;$('nEx').disabled=!S.nset.enabled;
  $('nBrowser').checked=!!lsGet('geullo-browser-noti')&&window.Notification?.permission==='granted';
  $('nBrowser').disabled=!window.Notification;
  [$('nOn'),$('nEx'),$('nBrowser')].forEach(i=>i.closest('.field').style.opacity=S.me?1:.5);
}
function renderAll(){
  const un=S.notis.filter(n=>!n.read).length;
  $('alertLink').innerHTML='알림'+(un?`<span class="dot">${un>99?'99+':un}</span>`:'');
  $('authLink').textContent=S.me?'내 정보':'로그인';
  ({home:renderHome,board:renderBoard,write:()=>{},expert:renderExpert,post:renderPost,login:renderLogin,mine:renderMine,alerts:renderAlerts})[S.route]();
  if(S.route!=='home')renderHome();
}

// data
async function loadPosts(){
  if(!S.sb)return;
  const {data,error}=await S.sb.from('posts_view').select('*').order('created_at',{ascending:false}).limit(500);
  if(error){S.failed='글을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.';console.error(error)}else{S.failed='';S.posts=data;S.postsReady=true}
  renderAll();
}
async function loadExperts(){
  if(!S.sb)return;
  const {data}=await S.sb.from('experts').select('*');
  S.experts={};(data||[]).forEach(e=>S.experts[e.user_id]=e);
  if(S.admin)S.expNames=await nicks(Object.keys(S.experts));
  renderAll();
}
async function nicks(ids){
  if(!ids.length)return {};
  const {data}=await S.sb.from('profiles').select('id,nickname').in('id',ids);
  const m={};(data||[]).forEach(p=>m[p.id]=p.nickname);return m;
}
async function loadApps(){
  if(!S.sb||!S.me){S.apps=[];S.myApp=null;return}
  const {data}=await S.sb.from('applications').select('*').order('created_at');
  S.apps=data||[];S.myApp=S.apps.find(a=>a.user_id===S.me)||null;
  if(S.admin)S.appNames=await nicks(S.apps.map(a=>a.user_id));
  renderAll();
}
async function loadPost(id){
  S.postLoading=true;renderPost();
  const [p,c]=await Promise.all([
    S.sb.from('posts_view').select('*').eq('id',id).maybeSingle(),
    S.sb.from('comments_view').select('*').eq('post_id',id).order('created_at')]);
  if(S.postId!==id)return;
  S.postLoading=false;S.post=p.data||null;S.cmts=c.data||[];
  renderPost();
}
async function loadMyCmts(){
  const {data}=await S.sb.from('comments_view').select('post_id').eq('mine',true);
  S.myCmtIds=[...new Set((data||[]).map(c=>c.post_id))];if(S.route==='mine')renderMine();
}
async function loadNotis(){
  if(!S.me){S.notis=[];return}
  const {data,error}=await S.sb.from('notifications_view').select('*').order('created_at',{ascending:false}).limit(50);
  if(error)return;
  const fresh=data.filter(n=>!n.read&&S.notiSeen&&!S.notiSeen.has(n.id));
  S.notiSeen=new Set(data.map(n=>n.id));S.notis=data;
  if(fresh.length&&lsGet('geullo-browser-noti')&&window.Notification?.permission==='granted'&&document.visibilityState!=='visible'){
    try{const n=fresh[0];new Notification('글로 소통: '+(n.from_expert?'전문가 덧글':'새 덧글'),{body:n.post_title+(fresh.length>1?` 외 ${fresh.length-1}건`:'')})}catch(e){}
  }
  renderAll();
}
async function loadNset(){
  const {data}=await S.sb.from('notify_settings').select('*').eq('user_id',S.me).maybeSingle();
  S.nset=data?{enabled:data.enabled,expert_only:data.expert_only}:{enabled:true,expert_only:false};
}
async function saveNset(){
  const {error}=await S.sb.from('notify_settings').upsert({user_id:S.me,...S.nset});
  $('nMsg').textContent=error?'저장하지 못했어요.':'저장했어요.';
}
async function onSession(session){
  S.session=session;S.me=session?.user?.id||null;S.admin=false;S.nick='';
  if(S.me){
    const [{data:adm},{data:pr}]=await Promise.all([S.sb.rpc('is_admin'),S.sb.from('profiles').select('nickname').eq('id',S.me).maybeSingle()]);
    S.admin=!!adm;
    if(pr)S.nick=pr.nickname;
    else{S.nick=session.user.user_metadata?.nickname||'회원';await S.sb.from('profiles').upsert({id:S.me,nickname:S.nick})}
  }
  S.notis=[];S.notiSeen=null;S.myCmtIds=[];clearInterval(S.notiTimer);
  if(S.me){loadNset().then(renderAll);loadNotis();S.notiTimer=setInterval(loadNotis,60000);if(S.route==='mine')loadMyCmts()}
  renderAll();loadPosts();loadExperts();loadApps();if(S.postId)loadPost(S.postId);
}

// routing
function route(){
  const h=location.hash.slice(1)||'home';
  let r=h,pid=null;
  if(h.startsWith('post-')){r='post';pid=h.slice(5)}
  if(!['home','board','write','expert','post','login','mine','alerts'].includes(r))r='home';
  if(r==='mine'&&S.me)loadMyCmts();
  S.route=r;
  document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!=='v-'+r);
  document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.dataset.v===r||(r==='post'&&a.dataset.v==='board')));
  if(r==='post'){if(pid!==S.postId){S.postId=pid;S.post=S.posts.find(p=>p.id===pid)||null;S.cmts=[];if(S.sb)loadPost(pid)}}
  else{S.postId=null;S.post=null;S.cmts=[]}
  renderAll();window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);

// write
const draft=lsGet('geullo-draft');
if(draft){$('wTitle').value=draft.t||'';$('wBody').value=draft.b||'';if(draft.c)$('wCat').value=draft.c}
const cnt=()=>$('wCount').textContent=$('wBody').value.length+' / 5000';cnt();
['wTitle','wBody','wCat'].forEach(i=>$(i).addEventListener('input',()=>{cnt();lsSet('geullo-draft',{t:$('wTitle').value,b:$('wBody').value,c:$('wCat').value})}));
$('writeForm').addEventListener('submit',async e=>{
  e.preventDefault();const m=$('wMsg');
  const title=$('wTitle').value.trim(),body=$('wBody').value.trim();
  if(!title||!body){m.textContent='제목과 내용을 모두 적어 주세요.';return}
  if(!S.me){m.innerHTML=needLogin;return}
  $('wSubmit').disabled=true;m.textContent='올리는 중…';
  const id=crypto.randomUUID();
  const {error}=await S.sb.from('posts').insert({id,title,body,cat:$('wCat').value,anon:$('wAnon').checked});
  $('wSubmit').disabled=false;
  if(error){m.textContent='올리지 못했어요. 잠시 뒤 다시 시도해 주세요.';console.error(error);return}
  $('wTitle').value='';$('wBody').value='';cnt();lsSet('geullo-draft',null);m.textContent='';
  await loadPosts();location.hash='post-'+id;
});

// comments
$('cmtForm').addEventListener('submit',async e=>{
  e.preventDefault();const m=$('cMsg'),body=$('cBody').value.trim();
  if(!body){m.textContent='내용을 적어 주세요.';return}
  if(!S.me){m.innerHTML=needLogin;return}
  $('cSubmit').disabled=true;m.textContent='';
  const {error}=await S.sb.from('comments').insert({post_id:S.post.id,body});
  $('cSubmit').disabled=false;
  if(error){m.textContent='덧글을 남기지 못했어요. 잠시 뒤 다시 시도해 주세요.';console.error(error);return}
  $('cBody').value='';loadPost(S.post.id);loadPosts();
});
document.addEventListener('click',async e=>{
  const t=e.target;if(!(t instanceof HTMLElement))return;
  const sure=msg=>{if(t.dataset.sure==='1')return true;t.dataset.sure='1';t.textContent=msg;return false};
  if(t.id==='likeBtn'){
    if(!S.me){location.hash='login';return}
    const p=S.post,on=!p.liked;t.disabled=true;
    const {error}=on?await S.sb.from('likes').insert({post_id:p.id}):await S.sb.from('likes').delete().eq('post_id',p.id).eq('user_id',S.me);
    t.disabled=false;
    if(!error){p.liked=on;p.like_count=(p.like_count||0)+(on?1:-1);const q=S.posts.find(x=>x.id===p.id);if(q){q.liked=on;q.like_count=p.like_count}renderPost()}
    return}
  const na=t.closest('[data-nid]');
  if(na){const n=S.notis.find(x=>x.id===na.dataset.nid);if(n&&!n.read){n.read=true;S.sb.from('notifications').update({read:true}).eq('id',n.id).then(()=>{});renderAll()}}
  if(t.id==='readAll'){const ids=S.notis.filter(n=>!n.read).map(n=>n.id);S.notis.forEach(n=>n.read=true);renderAll();if(ids.length)await S.sb.from('notifications').update({read:true}).in('id',ids)}
  if(t.id==='delPost'){if(!sure('정말 지울까요? 한 번 더 누르세요'))return;
    const {error}=await S.sb.from('posts').delete().eq('id',S.post.id);
    if(error)t.textContent='지우지 못했어요';else{await loadPosts();location.hash='board'}}
  if(t.dataset.dc){if(!sure('한 번 더 누르면 지워져요'))return;
    await S.sb.from('comments').delete().eq('id',t.dataset.dc);loadPost(S.post.id);loadPosts()}
  if(t.dataset.ok){const a=S.apps.find(x=>x.user_id===t.dataset.ok);if(!a)return;
    await S.sb.from('experts').insert({user_id:a.user_id,field:a.field,title:a.title});await S.sb.from('applications').delete().eq('user_id',a.user_id);loadExperts();loadApps();loadPosts()}
  if(t.dataset.no){await S.sb.from('applications').delete().eq('user_id',t.dataset.no);loadApps()}
  if(t.dataset.rm){if(!sure('한 번 더 누르면 해제돼요'))return;await S.sb.from('experts').delete().eq('user_id',t.dataset.rm);loadExperts();loadPosts()}
});

// apply
$('applyForm').addEventListener('submit',async e=>{
  e.preventDefault();const m=$('aMsg'),title=$('aTitle').value.trim(),intro=$('aIntro').value.trim();
  if(!title){m.textContent='직함이나 자격을 적어 주세요.';return}
  if(!S.me){m.innerHTML=needLogin;return}
  $('aSubmit').disabled=true;
  const {error}=await S.sb.from('applications').upsert({user_id:S.me,field:$('aField').value,title,intro});
  $('aSubmit').disabled=false;
  if(error){m.textContent='신청하지 못했어요. 잠시 뒤 다시 시도해 주세요.';return}
  loadApps();m.textContent='신청을 받았어요. 운영자 확인을 기다리는 중이에요.';
});

// login
$('tabIn').onclick=()=>{S.signup=false;$('lMsg').textContent='';renderLogin()};
$('tabUp').onclick=()=>{S.signup=true;$('lMsg').textContent='';renderLogin()};
$('loginForm').addEventListener('submit',async e=>{
  e.preventDefault();const m=$('lMsg'),email=$('lEmail').value.trim(),password=$('lPw').value;
  if(!S.sb){m.textContent='아직 사이트 설정이 끝나지 않았어요.';return}
  if(!email||password.length<6){m.textContent='이메일과 6자 이상의 비밀번호를 적어 주세요.';return}
  $('lSubmit').disabled=true;m.textContent='';
  if(S.signup){
    const nickname=$('lNick').value.trim();
    if(!nickname){m.textContent='닉네임을 적어 주세요.';$('lSubmit').disabled=false;return}
    const {data,error}=await S.sb.auth.signUp({email,password,options:{data:{nickname},emailRedirectTo:location.origin+location.pathname}});
    if(error)m.textContent='가입하지 못했어요: '+error.message;
    else if(!data.session)m.textContent='메일함을 확인해 주세요. 인증 링크를 누르면 가입이 끝나요.';
  }else{
    const {error}=await S.sb.auth.signInWithPassword({email,password});
    if(error)m.textContent='이메일이나 비밀번호가 맞지 않아요.';else location.hash='home';
  }
  $('lSubmit').disabled=false;
});
$('logout').onclick=async()=>{await S.sb.auth.signOut();location.hash='home'};
$('saveNick').onclick=async()=>{
  const n=$('lNick2').value.trim();if(!n)return;
  const {error}=await S.sb.from('profiles').update({nickname:n}).eq('id',S.me);
  $('lMsg2').textContent=error?'저장하지 못했어요.':'저장했어요.';if(!error){S.nick=n;loadPosts()}
};

[['mTabP','p'],['mTabC','c'],['mTabL','l']].forEach(([id,k])=>$(id).onclick=()=>{S.mineTab=k;renderMine()});
$('nOn').onchange=()=>{if(!S.me)return;S.nset.enabled=$('nOn').checked;renderAlerts();saveNset()};
$('nEx').onchange=()=>{if(!S.me)return;S.nset.expert_only=$('nEx').checked;saveNset()};
$('nBrowser').onchange=async()=>{
  const want=$('nBrowser').checked;
  if(!want){lsSet('geullo-browser-noti',false);$('nMsg').textContent='브라우저 알림을 껐어요.';return}
  let perm=Notification.permission;
  if(perm==='default')try{perm=await Notification.requestPermission()}catch(e){}
  if(perm==='granted'){lsSet('geullo-browser-noti',true);$('nMsg').textContent='브라우저 알림을 켰어요.'}
  else{$('nBrowser').checked=false;$('nMsg').textContent='브라우저에서 알림이 차단되어 있어요. 주소창 왼쪽 자물쇠 아이콘에서 알림을 허용해 주세요.'}
};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.me)loadNotis()});
$('q').addEventListener('input',renderBoard);$('status').addEventListener('change',renderBoard);

// boot
const cfg=window.GEULLO_CONFIG||{};
if(!window.supabase||!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY){
  S.failed=window.supabase?'아직 사이트 설정이 끝나지 않았어요. config.js에 Supabase 정보를 넣어 주세요.':'글을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
  route();
}else{
  S.sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
  route();
  let first=true;
  S.sb.auth.onAuthStateChange((ev,session)=>{
    if(ev==='TOKEN_REFRESHED')return;
    if(first||ev==='SIGNED_IN'||ev==='SIGNED_OUT'||ev==='USER_UPDATED'){first=false;setTimeout(()=>onSession(session),0)}
  });
}
}
