package main

// rootHTML — API Explorer с интерактивным тестированием запросов
const rootHTML = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>RentFolio API Explorer</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0d1117;color:#e6edf3;height:100vh;display:flex;flex-direction:column;overflow:hidden}
.topbar{display:flex;align-items:center;justify-content:space-between;padding:0 20px;height:48px;border-bottom:1px solid #21262d;background:#161b22;flex-shrink:0}
.brand{font-weight:700;font-size:.95rem;letter-spacing:-.01em}.brand span{color:#58a6ff}
.topbar-right{display:flex;align-items:center;gap:16px;font-size:.82rem}
.topbar-right a{color:#58a6ff;text-decoration:none}.topbar-right a:hover{text-decoration:underline}
.badge{background:#1a3c1a;color:#3fb950;padding:3px 8px;border-radius:12px;border:1px solid #2a5a2a;font-size:.72rem;display:flex;align-items:center;gap:5px}
.dot{width:5px;height:5px;border-radius:50%;background:#3fb950;animation:pulse 2s infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
.layout{display:flex;flex:1;overflow:hidden}
.sidebar{width:272px;flex-shrink:0;border-right:1px solid #21262d;display:flex;flex-direction:column;overflow:hidden;background:#161b22}
.token-box{padding:12px;border-bottom:1px solid #21262d;flex-shrink:0}
.token-box label{font-size:.68rem;text-transform:uppercase;letter-spacing:.06em;color:#7d8590;display:block;margin-bottom:5px}
.token-row{display:flex;gap:5px}
.ti{flex:1;background:#0d1117;border:1px solid #30363d;border-radius:6px;color:#e6edf3;padding:5px 8px;font-size:.75rem;font-family:monospace;min-width:0}
.ti:focus{outline:none;border-color:#58a6ff}
.tc{background:#21262d;border:1px solid #30363d;border-radius:6px;color:#7d8590;cursor:pointer;padding:5px 8px;font-size:.75rem}
.tc:hover{color:#f85149}
.ep-list{overflow-y:auto;flex:1}
.ep-group-title{padding:9px 12px 5px;font-size:.67rem;text-transform:uppercase;letter-spacing:.08em;color:#7d8590;font-weight:600;border-bottom:1px solid #21262d;background:#0d111722}
.ep-item{display:flex;align-items:center;gap:7px;padding:7px 12px;cursor:pointer;border-bottom:1px solid #21262d22;transition:background .1s}
.ep-item:hover{background:#21262d}.ep-item.active{background:#1c2c3c;border-left:2px solid #58a6ff}
.mb{font-size:10px;font-weight:700;padding:2px 5px;border-radius:3px;min-width:36px;text-align:center;font-family:monospace;flex-shrink:0}
.m-get{background:#1f6feb22;color:#58a6ff;border:1px solid #1f6feb44}
.m-post{background:#23863622;color:#3fb950;border:1px solid #23863644}
.m-patch{background:#e3b34122;color:#e3b341;border:1px solid #e3b34144}
.m-delete{background:#da363322;color:#f85149;border:1px solid #da363344}
.ep-desc{font-size:.75rem;color:#cdd9e5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.main{flex:1;display:flex;flex-direction:column;overflow:hidden}
.req-section{flex-shrink:0;border-bottom:1px solid #21262d}
.url-bar{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid #21262d}
select#method{background:#21262d;border:1px solid #30363d;border-radius:6px;color:#e6edf3;padding:6px 8px;font-size:.8rem;cursor:pointer;font-family:monospace;font-weight:600;width:80px}
.url-input{flex:1;background:#0d1117;border:1px solid #30363d;border-radius:6px;color:#e6edf3;padding:6px 10px;font-size:.8rem;font-family:monospace}
.url-input:focus{outline:none;border-color:#58a6ff}
.send-btn{background:#238636;border:1px solid #2ea043;border-radius:6px;color:#fff;padding:6px 18px;font-size:.82rem;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .15s}
.send-btn:hover{background:#2ea043}.send-btn:active{transform:translateY(1px)}
.tabs{display:flex;padding:0 14px;border-bottom:1px solid #21262d}
.tab{background:none;border:none;border-bottom:2px solid transparent;color:#7d8590;padding:7px 10px;font-size:.78rem;cursor:pointer;margin-bottom:-1px;transition:color .15s}
.tab.active{color:#e6edf3;border-bottom-color:#58a6ff}
.tab-panel{display:none;padding:10px 14px}
.tab-panel.active{display:block}
.body-area{width:100%;background:#0d1117;border:1px solid #30363d;border-radius:6px;color:#e6edf3;padding:8px;font-family:'SFMono-Regular',monospace;font-size:.77rem;resize:vertical;min-height:90px;max-height:180px;line-height:1.5}
.body-area:focus{outline:none;border-color:#58a6ff}
.params-grid{display:grid;gap:6px}
.param-label{font-size:.72rem;color:#7d8590;margin-bottom:3px}
.param-input{background:#0d1117;border:1px solid #30363d;border-radius:4px;color:#e6edf3;padding:5px 8px;font-size:.78rem;width:100%;font-family:monospace}
.param-input:focus{outline:none;border-color:#58a6ff}
.resp-section{flex:1;display:flex;flex-direction:column;overflow:hidden}
.resp-meta{display:flex;align-items:center;gap:10px;padding:8px 14px;border-bottom:1px solid #21262d;font-size:.78rem;flex-shrink:0}
.sc{font-weight:700;font-family:monospace;padding:2px 7px;border-radius:4px}
.s2{background:#23863622;color:#3fb950;border:1px solid #23863644}
.s4{background:#e3b34122;color:#e3b341;border:1px solid #e3b34144}
.s5{background:#da363322;color:#f85149;border:1px solid #da363344}
.resp-time{color:#7d8590}
.resp-url{color:#7d8590;margin-left:auto;font-size:.72rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:300px}
.resp-body{flex:1;overflow-y:auto;padding:12px 14px;font-family:'SFMono-Regular',monospace;font-size:.77rem;line-height:1.6;white-space:pre-wrap;word-break:break-all}
.resp-ph{color:#7d8590;font-family:sans-serif;font-size:.875rem;padding:40px 16px;text-align:center}
.resp-ph kbd{background:#21262d;border:1px solid #30363d;border-radius:4px;padding:2px 6px;font-family:monospace;font-size:.8rem;color:#e6edf3}
.jk{color:#79c0ff}.js{color:#a5d6ff}.jn{color:#f2cc60}.jb{color:#ff7b72}.jl{color:#ff7b72}
.spin{display:inline-block;animation:sp 1s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}
.hint{font-size:.72rem;color:#7d8590;margin-top:6px}
</style>
</head>
<body>
<div class="topbar">
  <div class="brand">Rent<span>Folio</span> API</div>
  <div class="topbar-right">
    <a href="/docs">Документация</a>
    <a href="/api/health">Health</a>
    <span class="badge"><span class="dot"></span>running</span>
  </div>
</div>
<div class="layout">
  <aside class="sidebar">
    <div class="token-box">
      <label>Bearer Token</label>
      <div class="token-row">
        <input class="ti" id="tokenInput" type="text" placeholder="eyJ... (автосохранение при логине)">
        <button class="tc" onclick="clearToken()" title="Очистить">✕</button>
      </div>
      <div class="hint">Ctrl+Enter — отправить запрос</div>
    </div>
    <div class="ep-list" id="epList"></div>
  </aside>
  <div class="main">
    <div class="req-section">
      <div class="url-bar">
        <select id="method"><option>GET</option><option>POST</option><option>PATCH</option><option>DELETE</option></select>
        <input class="url-input" id="urlInput" type="text" value="/api/health">
        <button class="send-btn" id="sendBtn" onclick="sendRequest()">Отправить</button>
      </div>
      <div class="tabs">
        <button class="tab active" onclick="showTab(this,'body')">Body</button>
        <button class="tab" onclick="showTab(this,'params')">Path Params</button>
      </div>
      <div id="tab-body" class="tab-panel active">
        <textarea class="body-area" id="bodyInput" placeholder="JSON тело запроса..."></textarea>
      </div>
      <div id="tab-params" class="tab-panel">
        <div class="params-grid" id="paramsGrid"><div style="color:#7d8590;font-size:.8rem">Нет параметров пути</div></div>
      </div>
    </div>
    <div class="resp-section">
      <div class="resp-meta" id="respMeta" style="display:none"></div>
      <div class="resp-body" id="respBody">
        <div class="resp-ph">Выберите эндпоинт и нажмите <kbd>Ctrl+Enter</kbd> или кнопку Отправить</div>
      </div>
    </div>
  </div>
</div>
<script>
var EP=[
  {g:"Auth",items:[
    {m:"POST",p:"/api/auth/login",d:"Войти",body:'{"email":"ivan@demo.rentfolio","password":"password123"}'},
    {m:"POST",p:"/api/auth/register",d:"Регистрация",body:'{"email":"","password":"","name":"","role":"guest"}'},
    {m:"POST",p:"/api/auth/logout",d:"Выйти",auth:true},
    {m:"POST",p:"/api/auth/forgot-password",d:"Сброс пароля",body:'{"email":""}'},
    {m:"POST",p:"/api/auth/refresh",d:"Обновить токен"}
  ]},
  {g:"Me",items:[
    {m:"GET",p:"/api/me",d:"Мой профиль",auth:true},
    {m:"PATCH",p:"/api/me",d:"Обновить профиль",body:'{"name":""}',auth:true},
    {m:"GET",p:"/api/me/settings",d:"Настройки",auth:true},
    {m:"GET",p:"/api/me/bookings?view=guest&limit=10",d:"Мои бронирования",auth:true}
  ]},
  {g:"Properties",items:[
    {m:"GET",p:"/api/properties?limit=10",d:"Каталог"},
    {m:"GET",p:"/api/properties/:slug",d:"Объект по slug"},
    {m:"POST",p:"/api/properties",d:"Создать объект",auth:true,body:'{"title":"","description":"","type":"apartment","city":"","address":"","lat":0,"lng":0,"price_per_night":100,"max_guests":2,"instant_book":true}'},
    {m:"PATCH",p:"/api/properties/:id",d:"Обновить объект",auth:true,body:'{"title":""}'},
    {m:"DELETE",p:"/api/properties/:id",d:"Удалить объект",auth:true},
    {m:"GET",p:"/api/properties/:id/availability",d:"Доступность дат"},
    {m:"GET",p:"/api/properties/:id/calendar.ics",d:"iCal экспорт"}
  ]},
  {g:"Bookings",items:[
    {m:"POST",p:"/api/bookings",d:"Создать бронь",auth:true,body:'{"property_id":"","check_in":"2026-06-01","check_out":"2026-06-05","guests":2}'},
    {m:"GET",p:"/api/bookings/:id",d:"Получить бронь",auth:true},
    {m:"PATCH",p:"/api/bookings/:id/status",d:"Изменить статус",auth:true,body:'{"action":"confirm"}'},
    {m:"POST",p:"/api/promo/validate",d:"Проверить промокод",auth:true,body:'{"code":"WELCOME10","property_id":"","nights":3}'}
  ]},
  {g:"Chat",items:[
    {m:"GET",p:"/api/conversations",d:"Список чатов",auth:true},
    {m:"POST",p:"/api/conversations",d:"Создать / найти чат",auth:true,body:'{"property_id":""}'},
    {m:"GET",p:"/api/conversations/:id/messages?limit=20",d:"Сообщения",auth:true}
  ]},
  {g:"Reviews & Wishlist",items:[
    {m:"GET",p:"/api/properties/:id/reviews",d:"Отзывы объекта"},
    {m:"POST",p:"/api/reviews",d:"Оставить отзыв",auth:true,body:'{"booking_id":"","rating":5,"accuracy":5,"cleanliness":5,"communication":5,"location":5,"comment":""}'},
    {m:"GET",p:"/api/collections",d:"Мои коллекции",auth:true},
    {m:"POST",p:"/api/collections",d:"Создать коллекцию",auth:true,body:'{"name":"Избранное","is_public":false}'}
  ]},
  {g:"Search & Currency",items:[
    {m:"GET",p:"/api/search?q=квартира&limit=10",d:"Поиск"},
    {m:"GET",p:"/api/currencies",d:"Курсы валют"},
    {m:"GET",p:"/api/health",d:"Health check"},
    {m:"GET",p:"/sitemap.xml",d:"Sitemap XML"}
  ]},
  {g:"Analytics & Admin",items:[
    {m:"GET",p:"/api/analytics/host",d:"Аналитика хоста",auth:true},
    {m:"GET",p:"/api/admin/users",d:"Пользователи (admin)",auth:true},
    {m:"GET",p:"/api/admin/properties",d:"Объекты (admin)",auth:true},
    {m:"GET",p:"/api/admin/verifications",d:"Верификации (admin)",auth:true}
  ]}
];

var currentItem=null;

function mClass(m){return "m-"+m.toLowerCase();}

function buildList(){
  var html="";
  EP.forEach(function(group,gi){
    html+='<div class="ep-group-title">'+group.g+'</div>';
    group.items.forEach(function(item,ii){
      var id=gi+"-"+ii;
      html+='<div class="ep-item" onclick="selectEp(this,\''+id+'\')">';
      html+='<span class="mb '+mClass(item.m)+'">'+item.m+'</span>';
      html+='<span class="ep-desc" title="'+item.p+'">'+item.d+'</span>';
      html+='</div>';
    });
  });
  document.getElementById("epList").innerHTML=html;
}

function getItem(id){
  var p=id.split("-");
  return EP[parseInt(p[0])].items[parseInt(p[1])];
}

function selectEp(el,id){
  document.querySelectorAll(".ep-item").forEach(function(e){e.classList.remove("active");});
  el.classList.add("active");
  currentItem=getItem(id);
  document.getElementById("method").value=currentItem.m;
  document.getElementById("urlInput").value=currentItem.p;
  var b=currentItem.body||"";
  if(b){try{b=JSON.stringify(JSON.parse(b),null,2);}catch(e){}}
  document.getElementById("bodyInput").value=b;
  buildPathParams(currentItem.p);
  document.getElementById("respBody").innerHTML='<div class="resp-ph">Нажмите Отправить или <kbd>Ctrl+Enter</kbd></div>';
  document.getElementById("respMeta").style.display="none";
}

function buildPathParams(path){
  var keys=[];
  path.split("/").forEach(function(p){if(p.startsWith(":")){keys.push(p.substring(1).split("?")[0]);}});
  var grid=document.getElementById("paramsGrid");
  if(!keys.length){grid.innerHTML='<div style="color:#7d8590;font-size:.8rem">Нет параметров пути</div>';return;}
  var html="";
  keys.forEach(function(k){
    html+='<div><div class="param-label">:'+k+'</div><input class="param-input" id="pp-'+k+'" type="text" placeholder="значение..." oninput="updateUrl()"></div>';
  });
  grid.innerHTML=html;
}

function updateUrl(){
  if(!currentItem)return;
  var url=currentItem.p;
  url.split("/").forEach(function(p){
    if(p.startsWith(":")){
      var k=p.substring(1).split("?")[0];
      var el=document.getElementById("pp-"+k);
      if(el&&el.value) url=url.replace(p,el.value);
    }
  });
  document.getElementById("urlInput").value=url;
}

function showTab(btn,name){
  document.querySelectorAll(".tab").forEach(function(t){t.classList.remove("active");});
  document.querySelectorAll(".tab-panel").forEach(function(p){p.classList.remove("active");});
  btn.classList.add("active");
  document.getElementById("tab-"+name).classList.add("active");
}

function clearToken(){
  document.getElementById("tokenInput").value="";
  localStorage.removeItem("rf_token");
}

function getToken(){
  var v=document.getElementById("tokenInput").value.trim();
  if(v)return v;
  return localStorage.getItem("rf_token")||"";
}

function colorize(obj){
  var json=JSON.stringify(obj,null,2);
  return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,function(match){
    var cls="jn";
    if(/^"/.test(match)){cls=/:$/.test(match)?"jk":"js";}
    else if(/true|false/.test(match))cls="jb";
    else if(/null/.test(match))cls="jl";
    return'<span class="'+cls+'">'+match+'</span>';
  });
}

async function sendRequest(){
  var method=document.getElementById("method").value;
  var url=document.getElementById("urlInput").value.trim();
  var bodyText=document.getElementById("bodyInput").value.trim();
  var token=getToken();

  if(!url.startsWith("http"))url="http://localhost:8080"+url;

  var headers={"Content-Type":"application/json"};
  if(token)headers["Authorization"]="Bearer "+token;

  var opts={method:method,headers:headers};
  if(bodyText&&method!=="GET"&&method!=="DELETE"){
    try{JSON.parse(bodyText);opts.body=bodyText;}
    catch(e){alert("Невалидный JSON: "+e.message);return;}
  }

  var btn=document.getElementById("sendBtn");
  btn.textContent="Отправка...";btn.disabled=true;
  document.getElementById("respMeta").style.display="none";
  document.getElementById("respBody").innerHTML='<div class="resp-ph"><span class="spin">&#8635;</span> Выполняется запрос...</div>';

  var t0=Date.now();
  try{
    var resp=await fetch(url,opts);
    var ms=Date.now()-t0;
    var text=await resp.text();
    var sc=resp.status;
    var cls=sc<300?"s2":sc<500?"s4":"s5";

    var meta=document.getElementById("respMeta");
    meta.style.display="flex";
    meta.innerHTML='<span class="sc '+cls+'">'+sc+' '+resp.statusText+'</span><span class="resp-time">'+ms+'ms</span><span class="resp-url">'+url+'</span>';

    var body=document.getElementById("respBody");
    var isJSON=false;
    try{
      var json=JSON.parse(text);
      body.innerHTML=colorize(json);
      isJSON=true;
      if(resp.ok&&json.access_token){
        var tok=json.access_token;
        document.getElementById("tokenInput").value=tok;
        localStorage.setItem("rf_token",tok);
        meta.innerHTML+='<span style="color:#3fb950;font-size:.72rem;margin-left:8px">Token saved</span>';
      }
    }catch(e){
      body.textContent=text;
    }
  }catch(e){
    document.getElementById("respBody").innerHTML='<div style="color:#f85149;padding:20px">Ошибка подключения: '+e.message+'</div>';
    document.getElementById("respMeta").style.display="none";
  }
  btn.textContent="Отправить";btn.disabled=false;
}

document.addEventListener("keydown",function(e){
  if((e.ctrlKey||e.metaKey)&&e.key==="Enter")sendRequest();
});

var saved=localStorage.getItem("rf_token");
if(saved)document.getElementById("tokenInput").value=saved;

buildList();
</script>
</body>
</html>`

// docsIndexHTML — страница со списком доков. {{ITEMS}} = список <li> элементов
const docsIndexHTML = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>RentFolio — Документация</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0d1117;color:#e6edf3;min-height:100vh;padding:48px 24px}
.wrap{max-width:760px;margin:0 auto}
nav{margin-bottom:36px;font-size:.875rem;display:flex;gap:20px}
nav a{color:#58a6ff;text-decoration:none;display:flex;align-items:center;gap:6px}
nav a:hover{text-decoration:underline}
h1{font-size:2rem;font-weight:700;letter-spacing:-.02em;margin-bottom:8px}
.sub{color:#7d8590;margin-bottom:36px;font-size:.95rem}
ul{list-style:none;display:grid;gap:8px}
li a{display:flex;align-items:center;gap:12px;background:#161b22;border:1px solid #30363d;border-radius:8px;padding:16px 20px;text-decoration:none;color:#e6edf3;font-size:.875rem;font-weight:500;transition:border-color .15s,transform .15s}
li a:hover{border-color:#58a6ff;transform:translateX(3px)}
li a .dot{width:6px;height:6px;border-radius:50%;background:#58a6ff;flex-shrink:0}
li a .name{flex:1}
li a .arrow{color:#30363d;font-size:1.1rem}
li a:hover .arrow{color:#58a6ff}
</style>
</head>
<body>
<div class="wrap">
  <nav>
    <a href="/">&#8592; API Explorer</a>
  </nav>
  <h1>Документация</h1>
  <p class="sub">Архитектура и принципы работы каждой фазы RentFolio</p>
  <ul>{{ITEMS}}</ul>
</div>
</body>
</html>`

// docsPageHTML — страница с отрендеренным markdown. {{CONTENT}} = JSON-encoded markdown content
const docsPageHTML = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>RentFolio Docs</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0d1117;color:#e6edf3;padding:40px 24px;line-height:1.7}
.wrap{max-width:840px;margin:0 auto}
nav{margin-bottom:32px;font-size:.875rem;display:flex;gap:20px}
nav a{color:#58a6ff;text-decoration:none}
nav a:hover{text-decoration:underline}
#content h1{font-size:2rem;font-weight:700;letter-spacing:-.02em;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #21262d}
#content h2{font-size:1.35rem;font-weight:600;margin:36px 0 12px;padding-bottom:8px;border-bottom:1px solid #21262d;color:#e6edf3}
#content h3{font-size:1.05rem;font-weight:600;margin:24px 0 8px;color:#cdd9e5}
#content p{margin:10px 0;color:#cdd9e5}
#content a{color:#58a6ff;text-decoration:none}
#content a:hover{text-decoration:underline}
#content code{background:#161b22;border:1px solid #30363d;border-radius:4px;padding:1px 6px;font-family:'SFMono-Regular',Consolas,monospace;font-size:.85em;color:#e6edf3}
#content pre{background:#161b22;border:1px solid #21262d;border-radius:8px;padding:16px;overflow-x:auto;margin:14px 0}
#content pre code{background:none;border:none;padding:0;font-size:.8rem}
#content table{border-collapse:collapse;width:100%;margin:14px 0;font-size:.875rem}
#content th,#content td{border:1px solid #30363d;padding:8px 12px;text-align:left}
#content th{background:#161b22;font-weight:600;color:#cdd9e5}
#content td{color:#cdd9e5}
#content ul,#content ol{padding-left:22px;margin:8px 0}
#content li{margin:3px 0;color:#cdd9e5}
#content blockquote{border-left:3px solid #30363d;padding-left:14px;margin:14px 0;color:#7d8590}
#content hr{border:none;border-top:1px solid #21262d;margin:28px 0}
#content strong{color:#e6edf3;font-weight:600}
</style>
</head>
<body>
<div class="wrap">
  <nav>
    <a href="/">&#8592; API Explorer</a>
    <a href="/docs">&#8592; Документация</a>
  </nav>
  <div id="content"></div>
</div>
<script type="application/json" id="mddata">{{CONTENT}}</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/marked/9.1.6/marked.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>
<script>
var md=JSON.parse(document.getElementById("mddata").textContent);
marked.setOptions({
  highlight:function(code,lang){
    return lang&&hljs.getLanguage(lang)?hljs.highlight(code,{language:lang}).value:hljs.highlightAuto(code).value;
  }
});
document.getElementById("content").innerHTML=marked.parse(md);
var h1=document.querySelector("h1");
if(h1)document.title=h1.textContent+" — RentFolio Docs";
</script>
</body>
</html>`
