
/* SigNoz motion studies • SVG rig and player • 1.0
 * Standalone browser component. No network requests or dependencies. */
(() => {
  'use strict';
  const clips = {flip: ['Visor flip', 2080, .47, 'Logo', 'Holiday icon']};
  const ids = Object.keys(clips);
  const ink='#100d11', fur='#fff9f6';
  const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const lens='M-121 4 C-121-38-71-52 0-52 S121-38 121 4 Q121 56 56 39 Q0 1-56 39 Q-121 56-121 4Z';
  const paw=`<path fill="${fur}" d="M-54-4C-73-33-45-61-27-48C-20-77 19-77 27-48C49-60 74-32 55-5C77 40 37 67 0 65C-39 67-75 40-54-4Z"/>
    <g fill="#f39984" stroke="none"><ellipse cx="-35" cy="-25" rx="12" ry="15" transform="rotate(-22 -35 -25)"/><ellipse cy="-39" rx="12" ry="15"/><ellipse cx="35" cy="-25" rx="12" ry="15" transform="rotate(22 35 -25)"/>
    <path d="M-34 25C-33 14-15-6 0-6S34 15 34 26Q34 44 12 39Q0 35-12 39Q-35 43-34 25Z"/></g>`;
  const grip=`<path d="M-45 6C-44-13-27-32-2-32S41-20 45 2C49 26 32 37 19 28Q5 43-13 30C-30 42-49 25-45 6Z" fill="${fur}"/><path d="M-13 30Q-19 23-17 12M19 28Q13 22 15 11" fill="none" stroke-width="5"/>`;
  const sparkle='<path d="M0-25Q3-3 21 0Q3 3 0 25Q-3 3-21 0Q-3-3 0-25" stroke="none"/>';
  function icon(){
    return `<g id="tile">
      <path fill="url(#ember)" stroke="none" d="M-72-200H72C130-200 152-198 174-179C197-159 200-136 200-76V76Q200 150 176 176C155 198 130 200 72 200H-72C-130 200-155 198-176 176Q-200 150-200 76V-76C-200-136-197-159-174-179C-152-198-130-200-72-200Z"/>
      <g id="logoEye" stroke="none" fill="url(#pearl)">
        <g fill="#9f250a" opacity=".32" transform="translate(0 12)" filter="url(#soft)">
          <use xlink:href="#wings"/><use xlink:href="#ball"/>
        </g>
        <g id="wings">
          <path id="wing" d="M-25-100C-83-94-145-46-156 0C-145 46-83 94-25 100L-24 82C-69 77-121 35-130 0C-121-35-69-77-24-82Z"/>
          <use xlink:href="#wing" transform="scale(-1 1)"/>
        </g>
        <g id="ball"><path fill-rule="evenodd" d="M74 0A71 71 0 1 1-68 0A71 71 0 1 1 74 0M-50-9Q-49-29-37-40H-15Q-29-26-28-9ZM-50 9Q-49 29-37 40H-15Q-29 26-28 9Z"/></g>
      </g>
    </g>`;
  }
  function hat(){
    return `<g id="hat" fill="${fur}">
      <path fill="#d72a26" d="M-129-145C-75-300 140-321 195-112L160-91L77-133Z"/>
      <path fill="#921817" stroke="none" d="M47-237Q128-201 171-117L130-125Q115-194 47-237"/>
      <path fill="${ink}" stroke="none" d="M22-247Q99-216 123-141L134-136Q124-190 68-229L50-249L59-235Z"/>
      <g id="pompom">
        <path d="M188-145Q211-154 220-133C240-135 258-110 242-94C255-66 234-53 220-57Q207-37 186-48L157-89Q151-126 188-126Z"/>
        <path fill="#d3b9b7" stroke="none" d="M164-83Q190-53 208-78Q236-68 228-100Q239-101 243-115Q248-104 237-94Q252-61 218-61Q195-34 164-83"/>
      </g>
      <path d="M-151-116Q-159-142-128-151Q-118-165-99-161Q-84-181-59-172Q-30-199 1-178Q41-202 69-168Q96-175 110-151Q132-152 140-134Q168-127 168-104L139-70L101-95Q69-69 37-95Q0-68-33-95Q-55-76-79-88Q-112-70-151-116Z"/>
      <path stroke="none" fill="#cbb1af" d="M-125-117Q-99-98-73-111Q-57-99-32-114Q2-92 36-114Q60-94 87-111Q117-93 142-111L135-82L101-101Q68-74 37-100Q1-73-33-100Q-53-81-79-92Q-100-79-125-117Z"/>
    </g>`;
  }
  function bear(winter){
    const ear=`<path d="M-91-75C-107-122-158-130-184-88C-207-49-178-8-150-1L-108-33" fill="${fur}"/>
      <ellipse fill="#bcc7df" stroke="none" cx="-137" cy="-58" rx="26" ry="24"/>
      <path stroke="none" fill="${ink}" d="M-162-68C-154-94-117-94-110-65Q-110-58-115-63Q-136-92-162-68"/>`;
    const eye=i=>`<g transform="translate(${i?57:-57} 6)" fill="#461415" stroke="none">
        <ellipse id="eye${i}" rx="11.2" ry="18"/>
        <path id="lid${i}" d="M-22 5Q-3-26 21 4Q-1-6-22 5Z"/>
      </g>`;
    return `<g id="head" fill="${fur}">
      <path d="M-168 17C-168-72-93-145 0-145S168-72 168 17C168 108 93 180 0 180S-168 108-168 17Z"/>
      ${winter?hat():`<path d="M-54-129Q-26-155 6-159L-2-147Q18-155 37-149L27-140L51-135" fill="${fur}"/>`}
      <g id="ear0">${ear}</g><g id="ear1"><g transform="scale(-1 1)">${ear}</g></g>
      <g id="face">
        <g id="visor">
          <path fill="#28282e" d="M-112-22L-167 1Q-177 26-171 57L-119 23M112-22L167 1Q177 26 171 57L119 23"/>
          <path fill="#ce2223" d="M-148 9C-148-49-75-71 0-71S148-49 148 9Q148 64 97 62Q73 64 51 42Q0 1-51 42Q-73 64-97 62Q-148 64-148 9Z"/>
          <path stroke-width="4" fill="#ff672c" d="M-135 6C-135-45-77-63 0-63S135-45 135 6C135 55 95 62 54 40Q0 1-54 40C-95 62-135 55-135 6Z"/>
          <path fill="url(#orange)" stroke-width="4.5" d="${lens}"/>
          <g clip-path="url(#glass)" stroke="none" fill="#ffcb86">
            <g id="shine" opacity=".27"><path d="M-74 55L24-58H57L-43 55Z M-19 55L79-58H93L-6 55Z"/></g>
            <g id="eyes">${eye(0)}${eye(1)}</g>
          </g>
        </g>
        <g id="snout">
          <path d="M-28 46C-27 30 26 30 28 46C29 55 10 66 0 66S-29 55-28 46Z" fill="#26262b" stroke-width="6"/>
          <path d="M-15 45Q-10 41-3 42" stroke="white" stroke-width="3" opacity=".4" fill="none"/>
          <path id="grin" fill="${ink}" stroke="none" d="M-37 104Q11 110 48 88Q22 120-37 104Z"/>
          <g id="laugh">
            <path d="M-52 79Q0 103 52 79C36 160-36 160-52 79Z" fill="#45151b" stroke-width="6"/>
            <path d="M-33 114Q0 90 33 114Q0 155-33 114Z" fill="#ed5361" stroke="none"/>
          </g>
          <ellipse id="oh" cy="100" rx="14" ry="17" stroke-width="5" fill="#4e2126"/>
          <g fill="#fa9279" stroke="none" id="blush"><ellipse cx="-96" cy="80" rx="21" ry="9"/><ellipse cx="96" cy="80" rx="21" ry="9"/></g>
        </g>
      </g>
    </g>`;
  }
  function decorations(id){
    return `<g id="glint" fill="#fff7cc">${sparkle}</g>`;
  }
  function art(id,winter){
    const logo=clips[id][3]==='Logo';
    const hero=id!=='pulse'?bear(winter):'';
    const pop=['clear','five','iris'].includes(id)?list(9,i=>`<g id="pop${i}" fill="${['#ffc448','#ff6633','#36d59f','#a0a8ff'][i%4]}" stroke="none">${i%3===0?sparkle:i%2?'<rect x="-7" y="-16" width="14" height="32" rx="4"/>':'<circle r="9"/>'}</g>`):'';
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="-270 -270 540 540" stroke="${ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="ember" r=".66"><stop stop-color="#ff7618"/><stop offset="1" stop-color="#f42629"/></radialGradient>
        <radialGradient id="pearl" r=".68"><stop stop-color="white"/><stop offset=".57" stop-color="#fdfdfd"/><stop offset="1" stop-color="#e1e1e1"/></radialGradient>
        <linearGradient id="orange" x2="0%" y2="100%"><stop stop-color="#ff692f"/><stop offset="1" stop-color="#ff5825"/></linearGradient>
        <filter id="soft" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="10"/></filter>
        <clipPath id="glass"><path d="${lens}"/></clipPath>
        <clipPath id="scopeClip"><circle r="58"/></clipPath>
        <clipPath id="aperture"><circle id="opening" r="330"/></clipPath>
        <clipPath id="cut"><rect id="cutline" x="-300" y="-300" width="600" height="600"/></clipPath>
        <clipPath id="irisHole"><path id="hole" clip-rule="evenodd" d="M-300-300H300V300H-300Z"/></clipPath>
      </defs>
      ${pop}
      <g clip-path="url(#cut)"><g clip-path="url(#aperture)">${hero}</g></g>
      <g clip-path="url(#irisHole)">${logo?icon():''}</g>
      ${decorations(id)}
    </svg>`;
  }

  // Local time is normalized per clip. Every pose is seekable in either direction.
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const unit=(t,a,b)=>clamp((t-a)/(b-a));
  const smooth=x=>x*x*(3-2*x);
  const ease=(t,a,b)=>smooth(unit(t,a,b));
  const arc=(t,a,b)=>Math.sin(Math.PI*unit(t,a,b));
  const hold=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d);
  const key=(t,...keys)=>{
    let v=keys[1];
    for(let i=2;i<keys.length;i+=2){
      if(t<=keys[i])return v+(keys[i+1]-v)*ease(t,keys[i-2],keys[i]);
      v=keys[i+1];
    }
    return v;
  };
  const round=n=>Math.round(n*1000)/1000;
  const TAU=Math.PI*2;
  function pose(id,winter,t,pointer){
    const attrs={};
    const set=(name,k,v)=>{(attrs[name]??={})[k]=String(v)};
    const tr=(name,x=0,y=0,angle=0,sx=1,sy=sx)=>set(name,'transform',`translate(${round(x)} ${round(y)}) rotate(${round(angle)}) scale(${round(sx)} ${round(sy)})`);
    const op=(name,a)=>set(name,'opacity',round(clamp(a)));
    const blink=(at,width=.037)=>hold(t,at-width,at-.005,at+.005,at+width);
    const K=(...keys)=>key(t,...keys);
    const H=(a,b,c,d)=>hold(t,a,b,c,d);
    const E=(a,b)=>ease(t,a,b);
    let x=0,y=winter?35:-10,r=0,s=winter?.92:1,sx=1,sy=1,faceX=0,faceY=0;
    let gazeX=0,gazeY=0,shut=0,wink=0,laugh=0,oh=0,blush=0,glare=0,ear=0,flop=0,hatY=0;
    function burst(at,end,cx,cy,radius,stars=false){
      for(let i=0;i<9;i++){
        const p=unit(t,at+.012*(i%3),end+.018*(i%2));
        const a=TAU*(i/9+.026),d=radius*(.52+.5*(1-(1-p)**3))*(i%2===0?1:.89);
        tr('pop'+i,cx+Math.cos(a)*d,cy+Math.sin(a)*d+(stars?0:48*p*p),stars?0:180*i+p*250,.5+.46*arc(p,0,.85));
        op('pop'+i,(stars&&i%3?0:1)*hold(p,0,.11,.44,1));
      }
    }
    if(id==='flip'){
      const k=H(.095,.33,.704,.928);
      const turn=Math.cos(k*Math.PI);
      const nod=arc(t,.27,.356)-.48*arc(t,.353,.424);
      const prep=arc(t,0,.168)-arc(t,.839,1);
      tr('tile',0,10*prep-18*k,-6*prep+9*k,Math.max(.001,turn),1-.06*prep-.12*k);
      op('tile',turn>0?1:0);op('head',turn<=0?1:0);
      sx=Math.max(.001,-turn);sy=1-.09*nod;
      y+=14*nod-16*arc(t,.185,.317);
      r=K(.2,8,.332,-5,.401,0,.605,0,.842,-10);
      const drop=K(.2,-84,.362,8,.412,-3,.454,0,.704,0,.821,-70);
      tr('visor',0,drop,drop*.14);
      // Hide eyes while the visor is lifted, then reveal them as it settles.
      op('eyes',1-ease(Math.abs(drop),4,22));
      shut=1-H(.364,.423,.72,.807);wink=H(.49,.526,.59,.63);
      r-=12*H(.47,.526,.59,.67);
      glare=H(.383,.563,.73,.845);laugh=H(.396,.483,.61,.72);
      const star=H(.476,.54,.551,.63);
      op('glint',star);tr('glint',102,y-27,star*43,.45+star*.77);
      flop=nod*-21;
    }
    tr('head',x,y,r,s*sx,s*sy);
    tr('face',faceX,faceY);
    tr('ear0',0,ear);tr('ear1',0,-ear);
    if(winter){tr('hat',0,hatY);tr('pompom',flop*.16,flop)}
    tr('shine',glare*112,0);tr('eyes',gazeX,gazeY);
    for(let i=0;i<2;i++){
      const c=clamp(shut+(i?wink:0));
      tr('eye'+i,0,0,0,1+.12*c,Math.max(.04,1-c));op('eye'+i,1-ease(c,.56,.85));
      op('lid'+i,ease(c,.56,.85));
      tr('lid'+i,0,0,0,1,id==='nap'?-1:1);
    }
    const open=Math.max(laugh,oh);
    op('grin',1-ease(open,.12,.31));op('laugh',ease(laugh,.12,.31));op('oh',ease(oh,.12,.31));
    tr('laugh',0,91*(1-laugh),0,.77+.23*laugh,Math.max(.05,laugh));
    tr('oh',0,100*(1-oh),0,.65+.35*oh,Math.max(.1,oh));
    op('blush',id==='flip'?0:.62*blush);
    return attrs;
  }

  // Browser player. Values are milliseconds, except normalized seek() and progress.
  if(typeof window==='undefined'||!window.customElements||customElements.get('signoz-holiday-icon'))return;
  class SigNozMotion extends HTMLElement {
    static get observedAttributes(){return ['motion','holiday','trigger','loop','speed','size']}
    static get clips(){return Object.fromEntries(ids.map(k=>[k,clips[k].slice()]))}
    constructor(){
      super();
      this.attachShadow({mode:'open'});
      this._playing=false;this._time=0;this._visible=true;this._last=null;
      this._reduce=matchMedia('(prefers-reduced-motion: reduce)');
      this._hover=matchMedia('(hover:hover) and (pointer:fine)');
      this._tick=this._tick.bind(this);
      this._visibility=()=>this._sync();
      this._preference=()=>this._init();
      this._enter=e=>{
        if(this.trigger==='hover'&&this._hover.matches&&e.pointerType!=='touch'&&!this._playing)this.play(true);
      };
      this._click=e=>{
        if(this.trigger==='click'){
          if(!this._playing)this.play(true);
        }
      };
      this._move=e=>{
        if(this.motion!=='watch'||this.trigger==='manual'||this.reduced||e.pointerType==='touch'||!this._hover.matches)return;
        const area=this._area.getBoundingClientRect();
        this.lookAt(2*(e.clientX-area.left)/area.width-1,2*(e.clientY-area.top)/area.height-1);
      };
      this._leave=()=>this.lookAt(null);
      this._focus=()=>this._sync();
    }
    // Some frameworks assign custom-element properties, others write attributes.
    set motion(v){this.setAttribute('motion',v||'peek')}
    set holiday(v){this.toggleAttribute('holiday',v===''||!!v)}
    set loop(v){this.toggleAttribute('loop',v===''||!!v)}
    set trigger(v){this.setAttribute('trigger',v||'hover')}
    set speed(v){this.setAttribute('speed',String(v||1))}
    set size(v){this.setAttribute('size',String(v||64))}
    get size(){return clamp(parseFloat(this.getAttribute('size'))||64,8,2048)}
    get motion(){const v=this.getAttribute('motion');return 'flip'}
    get holiday(){return true}
    get trigger(){return 'manual'}
    get speed(){return clamp(parseFloat(this.getAttribute('speed'))||1,.1,4)}
    get duration(){return clips[this.motion][1]}
    get progress(){return this._time/this.duration}
    get playing(){return this._playing}
    get reduced(){return this._reduce.matches}
    get loop(){return false}
    connectedCallback(){
      this._area=this.parentElement||this;
      this._area.addEventListener('pointermove',this._move,{passive:true});
      this._area.addEventListener('pointerleave',this._leave);
      this.addEventListener('pointerenter',this._enter);
      this.addEventListener('click',this._click);
      document.addEventListener('visibilitychange',this._visibility);
      document.addEventListener('focusin',this._focus);
      document.addEventListener('focusout',this._focus);
      this._reduce.addEventListener('change',this._preference);
      if('IntersectionObserver' in window){
        this._io=new IntersectionObserver(([e])=>{this._visible=e.isIntersecting;this._sync()});
        this._io.observe(this);
      }
      this._init();
    }
    disconnectedCallback(){
      this._area?.removeEventListener('pointermove',this._move);
      this._area?.removeEventListener('pointerleave',this._leave);
      this.removeEventListener('pointerenter',this._enter);
      this.removeEventListener('click',this._click);
      document.removeEventListener('visibilitychange',this._visibility);
      document.removeEventListener('focusin',this._focus);
      document.removeEventListener('focusout',this._focus);
      this._reduce.removeEventListener('change',this._preference);
      this._io?.disconnect();this.pause();this._nodes=null;
    }
    attributeChangedCallback(k,prev,next){
      if(!this.isConnected||!this._nodes||prev===next)return;
      if(k==='size')this._size();
      else if(!['loop','speed'].includes(k))this._init();
    }
    _size(){
      const n=this.size;
      this.shadowRoot.querySelector('style').textContent=`:host{display:inline-block;vertical-align:middle;line-height:0;width:${n}px;height:${n}px}svg{width:135%;height:135%;display:block;overflow:visible;pointer-events:none;position:absolute;left:-17.5%;top:-17.5%} :host{position:relative;overflow:visible}`;
    }
    _init(){
      this.pause();this._aim=this._p=null;
      this.shadowRoot.innerHTML='<style></style>'+art(this.motion,this.holiday);
      this._size();
      this._nodes=Object.fromEntries([...this.shadowRoot.querySelectorAll('[id]')].map(el=>[el.id,el]));
      const poster=this.trigger==='poster'||(this.reduced&&this.trigger==='auto');
      this.seek(poster?clips[this.motion][2]:0);
      if(!this.reduced&&this.trigger==='auto')this.play();
    }
    _paint(){
      const a=pose(this.motion,this.holiday,this.progress,this._p);
      for(const k in a){
        const el=this._nodes[k];if(!el)continue;
        for(const field in a[k])if(el.getAttribute(field)!==a[k][field])el.setAttribute(field,a[k][field]);
      }
    }
    _sync(){
      cancelAnimationFrame(this._frame);this._last=null;
      const edit=document.activeElement;
      const typing=edit?.isContentEditable||edit?.matches('textarea,input:not([type=range]):not([type=checkbox]):not([type=radio])');
      if(this.isConnected&&this._playing&&this._visible&&!document.hidden&&!(this.loop&&typing))this._frame=requestAnimationFrame(this._tick);
    }
    _tick(now){
      const delta=this._last===null?0:Math.min(80,now-this._last);
      this._last=now;
      this._time+=delta*this.speed;
      if(this._aim){
        const c=1-Math.exp(-delta/82);
        this._p.x+=(this._aim.x-this._p.x)*c;this._p.y+=(this._aim.y-this._p.y)*c;
      }
      if(this._time>=this.duration){
        if(this.loop)this._time%=this.duration;
        else{
          this._time=this.duration;this._playing=false;this._p=this._aim=null;this._paint();
          this.dispatchEvent(new CustomEvent('motionend'));return;
        }
      }
      this._paint();
      if(this._playing)this._frame=requestAnimationFrame(this._tick);
    }
    play(restart=false){
      if(!this._nodes)return;
      if(this.reduced){this.pause();this.seek(this.trigger==='auto'?clips[this.motion][2]:0);return}
      if(restart||this.progress>=1){this._p=this._aim=null;this.seek(0)}
      this._playing=true;this._sync();
    }
    pause(){this._playing=false;cancelAnimationFrame(this._frame);this._last=null}
    seek(fraction){
      this._time=clamp(Number(fraction)||0)*this.duration;
      if(this._nodes)this._paint();
    }
    lookAt(x,y){
      if(this.motion!=='watch'||this.reduced)return;
      if(x==null){if(this._p)this._aim={x:0,y:0};return}
      this._aim={x:clamp(x,-1,1),y:clamp(y,-1,1)};
      this._p??={x:0,y:0};
    }
  }
  customElements.define('signoz-holiday-icon',SigNozMotion);
})();

