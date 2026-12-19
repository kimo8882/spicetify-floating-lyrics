// Floating Lyrics • Spicetify • no service, network listener, or extra application.
// Alt+Shift+L in Spotify, the player-bar open-window icon, or the profile menu.
(() => {
  "use strict";
  const key = 'floating-lyrics-lite.v1';
  const labels = 'Floating lyrics';
  const svg = (path, size=18) => '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const icon = svg('<path d="M13 4H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M15 2h7v7m0-7-9 9M6 12h3m-3 4h10"/>');
  const icons = {
    prev:svg('<path d="M5 5v14M19 5 8 12l11 7z" fill="currentColor"/>'),
    next:svg('<path d="M19 5v14M5 5l11 7-11 7z" fill="currentColor"/>'),
    play:svg('<path d="m7 4 12 8-12 8z" fill="currentColor"/>',17),
    pause:svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>',17),
    list:svg('<path d="M4 6h16M4 12h12M4 18h16"/>'),
    focus:svg('<path d="M3 12h18M9 3l3 3 3-3M9 21l3-3 3 3"/>')
  };
  function read(k,def=''){try{return localStorage.getItem(key+k)??def}catch{return def}}
  function save(k,v){try{localStorage.setItem(key+k,String(v))}catch{}}
  const prefs = {font:Math.max(16, Math.min(40, Number(read('.font')) || 24)),focus:read('.focus')==='1',external:read('.lrclib')==='1'};
  const cache = new Map();
  function pack(rows,source){
    const out=[];
    for(const r of rows.filter(r=>Number.isFinite(r.at)&&r.at>=0).sort((a,b)=>a.at-b.at)){
      let prev=out[out.length-1];
      if(prev?.at===r.at) {if(r.text && prev.text!==r.text)prev.text=[prev.text,r.text].filter(Boolean).join('   /   ')}
      else out.push(r);
    }
    return out.some(r=>r.text && r.text!=='♪') ? {rows:out,source} : null;
  }
  function parseLRC(s){
    const lines=String(s||'').split(/\r?\n/), rows=[];
    const offset=Number(/\[offset:\s*([+-]?\d+)\]/i.exec(s)?.[1]||0);
    for(const line of lines){
      const stamp=/\[(\d+):(\d{1,2})(?:[.:](\d+))?\]/g;
      const text=line.replace(stamp,'').replace(/<\d+:\d{2}(?:\.\d+)?>/g,'').trim();
      for(const m of line.matchAll(stamp)){
        rows.push({at:Math.max(0,(+m[1]*60 + +m[2])*1000 + Number((m[3]||'').padEnd(3,'0').slice(0,3))-offset),text});
      }
    }
    return pack(rows,'LRCLIB');
  }
  function getIndex(rows,ms){
    let a=0,b=rows.length;
    while(a<b){const m=(a+b)>>>1;if(rows[m].at<=ms)a=m+1;else b=m}
    return a-1;
  }
  function getTrack(P){
    const it=P.data?.item;
    if(!it?.uri)return null;
    const md=it.metadata||{};
    return {uri:it.uri,title:it.name||md.title||'',artist:it.artists?.[0]?.name||md.artist_name||'',
      album:it.album?.name||md.album_title||'',ms:Number(it.duration?.milliseconds||md.duration||P.getDuration())||0};
  }
  async function spotify(S,t,signal){
    const m=/^spotify:track:([A-Za-z0-9]+)$/.exec(t.uri);
    if(!m)return null;
    const url='https://spclient.wg.spotify.com/color-lyrics/v2/track/'+m[1]+'?format=json&vocalRemoval=false&market=from_token';
    let timer,onAbort;
    const timeout=new Promise((_,reject)=>{
      onAbort=()=>reject(new Error('cancelled'));
      timer=setTimeout(onAbort,6500);
      signal.addEventListener('abort',onAbort,{once:true});
    });
    try{
      let body=await Promise.race([S.CosmosAsync.get(url),timeout]);
      if(typeof body==='string')body=JSON.parse(body);
      const ly=body?.lyrics;if(!ly?.lines?.length)return null;
      const rows=ly.lines.map(l=>({at:Number(l.startTimeMs),text:String(l.words||'').trim()}));
      if(ly.syncType!=='UNSYNCED' && rows.some(r=>r.at>0))return pack(rows,'Spotify');
      return {plain:rows.map(r=>r.text).join('\n').trim(),source:'Spotify'};
    } finally {clearTimeout(timer);signal.removeEventListener('abort',onAbort)}
  }
  async function lrclib(t,signal){
    if(!/^spotify:track:/.test(t.uri)||!t.title||!t.artist||signal.aborted)return null;
    const params=new URLSearchParams({track_name:t.title,artist_name:t.artist});
    if(t.album)params.set('album_name',t.album);
    if(t.ms)params.set('duration',Math.round(t.ms/1000));
    const res=await fetch('https://lrclib.net/api/get?'+params,{credentials:'omit',referrerPolicy:'no-referrer',signal});
    if(!res.ok)return null;
    const data=await res.json();
    return parseLRC(data.syncedLyrics)||(data.instrumental?{message:'Instrumental',source:'LRCLIB'}:data.plainLyrics?{plain:data.plainLyrics,source:'LRCLIB'}:null);
  }
  const css = `
  *{box-sizing:border-box}
  :root{color-scheme:dark;--green:#85efbb;--fs:24px}
  body{margin:0;overflow:hidden;background:#101516;color:#f3f7f6;font:13px 'Segoe UI',system-ui,sans-serif}
  main{height:100vh;padding:12px 18px 10px;display:flex;flex-direction:column;gap:5px;background:linear-gradient(125deg,#162724 0%,#111919 41%,#111416 100%)}
  header,footer,.buttons,.track{display:flex;align-items:center;gap:6px}
  .track{flex:1;min-width:0;gap:9px}
  #tag{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;color:#aebfba}
  #title{color:#edf6f3;font-weight:650}
  .wave{color:var(--green);flex:none;display:flex;align-items:center;gap:2px}
  .wave i{display:block;width:3px;height:8px;border-radius:4px;background:currentColor}
  .wave i:nth-child(2){height:17px}.wave i:nth-child(3){height:12px}.wave i:nth-child(4){height:6px}
  button{border:0;outline-offset:1px;border-radius:8px;font:600 13px 'Segoe UI',sans-serif;background:transparent;color:#bfceca;min-width:26px;height:27px;display:inline-grid;place-items:center;cursor:pointer;padding:0 4px;flex:none}
  button:hover,button:focus-visible{background:#ffffff1a;color:white}
  button:disabled{opacity:.35;cursor:default}
  button:active{background:#ffffff29}
  #toggle{border-radius:50%;background:#c6f9db;color:#0f251c;width:30px;height:30px}
  #toggle:hover{background:#f3fffa}
  #tiny{font-size:11px}#big{font-size:15px}
  #read{display:flex;flex-direction:column;justify-content:center;flex:1;min-height:0;gap:6px;overflow:hidden;line-height:1.2}
  .line{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;flex-shrink:1;font-size:clamp(13px,calc(var(--fs)*.69),21px);color:#a5b7b1;overflow-wrap:anywhere;font-weight:500}
  #past{color:#81958e}#now{font-size:var(--fs);font-weight:725;line-height:1.18;color:var(--green);flex-shrink:0;letter-spacing:-.02em;-webkit-line-clamp:3;max-height:100%}
  .compact #now{color:#edfff4}.compact #past,.compact #future,.compact footer{display:none}
  #plain{overflow:auto;scrollbar-width:thin;white-space:pre-wrap;font-size:calc(var(--fs)*.83);font-weight:550;line-height:1.48;padding:6px 0}
  footer{justify-content:space-between}
  #source{color:#a0b0ac;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #provider{font-size:11px;white-space:nowrap;color:var(--green);padding:0 7px;border:1px solid #76dbab50}
  #provider[aria-pressed=true]{color:#9faeaa;border-color:transparent}
  [hidden]{display:none!important}
  @media(max-height:195px){#past{display:none}main{padding:7px 14px;gap:2px}}
  @media(max-height:154px){#future{display:none}footer{display:none}#now{font-size:min(var(--fs),23px)}}
  @media(max-width:325px){#source{display:none}main{padding-inline:10px}header,.buttons{gap:2px}}
  @media(max-height:95px){header{display:none}#now{-webkit-line-clamp:2}}

  main{position:relative;cursor:grab;user-select:none;-webkit-app-region:no-drag;touch-action:none}
  .track,#read:has(#plain[hidden]){-webkit-app-region:drag}
  main:has(#positions:not([hidden])) *{-webkit-app-region:no-drag!important}
  .buttons,button,input,.volume,#positions{app-region:no-drag}
  button svg{pointer-events:none}
  main.moving{cursor:grabbing}
  button,input,#plain,.buttons,.volume,#provider,.handleTip{ -webkit-app-region:no-drag;touch-action:auto }
  #plain{cursor:text;user-select:text}
  .track{gap:7px;align-self:stretch}
  .wave{width:12px;height:18px;display:grid;grid-template-columns:repeat(2,3px);grid-template-rows:repeat(3,3px);gap:3px;align-content:center;justify-content:center}
  .wave i:nth-child(n){width:3px;height:3px;opacity:.9}
  #quit{font-size:20px;font-weight:400;color:#a2b6b2;line-height:1}
  footer{gap:8px;height:32px;flex:none;display:flex}
  .buttons{flex-shrink:0}
  .volume{display:flex;align-items:center;gap:5px;cursor:default;max-width:154px;flex:1;min-width:78px}
  #volume{width:100%;min-width:34px;appearance:none;-webkit-appearance:none;cursor:pointer;flex:1;height:26px;padding:0;margin:0;background:transparent;outline-offset:0}
  #volume::-webkit-slider-runnable-track{height:4px;background:linear-gradient(to right,var(--green) var(--pct),#ffffff30 var(--pct));border-radius:10px}
  #volume::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;background:#e0fff1;width:11px;height:11px;border-radius:50%;margin-top:-3.5px}
  #volume:hover::-webkit-slider-thumb{background:white;box-shadow:0 0 0 4px #85efbb30}
  #percent{font-size:11px;font-variant-numeric:tabular-nums;min-width:30px;text-align:right;color:#bbcec6}
  #provider{min-width:0;flex-shrink:1;text-overflow:ellipsis;white-space:nowrap;overflow:hidden;padding:0 6px}
  #source{display:block;min-width:0}
  #mute{min-width:24px;padding:0}
  .compact footer{display:flex}
  .compact #read{padding-block:0}
  @media(max-width:370px){#source,#percent{display:none}main{padding-inline:12px}header,.buttons{gap:2px}footer{gap:5px}}
  @media(max-width:297px){footer:has(#provider:not([hidden])) #prev,footer:has(#provider:not([hidden])) #next{display:none}.volume{gap:2px;min-width:66px}#provider{font-size:10px}main{padding-inline:10px}}
  @media(max-width:226px){#tiny,#big,#prev,#next{display:none}}
  @media(max-height:175px){#future{display:none}}
  @media(max-height:126px){header{display:none}main{padding:5px 11px}#now{font-size:min(var(--fs),21px);-webkit-line-clamp:2}}
  @media(max-height:86px){footer,.compact footer{display:none}}
  @media(min-height:176px) and (max-height:228px){#now{-webkit-line-clamp:3}}
  #place{color:var(--green)}
  #place[aria-expanded="true"]{background:#85efbb22}
  #controls:has(#positions:not([hidden])) :is(#quit,#mode){display:none}
  #positions{display:flex;gap:4px;align-items:center;cursor:default}
  #positions button{width:33px;height:29px;background:#85efbb12;color:#bdf7d8}
  #positions button:hover,#positions button:focus-visible{background:#85efbb38;color:white}
  #status{position:absolute;top:8px;left:12px;background:#1a3b30;color:#aaffcf;border-radius:7px;padding:6px 10px;font-weight:600;max-width:calc(100% - 24px);pointer-events:none}
  #status[data-error="true"]{background:#472c1b;color:#ffddae}
  @media(max-width:300px){header:has(#positions:not([hidden])) .track{display:none}#positions{flex:1;justify-content:space-between}#positions button{min-width:21px;width:auto;flex:1}}
  @media(max-width:297px){header .buttons{gap:1px}header button{min-width:23px;padding:0 2px}}
  #timeline{display:flex;align-items:center;flex:none;gap:10px;height:22px;color:#b7c8c3;cursor:default;font-size:11px;font-variant-numeric:tabular-nums;-webkit-app-region:no-drag;touch-action:none}
  #timeline span{min-width:28px;white-space:nowrap}
  #total{text-align:right}
  #seek{flex:1;min-width:28px;height:22px;cursor:pointer;margin:0;padding:0;appearance:none;background:transparent;touch-action:none;--pct:0%;outline-offset:1px;border-radius:5px}
  #seek::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(90deg,var(--green) var(--pct),#ffffff30 var(--pct))}
  #seek::-webkit-slider-thumb{appearance:none;width:10px;height:10px;margin-top:-3px;border-radius:50%;background:#dfffee}
  #seek:is(:hover,:focus-visible,:active)::-webkit-slider-thumb{background:white;box-shadow:0 0 0 4px #85efbb36}
  #seek:disabled{cursor:default;opacity:.55}
  #seek:disabled::-webkit-slider-thumb{visibility:hidden}
  #timeline:has(#seek:active) #elapsed{color:var(--green)}
  main{gap:4px}
  @media(max-height:226px),(max-width:325px) and (max-height:249px){#past{display:none}}
  @media(max-height:195px){#future{display:none}main{gap:2px}}
  @media(max-height:161px){header{display:none}main{padding-block:5px}#read{gap:0}}
  @media(max-height:115px){footer,.compact footer{display:none}#now{-webkit-line-clamp:2}}
  @media(max-height:68px){#now{-webkit-line-clamp:1}}
  @media(max-width:300px){#timeline{gap:6px}}
  .compact:not(:hover):not(:focus-within) #timeline{visibility:hidden}
  .compact:not(:hover):not(:focus-within) footer{visibility:hidden}
  `;
  function attach(S,win,closed){
    const P=S.Player, d=win.document;
    d.title=labels;
    const style=d.createElement('style');style.textContent=css;d.head.append(style);
    d.body.innerHTML='<main><header><div class="track"><span class="wave" title="Drag to move"><i></i><i></i><i></i><i></i><i></i><i></i></span><div id="tag"><span id="title"></span><span id="artist"></span></div></div>'+
      '<div class="buttons" id="controls"><div class="buttons" id="tools"><button id="tiny" title="Smaller text">A−</button><button id="big" title="Larger text">A+</button></div><div id="positions" hidden role="group" aria-label="Choose a corner"><button id="tl" title="Top left"></button><button id="tr" title="Top right"></button><button id="bl" title="Bottom left"></button><button id="br" title="Bottom right"></button></div><button id="place" title="Move to a screen corner" aria-label="Move to a screen corner" aria-expanded="false" aria-controls="positions"></button><button id="mode"></button><button id="quit" aria-label="Close" title="Close">×</button></div></header><div id="status" role="status" hidden></div>'+
      '<section id="read"><div class="line" id="past" dir="auto"></div><div class="line" id="now" dir="auto" aria-live="polite"></div><div class="line" id="future" dir="auto"></div><div id="plain" dir="auto" hidden></div></section>'+
      '<div id="timeline"><span id="elapsed">0:00</span><input id="seek" type="range" min="0" max="1" value="0" step="1" aria-label="Seek in track" disabled><span id="total">–:––</span></div>'+
      '<footer><div class="buttons"><button id="prev" title="Previous track"></button><button id="toggle"></button><button id="next" title="Next track"></button></div><span id="source"></span><button id="provider"></button><div class="volume"><button id="mute"></button><input id="volume" aria-label="Spotify volume" type="range" min="0" max="100" step="1"><span id="percent"></span></div></footer></main>';
    const $=id=>d.getElementById(id);
    let dead=false,uri='',controller=null,timer=0,rows=[],shown=-2,lastPlaying,hasTrack=false,info=null;
    const put=(id,s)=>{const el=$(id); if(el.textContent!==s)el.textContent=s};

    // The desktop host supports native draggable regions. Pointer capture is
    // used on hosts where those CSS regions still dispatch mouse events.
    const surface=d.querySelector('main');
    const place=$('place'),positions=$('positions');
    place.innerHTML=svg('<path d="M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5"/><rect x="11" y="10" width="6" height="6" rx="1" fill="currentColor" stroke="none"/>',17);
    let snapTimer=0,toastTimer=0;
    const hint=$('status');
    const checks={tl:'Top left',tr:'Top right',bl:'Bottom left',br:'Bottom right'};
    function feedback(text,ok){
      win.clearTimeout(toastTimer);
      hint.textContent=text;
      hint.hidden=false;
      hint.setAttribute('data-error',String(!ok));
      toastTimer=win.setTimeout(()=>{hint.hidden=true},ok?1300:5500);
    }
    function showPositions(on){
      positions.hidden=!on;
      $('tools').hidden=on;
      place.setAttribute('aria-expanded',String(on));
      if(on)hint.hidden=true;
    }
    showPositions(false);
    place.onclick=()=>showPositions(positions.hidden);
    const arrow='<path d="M5 15V5h10M5 5l14 14"/>';
    function go(corner){
      win.clearTimeout(snapTimer);
      showPositions(false);
      const scr=win.screen;
      const left=scr.availLeft||0,top=scr.availTop||0;
      const dw=Math.max(0,scr.availWidth-(win.outerWidth||win.innerWidth));
      const dh=Math.max(0,scr.availHeight-(win.outerHeight||win.innerHeight));
      const dx=Math.min(14,dw/2),dy=Math.min(14,dh/2);
      const x=Math.round(left+(corner[1]==='l'?dx:dw-dx));
      const y=Math.round(top+(corner[0]==='t'?dy:dh-dy));
      const startX=win.screenX,startY=win.screenY;
      const there=()=>Math.abs(win.screenX-x)<18 && Math.abs(win.screenY-y)<18;
      const check=(retry)=>{
        if(dead||win.closed||drag)return;
        if(there()){feedback(checks[corner],true);return}
        if(retry && startX===win.screenX && startY===win.screenY){
          try{win.moveBy(x-win.screenX,y-win.screenY)}catch{}
          snapTimer=win.setTimeout(()=>check(false),280);
        }else{
          hint.title='Requested '+x+', '+y+' · actual '+win.screenX+', '+win.screenY;
          feedback('Move blocked · drag the title',false);
        }
      };
      try{win.moveTo(x,y)}catch{}
      snapTimer=win.setTimeout(()=>check(true),180);
    }
    for(const [corner,angle] of [['tl',0],['tr',90],['bl',270],['br',180]]){
      const b=$(corner);
      b.innerHTML=svg('<g transform="rotate('+angle+' 12 12)">'+arrow+'</g>',17);
      b.setAttribute('aria-label',b.title);
      b.onclick=()=>go(corner);
    }
    let drag=null;
    const endDrag=()=>{
      if(!drag)return;
      const id=drag.id;drag=null;
      surface.classList.remove('moving');
      if(surface.hasPointerCapture?.(id))surface.releasePointerCapture(id);
    };
    surface.addEventListener('pointerdown',ev=>{
      if(!positions.hidden && !ev.target.closest('#place,#positions'))showPositions(false);
      if(ev.button!==0||ev.isPrimary===false||ev.target.closest('button,input,#plain,.buttons,.volume,#timeline,#positions'))return;
      ev.preventDefault();
      win.clearTimeout(snapTimer);
      drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY};
      surface.classList.add('moving');
      try{surface.setPointerCapture(ev.pointerId)}catch{}
    });
    surface.addEventListener('pointermove',ev=>{
      if(!drag||ev.pointerId!==drag.id)return;
      if(!(ev.buttons&1)){endDrag();return}
      try{win.moveTo(Math.round(ev.screenX-drag.x),Math.round(ev.screenY-drag.y))}catch{endDrag()}
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,endDrag);
    win.addEventListener('blur',()=>{endDrag();if(!positions.hidden)showPositions(false)});
    $('quit').onclick=()=>win.close();
    const vol=$('volume'), mute=$('mute');
    const speaker='<path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/>';
    const volIcons=[
      svg(speaker+'<path d="m16 9 6 6m0-6-6 6"/>',17),
      svg(speaker+'<path d="M16 9q3 3 0 6"/>',17),
      svg(speaker+'<path d="M16 9q3 3 0 6M19 6q6 6 0 12"/>',17)
    ];
    let restoreVolume=.10;
    let lastVolume=-1,volumeEdit=false,volumeTimer=0,volumePending=null,volStamp=0;
    function paintVolume(v){
      v=Math.min(100,Math.max(0,Math.round(v)));
      if(!Number.isFinite(v)||v===lastVolume)return;
      lastVolume=v;
      if(v>0)restoreVolume=v/100;
      vol.value=String(v);vol.style.setProperty('--pct',v+'%');
      vol.title='Spotify volume · '+v+'%';put('percent',v+'%');
      mute.innerHTML=volIcons[v===0?0:v<50?1:2];
      mute.title=v===0?'Unmute Spotify':'Mute Spotify';
      mute.setAttribute('aria-label',mute.title);
    }
    function readVolume(){
      if(dead||volumeEdit||volumePending!==null||Date.now()-volStamp<400)return;
      try{paintVolume(P.getMute?.()?0:P.getVolume()*100)}catch{}
    }
    function changeVolume(){
      win.clearTimeout(volumeTimer);volumeTimer=0;
      if(dead||volumePending===null)return;
      const v=volumePending;volumePending=null;volStamp=Date.now();
      try{P.setVolume(v/100)}catch{readVolume()}
    }
    vol.onpointerdown=()=>{volumeEdit=true};
    vol.oninput=()=>{
      volumePending=Number(vol.value);paintVolume(volumePending);
      if(!volumeTimer)volumeTimer=win.setTimeout(changeVolume,60);
    };
    vol.onpointerup=vol.onpointercancel=vol.onchange=vol.onblur=()=>{volumeEdit=false;changeVolume()};
    mute.onclick=()=>{
      changeVolume();
      // Newer Spotify builds use hashed classes instead of Spicetify's old mute selector.
      const nativeButton=window.document?.querySelector?.('[data-testid="volume-bar-toggle-mute-button"]');
      if(nativeButton)nativeButton.click();
      else if(typeof P.setVolume==='function'){
        const v=P.getVolume();
        if(v>0){restoreVolume=v;P.setVolume(0)}
        else P.setVolume(restoreVolume);
      }
      volStamp=0;
      readVolume();
      win.setTimeout(readVolume,200);
    };
    d.body.addEventListener('pointerenter',readVolume);
    win.addEventListener('focus',readVolume);
    readVolume();
    const seek=$('seek');
    let trackLength=0, canSeek=false, scrub=null, waiting=null, seekTimer=0, lastPaint=-1;
    const clock=ms=>{
      const n=Math.max(0,Math.floor(ms/1000));
      return (n>=3600?Math.floor(n/3600)+':'+String(Math.floor(n/60)%60).padStart(2,'0'):Math.floor(n/60))+':'+String(n%60).padStart(2,'0');
    };
    const playingAt=()=>uri?Math.max(0,Number(P.getProgress())||0):0;
    function configureSeek(){
      const data=P.data;
      const length=Number(data?.item?.duration?.milliseconds||data?.duration||data?.item?.metadata?.duration||(uri&&P.getDuration()));
      const duration=Number.isFinite(length)&&length>0?Math.round(length):0;
      const allowed=!!(duration && /^spotify:(track|episode|local):/.test(uri) &&
        typeof P.seek==='function' && !data?.restrictions?.disallowSeekingReasons?.length);
      if(trackLength===duration && canSeek===allowed && lastPaint!==-1)return;
      trackLength=duration;canSeek=allowed;
      seek.max=String(duration||1);
      seek.disabled=!allowed;
      seek.title=allowed?'Seek · ← / → 5s · Shift 1s':'Seeking unavailable';
      put('total',duration?clock(duration):'–:––');
      lastPaint=-1;
    }
    function paintSeek(ms,force=false){
      const position=Math.min(trackLength,Math.max(0,Math.round(ms)||0));
      const slot=Math.floor(position/250);
      if(!force && slot===lastPaint)return;
      lastPaint=slot;
      if(!scrub||scrub.uri!==uri)seek.value=String(position);
      seek.style.setProperty('--pct',(trackLength?position*100/trackLength:0)+'%');
      put('elapsed',clock(position));
      seek.setAttribute('aria-valuetext',clock(position)+' / '+clock(trackLength));
    }
    function clearPending(){
      win.clearTimeout(seekTimer);seekTimer=0;waiting=null;
    }
    function seekTo(ms){
      if(dead||!uri||P.data?.item?.uri!==uri||!Number.isFinite(ms))return;
      configureSeek();
      if(!canSeek){lastPaint=-1;update();return}
      const at=Math.max(0,Math.min(Math.round(ms),trackLength-1));
      clearPending();waiting=at;
      win.clearTimeout(timer);
      paintSeek(at,true);drawLine(at);
      try{
        P.seek(at);
        // Confirm against Spotify, including when paused and no progress events fire.
        seekTimer=win.setTimeout(()=>{clearPending();update()},650);
      }catch{
        clearPending();update();feedback('Seeking unavailable',false);
      }
    }
    function cancelScrub(){
      if(!scrub)return;
      scrub=null;lastPaint=-1;update();
    }
    seek.onpointerdown=ev=>{
      if(ev.button!==0||!canSeek)return;
      scrub={uri,at:null};
      win.clearTimeout(timer);
    };
    seek.oninput=()=>{
      if(!canSeek||dead)return;
      if(!scrub)scrub={uri,at:null};
      if(scrub.uri!==uri || P.data?.item?.uri!==uri)return;
      scrub.at=Number(seek.value);
      paintSeek(scrub.at,true);drawLine(scrub.at);
    };
    seek.onchange=seek.onpointerup=()=>{
      if(!scrub)return;
      const edit=scrub;scrub=null;
      if(edit.at!==null && edit.uri===uri && P.data?.item?.uri===uri)seekTo(edit.at);
      else {lastPaint=-1;update()}
    };
    seek.onpointercancel=seek.onblur=cancelScrub;
    seek.onkeydown=ev=>{
      if(!canSeek||scrub||ev.altKey||ev.ctrlKey||ev.metaKey)return;
      const step=ev.shiftKey?1000:5000;
      const pos=waiting??playingAt();
      const targets={ArrowLeft:pos-step,ArrowRight:pos+step,ArrowDown:pos-step,ArrowUp:pos+step,Home:0,End:trackLength-1};
      if(!Object.hasOwn(targets,ev.key))return;
      ev.preventDefault();ev.stopPropagation();seekTo(targets[ev.key]);
    };
    function drawLine(ms){
      if(!rows.length)return -1;
      const idx=getIndex(rows,ms);
      if(shown!==idx){
        shown=idx;
        put('past',rows[idx-1]?.text||'');
        put('now',rows[idx]?.text||'♪');
        put('future',rows[idx+1]?.text||'');
      }
      return idx;
    }
    function sizes(){
      d.documentElement.style.setProperty('--fs',prefs.font+'px');
      $('tiny').disabled=prefs.font<=16;$('big').disabled=prefs.font>=40;
      d.body.classList.toggle('compact',prefs.focus);
      $('mode').innerHTML=prefs.focus?icons.list:icons.focus;
      $('mode').title=prefs.focus?'Show nearby lines and controls':'Focus on one line';
      $('mode').setAttribute('aria-label',$('mode').title);
    }
    function resizeBy(n){ prefs.font=Math.min(40,Math.max(16,prefs.font+n)); save('.font',prefs.font);sizes() }
    $('tiny').onclick=()=>resizeBy(-2);$('big').onclick=()=>resizeBy(2);
    $('mode').onclick=()=>{prefs.focus=!prefs.focus;save('.focus',+prefs.focus);sizes()};
    sizes();
    $('toggle').onclick=()=>P.togglePlay();
    $('prev').innerHTML=icons.prev;$('prev').onclick=()=>P.back();
    $('next').innerHTML=icons.next;$('next').onclick=()=>P.next();
    $('provider').onclick=()=>{
      prefs.external=!prefs.external;save('.lrclib',+prefs.external);refresh(true);
    };
    function view(data){
      info=data;
      rows=data.rows||[];shown=-2;
      $('plain').hidden=!data.plain;
      for(const id of ['past','now','future']){$(id).hidden=!!data.plain;put(id,'')}
      put('plain',data.plain||'');$('plain').scrollTop=0;
      put('now',data.message||'');
      put('source',(data.source||'')+(data.plain?' · Scroll to read':''));
      const btn=$('provider');
      btn.hidden=!hasTrack||!!data.loading||(!prefs.external&&!!data.rows);
      btn.setAttribute('aria-pressed',String(prefs.external));
      btn.textContent=prefs.external?'LRCLIB on':'Try LRCLIB';
      btn.title=prefs.external?'Turn off LRCLIB fallback':'Enable fallback. Send song title, artist, album and length to lrclib.net when Spotify has no synced lyrics.';
      if(!data.rows && hasTrack && !data.loading && !data.plain && !prefs.external)put('future','');
      update();
    }
    function update(){
      if(dead||win.closed)return;
      readVolume();
      const playing=!!P.isPlaying();
      if(lastPlaying!==playing){
        lastPlaying=playing;$('toggle').innerHTML=playing?icons.pause:icons.play;
        $('toggle').title=playing?'Pause':'Play';$('toggle').setAttribute('aria-label',$('toggle').title);
      }
      win.clearTimeout(timer);
      configureSeek();
      const preview=scrub?.uri===uri?scrub.at:null;
      const ms=preview??waiting??playingAt();
      paintSeek(ms,true);
      if(!rows.length)return;
      const idx=drawLine(ms);
      if(preview!==null||waiting!==null)return;
      // Only wake on the next line. Player events handle seeks and track changes.
      if(playing && idx+1<rows.length)timer=win.setTimeout(update,Math.max(45,Math.ceil(rows[idx+1].at-ms)+12));
    }
    async function refresh(force=false){
      if(dead||win.closed)return;
      const tr=getTrack(P);
      if(!force && (tr?.uri||'')===uri && info){update();return}
      controller?.abort();
      const task=controller=new AbortController();
      const current=()=>!dead&&!win.closed&&task===controller;
      if((tr?.uri||'')!==uri){
        clearPending();lastPaint=-1;
        if(scrub) scrub.uri=null;
      }
      uri=tr?.uri||'';
      hasTrack=uri.startsWith('spotify:track:');
      put('title',tr?.title||labels);put('artist',tr?.artist?'  ·  '+tr.artist:'');
      $('tag').title=$('tag').textContent;
      if(!hasTrack){view({message:tr?'Lyrics are available for songs':'Play a song in Spotify',source:'Spotify'});return}
      const id=uri+'|'+prefs.external;
      if(cache.has(id)){view(cache.get(id));return}
      view({message:'Finding lyrics…',loading:true});
      let result;
      try{result=await spotify(S,tr,task.signal)}catch{}
      if(!current())return;
      if(!result?.rows && prefs.external){
        if(result?.plain)view({...result,loading:true});
        const limit=win.setTimeout(()=>task.abort(),8500);
        try {result=(await lrclib(tr,task.signal))||result} catch{} finally {win.clearTimeout(limit)}
      }
      if(!current())return;
      if(result?.rows||result?.plain){
        cache.set(id,result);
        if(cache.size>2)cache.delete(cache.keys().next().value);
      }
      view(result||{message:'No synced lyrics for this song',source:'Spotify'});
    }
    const change=()=>refresh(false);
    // Most progress events are between lines. Avoid repeated binary searches,
    // layout changes and re-scheduling until we cross a line boundary or seek.
    let sampleAt=0;
    const progress=()=>{
      if(dead || win.closed)return;
      const now=Date.now();
      if(now>=sampleAt){
        sampleAt=now+1000;
        if((P.data?.item?.uri||'')!==uri){change();return}
        readVolume();configureSeek();
      }
      if(scrub?.uri===uri)return;
      const ms=playingAt();
      if(waiting!==null){
        if(Math.abs(ms-waiting)>850)return;
        clearPending();update();return;
      }
      paintSeek(ms);
      if(!rows.length)return;
      if(ms<(rows[shown]?.at??0)||ms>=(rows[shown+1]?.at??Infinity))update();
    };
    const events=[['songchange',change],['onplaypause',change],['onprogress',progress]];
    function cleanup(){
      if(dead)return;
      dead=true;scrub=null;clearPending();win.clearTimeout(volumeTimer);win.clearTimeout(snapTimer);win.clearTimeout(toastTimer);endDrag();
      controller?.abort();win.clearTimeout(timer);
      for(const [name,fn] of events)P.removeEventListener(name,fn);
      closed();
    }
    win.addEventListener('pagehide',cleanup,{once:true});
    win.addEventListener('keydown',ev=>{
      if(!ev.repeat && !ev.ctrlKey && !ev.metaKey && (ev.altKey||!positions.hidden) && /^[1-4]$/.test(ev.key)){
        ev.preventDefault();go(['tl','tr','bl','br'][Number(ev.key)-1]);return
      }
      if(ev.key==='Escape'&&!positions.hidden){ev.preventDefault();showPositions(false);place.focus();return}
      if(ev.key==='Escape'||(ev.altKey&&ev.shiftKey&&ev.code==='KeyL')){ev.preventDefault();win.close()}
    });
    for(const [name,fn] of events)P.addEventListener(name,fn);
    refresh(true);
    return cleanup;
  }
  function register(){
    const S=window.Spicetify;
    if(!S?.Player?.getProgress||!S?.Player?.isPlaying||!S.CosmosAsync?.get||!S.Playbar?.Button||!S.Menu?.Item){
      setTimeout(register,500);return;
    }
    if(window[key])return;
    window[key]=true;
    // Pause background decoration when Spotify itself is minimized. This style
    // lives only in the main document. Playback and the PiP document stay live.
    const mainDoc=window.document;
    if(mainDoc?.head && mainDoc?.addEventListener){
      const low=mainDoc.createElement('style');
      low.textContent='html[data-floating-background] :is(main,nav,aside,footer,.Root__main-view,.Root__nav-bar,.Root__right-sidebar,.Root__now-playing-bar) *{animation-play-state:paused!important}';
      mainDoc.head.append(low);
      const syncVisibility=()=>mainDoc.documentElement.toggleAttribute('data-floating-background',mainDoc.hidden);
      mainDoc.addEventListener('visibilitychange',syncVisibility);
      syncVisibility();
      window.addEventListener('pagehide',()=>{mainDoc.removeEventListener('visibilitychange',syncVisibility);low.remove()},{once:true});
    }
    let win=null,opening=false,button,cleanup;
    const toggle=async()=>{
      if(opening)return;
      if(win&&!win.closed){const active=win;cleanup?.();active.close();return}
      if(win?.closed)cleanup?.();
      opening=true;
      try {
        win=await window.documentPictureInPicture.requestWindow({width:440,height:252,disallowReturnToOpener:true});
        const target=win;
        cleanup=attach(S,target,()=>{if(target===win){win=null;cleanup=null;if(button)button.active=false}});
        if(button)button.active=true;
      }catch(e){
        if(win&&!win.closed)win.close();
        win=null;
        S.showNotification('Could not open floating lyrics. Close Spotify Mini Player and try again. '+(e?.name||''),true);
      }finally{opening=false}
    };
    try{
      button=new S.Playbar.Button(labels+' (Alt+Shift+L)',icon,toggle);
      button.element?.setAttribute('aria-label',labels);
    }catch{}
    try{new S.Menu.Item(labels,false,toggle,icon).register()}catch{}
    window.addEventListener('keydown',ev=>{
      if(!ev.repeat&&ev.altKey&&ev.shiftKey&&ev.code==='KeyL'&&!ev.ctrlKey&&!ev.metaKey){ev.preventDefault();toggle()}
    },true);
    window.addEventListener('pagehide',()=>{const active=win;cleanup?.();if(active&&!active.closed)active.close();cache.clear()},{once:true});
  }
  register();
})();
