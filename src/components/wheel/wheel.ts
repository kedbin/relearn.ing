import {Relay, time, seconds} from './model';

class JournalWheel extends HTMLElement {
  connectedCallback(){
    if(this.dataset.ready) return;
    this.dataset.ready='true';
    const get=(name:string)=>this.querySelector<HTMLElement>(`[data-${name}]`)!;
    const button=(name:string)=>get(name) as HTMLButtonElement;
    const svg=this.querySelector('svg')!;
    const spokes=Array.from(this.querySelectorAll<SVGGElement>('[data-spoke]'));
    const next=button('next');
    let relay=new Relay();
    const draw=(message:string)=>{
      const r=relay;
      get('who').textContent=`PERSON ${r.turn} / 5`;
      get('left').textContent=r.finished?'Finished':['2 moves left','1 move left','Turn complete'][r.tries];
      get('shared').textContent=seconds(time(r.wheel));
      get('label').textContent=r.finished?'Best fresh wheel':'Fresh wheel';
      get('fresh').textContent=seconds(r.finished?r.best:time(r.solo));
      next.hidden=!(r.canPass||r.finished);
      next.textContent=r.finished?'Try again':'Hand it on →';
      get('controls').hidden=!next.hidden;
      button('in').disabled=!r.canMove(-1);
      button('out').disabled=!r.canMove(1);
      spokes.forEach((g,i)=>{
        g.toggleAttribute('data-active',i===r.selected);
        g.querySelector('[data-weight]')!.setAttribute('transform',`translate(${21+19*r.wheel[i]} 0)`);
        g.querySelector('text')!.textContent=String(r.marks[i]||'');
      });
      get('msg').textContent=message;
    };
    function race(){
      const shared=time(relay.wheel), fresh=relay.finished?relay.best:time(relay.solo);
      [shared,fresh].forEach((t,i)=>{
        const lane=get('car'+(i+1));
        lane.getAnimations().forEach(anim=>anim.cancel());
        lane.style.setProperty('--progress',100*Math.min(shared,fresh)/t+'%');
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
          lane.animate([{'--progress':'0%'},{'--progress':lane.style.getPropertyValue('--progress')}],{duration:500});
      });
    }
    const reset=()=>{relay=new Relay();
      for(const key of ['car1','car2']){get(key).getAnimations().forEach(a=>a.cancel());get(key).style.setProperty('--progress','0%')}
      draw('Slide one weight a notch. Tap a weight to select it, or use the arrows.');};
    const move=(d:1|-1)=>{
      const r=relay;
      if(!r.move(d))return;
      let message=d===1?'Slower. Back it goes.':'Faster. Keep the change.';
      if(r.finished){
        const t=time(r.wheel);
        message=t===r.best?(t===20?'A tie. Try moving a weight towards the hub.':'A tie. Try improving the same wheel on two different turns.'):
        (t===12&&r.turn===4?'Person 5 inherits the fastest wheel. ':'')+`Keeping the changes beat the best fresh start by ${seconds(r.best-t)}.`;
      }else if(r.canPass)message+=' Pass it to the next person.';
      draw(message); race();
      if(d===1 && !matchMedia('(prefers-reduced-motion: reduce)').matches){
        const weight=spokes[r.selected].querySelector('[data-weight]')!;
        const x=21+19*r.wheel[r.selected];
        weight.animate([x,x+19,x].map(v=>({transform:`translateX(${v}px)`})),{duration:360});
      }
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        get('rim').animate([{transform:'translateX(0)'},{transform:`translateX(${d<0?12:5}px) rotate(6deg)`},{transform:'translateX(0)'}],{duration:300,easing:'ease-out'});
      }
      if(!next.hidden)next.focus({preventScroll:true});
      else if(!r.canMove(-1))svg.focus({preventScroll:true});
    };
    button('in').onclick=()=>move(-1);
    button('out').onclick=()=>move(1);
    button('reset').onclick=reset;
    next.onclick=()=>{
      if(relay.finished)reset();
      else if(relay.pass()){race();draw(`You start at ${seconds(time(relay.wheel))}. A fresh wheel starts at 2.0 s.`);}
      svg.focus({preventScroll:true});
    };
    const select=(i:number)=>{
      relay.selected=i;
      draw(`Weight ${i+1} selected. ${relay.wheel[i]?'Move it one notch.':'Already at the hub. Choose another weight.'}`);
    };
    svg.onkeydown=e=>{
      if(!e.key.startsWith('Arrow')||!next.hidden)return;
      e.preventDefault();
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')select((relay.selected+(e.key==='ArrowLeft'?3:1))%4);
      else move(e.key==='ArrowUp'?-1:1);
    };
    const radius=(e:PointerEvent)=>{const b=svg.getBoundingClientRect();return Math.hypot(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2)};
    let start:number|undefined;
    svg.onpointerdown=e=>{
      const target=(e.target as Element).closest('[data-spoke]');
      if(!next.hidden||!target||!e.isPrimary)return;
      select(Number(target.getAttribute('data-spoke')));
      start=radius(e);svg.setPointerCapture(e.pointerId);
    };
    svg.onpointermove=e=>{
      if(start===undefined||!e.isPrimary)return;
      const x=21+19*relay.wheel[relay.selected];
      const offset=Math.max(-19,Math.min(19,radius(e)-start));
      spokes[relay.selected].querySelector('[data-weight]')!.setAttribute('transform',`translate(${Math.max(21,Math.min(78,x+offset))} 0)`);
    };
    svg.onpointerup=e=>{
      if(start===undefined||!e.isPrimary)return;
      const delta=radius(e)-start;start=undefined;
      select(relay.selected);if(Math.abs(delta)>8)move(delta>0?1:-1);
    };
    svg.onpointercancel=()=>{start=undefined;select(relay.selected)};
    reset();this.hidden=false;
  }
}
if(!customElements.get('journal-wheel'))customElements.define('journal-wheel',JournalWheel);
