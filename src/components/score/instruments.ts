const $ = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;

const melody=[0,0,2,0,5,4];
class PlayerRoll extends HTMLElement {
  private context?: AudioContext;
  private frame = 0;
  private bus?: GainNode;
  private position = -1;
  private matched = false;
  private get keys() { return this.querySelectorAll<HTMLButtonElement>('[data-key]'); }

  connectedCallback() {
    this.keys.forEach((key,i)=>key.onclick=()=>this.play(i));
    $(this,'[data-match]').onclick=()=>{
      this.matched=!this.matched;
      const button=$(this,'[data-match]');
      button.setAttribute('aria-pressed',String(this.matched));
      button.textContent=this.matched?'Return to G ↑':'Follow singer ↓';
      $(this,'[data-part]').textContent=this.matched?'● You · F':'● You · G';
      $(this,'[data-caption]').textContent=this.matched
        ? 'F · F · G · F · B♭ · A — same shape, two semitones lower. Now the two parts meet.'
        : 'G · G · A · G · C · B — you’re following the original plan again.';
      this.querySelectorAll('.peg').forEach(peg=>peg.setAttribute('cy',this.matched?'0':'-48'));
      this.play();
    };
    $(this,'[data-play]').onclick=()=>this.frame?this.stop():this.play();
    $(this,'[data-solo]').onclick=()=>this.play(-1,true);
    $(document,'article[data-entry="entry-075"] audio[data-audio]')?.addEventListener('play',this.stop);
  }
  disconnectedCallback() {
    this.stop();
    this.context?.close();
    this.context=undefined;
  }
  protected stop=()=>{
    cancelAnimationFrame(this.frame);
    this.frame=0;
    this.bus?.disconnect();
    $(this,'[data-needle]')?.setAttribute('opacity','0');
    const button=$(this,'[data-play]');
    if(button)button.textContent='▶ Hear both';
    this.keys.forEach(key=>key.removeAttribute('data-lit'));
    this.position=-1;
  };
  protected play(single=-1,solo=false) {
    this.stop();
    document.querySelectorAll<PlayerRoll>('player-roll,ear-check').forEach(other=>{if(other!==this)other.stop()});
    $<HTMLAudioElement>(document,'[data-entry="entry-075"] audio[data-audio]')?.pause();
    const ctx=this.context??=new AudioContext();
    void ctx.resume();
    const bus=this.bus=ctx.createGain();
    bus.connect(ctx.destination);
    const start=ctx.currentTime+.04;
    const pitches=melody, times=[0,.39,.53,1.06,1.59,2.12,3.58];
    const note=(pitch:number,i:number,singer:boolean)=>{
      const osc=ctx.createOscillator(), env=ctx.createGain(), t=start+times[i];
      const end=single>=0?t+.65:start+times[i+1];
      osc.type=singer?'sine':'triangle';
      osc.frequency.value=440*2**((pitch-4)/12);
      env.gain.setValueAtTime(0,t).linearRampToValueAtTime(.14,t+.012)
        .exponentialRampToValueAtTime(singer?.08:.016,end-.06).linearRampToValueAtTime(0,end);
      osc.connect(env).connect(bus);
      osc.start(t);osc.stop(end);
    };
    if(single>=0){
      note(single,0,false);
      this.keys[single].setAttribute('data-lit','');
      return;
    }
    pitches.forEach((v,i)=>{
      note(v,i,true);
      if(!solo) note(v+(this.matched?0:2),i,false);
    });
    if (this.localName==='ear-check')return;
    $(this,'[data-play]').textContent='■ Stop';
    const tick=()=>{
      const elapsed=ctx.currentTime-start;
      const i=times.filter(t=>t<=elapsed).length-1;
      if(i>=6) return this.stop();
      if(i>=0 && this.position!==i){
        this.position=i;
        const cursor=$(this,'[data-needle]');
        cursor.setAttribute('opacity','.65');
        cursor.setAttribute('transform','translate('+(116+i*73)+' 0)');
        this.keys.forEach((k,j)=>k.toggleAttribute('data-lit',j===pitches[i]+(solo||this.matched?0:2)));
      }
      this.frame=requestAnimationFrame(tick);
    };
    tick();
  }
}

class EarCheck extends PlayerRoll {
  connectedCallback(){
    const keys=this.querySelectorAll<HTMLButtonElement>('[data-key]');
    const trace=this.querySelectorAll('.trace span');
    const status=$(this,'[role=status]');
    const attempt:number[]=[];
    const display=()=>{
      trace.forEach((slot,i)=>slot.textContent=keys[attempt[i]]?.textContent??'·');
      const names=attempt.map(n=>keys[n].textContent).join(' · ');
      status.textContent=names?names+' — '+attempt.length+' of 6.':'Start on F.';
      if(attempt.length===6){
        const miss=attempt.findIndex((v,i)=>v!==melody[i]);
        status.textContent=names+' — '+(miss===-1?'You found the line without the roll. Try singing it starting higher.':
          'Listen again at note '+(miss+1)+'. Undo to go back, or start over.');
      }
    };
    keys.forEach((button,i)=>button.onclick=()=>{
      if(attempt.length===6)attempt.length=0;
      attempt.push(i);this.play(i);display();
    });
    this.onkeydown=event=>{
      if(!event.repeat && /^[1-8]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey){
        event.preventDefault();keys[+event.key-1].click();
      }
    };
    $(this,'[data-back]').onclick=()=>{attempt.pop();this.stop();display()};
    $(this,'[data-restart]').onclick=()=>{attempt.length=0;this.stop();display()};
    $(this,'[data-answer]').onclick=()=>{
      this.play(-1,true);
      status.textContent='F · F · G · F · B♭ · A. Try again when the sound fades.';
    };
    $(document,'[data-entry="entry-075"] audio[data-audio]')?.addEventListener('play',this.stop);
  }
}

class CoachSheet extends HTMLElement {
  connectedCallback(){
    const fields=Array.from(this.querySelectorAll('input'));
    const buttons=this.querySelectorAll('fieldset button');
    const area=$(this,'textarea') as HTMLTextAreaElement;
    const status=$(this,'[role=status]');
    let choice=0, edited=false;
    const build=()=>{
      const [self,scene,limit,cue,time]=fields.map(f=>f.value.trim()||'[ask me]');
      area.value=[
        'Coach me for one low-stakes practice session. I set the goal. I can veto or stop without explanation.',
        'I want to be someone who '+self+'. My North Star: '+scene+'. I won’t '+limit+'. Cue: '+cue+'. Total budget including planning: '+time+'.',
        'Ask what changed today. Clarify any missing terms. Treat constraints as hard limits. If a plan conflicts, stop and name the conflict. '+[
          'Ask me before suggesting a replacement.',
          'Offer one smaller safe alternative, or skip today.',
          'End the session without a make-up task.'
        ][choice],
        'Give ONE reversible task: when my cue occurs, do X until Y. Include a reason tied to my scene, the assumption most likely to be wrong, and a stop rule. No streaks or guilt. Don’t do the practice for me.',
        'Afterwards, ask what I can do unaided and whether I still want this. If the goal has changed, let me rewrite it. Keep each reply under 80 words.'
      ].join('\n\n');
      edited=false;
    };
    const change=()=>{
      if(!edited) build();
      status.textContent=edited?'Your manual edits are intact. Rebuild to replace them with the new settings.':'Instructions updated. Paste into your own chat when ready.';
    };
    area.oninput=()=>{edited=true;status.textContent='Manual edits are kept until you rebuild.'};
    fields.forEach(f=>f.oninput=change);
    buttons.forEach((button,i)=>button.addEventListener('click',()=>{
      choice=i;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      change();
    }));
    $(this,'[data-update]').onclick=()=>{build();change()};
    $(this,'[data-clear]').onclick=()=>{
      fields.forEach(f=>f.value='');change();fields[0].focus();
      $(this,'[data-clear]').textContent='Clear fields';
    };
    $(this,'[data-copy]').onclick=async()=>{
      try{await navigator.clipboard.writeText(area.value);status.textContent='Copied. Send your coach one change of circumstances to test it.'}
      catch{area.focus();area.select();status.textContent='Text selected. Use your device’s Copy command.'}
    };
    build();
  }
}

type Attempt={effort:number;minutes:number;skill:string;again:boolean};
class TrialLog extends HTMLElement {
  connectedCallback(){
    const key='entry075-pairs-v1';
    const fresh=()=>({
      order:Array.from({length:3},()=>Math.random()<.5?['Paper','Coach']:['Coach','Paper']).flat(),
      entries:Array<Attempt|null>(6).fill(null), test:''
    });
    let data=fresh(),day=0;
    const days=this.querySelectorAll<HTMLButtonElement>('.days button');
    const form=$(this,'form') as HTMLFormElement;
    const effort=$<HTMLSelectElement>(form,'select');
    const [minutes,skill,again]=form.querySelectorAll('input');
    const test=$<HTMLInputElement>(this,'.seventh input');
    const save=()=>{
      try{
        localStorage.setItem(key,JSON.stringify(data));
        $(this,'[data-store]').textContent='Saved only in this browser on this address. Download before changing devices.';
      }catch{$(this,'[data-store]').textContent='Storage unavailable. Download before leaving.'}
    };
    try{
      const raw=localStorage.getItem(key);
      if(raw)data=JSON.parse(raw);
    }catch{}
    test.value=data.test;
    test.oninput=()=>{data.test=test.value;save()};
    const show=(n:number)=>{
      day=n;
      days.forEach((button,i)=>{
        $(button,'b').textContent=data.order[i];
        button.setAttribute('aria-pressed',String(n===i));
        $(button,'i').textContent=data.entries[i]?.effort.toString()??'·';
      });
      const entry=data.entries[n];
      effort.value=entry?.effort.toString()??'';
      minutes.value=entry?.minutes.toString()??'';
      skill.value=entry?.skill??'';
      again.checked=!!entry?.again;
      $(form,'button').textContent=entry?'Update evening':'Log evening';
      const count=data.entries.filter(Boolean).length;
      $(this,'[data-count]').textContent=count+' of 6';
      $(this,'[role=status]').textContent=count?['Paper','Coach'].map(name=>{
        const rows=data.entries.filter((a,i):a is Attempt=>!!a&&data.order[i]===name);
        const mean=(k:'effort'|'minutes')=>(rows.reduce((s,a)=>s+a[k],0)/rows.length).toFixed(1);
        return name+(!rows.length?' · no entries yet':': mean effort '+mean('effort')+'/5, '+mean('minutes')+' min · would repeat '+rows.filter(r=>r.again).length+'/'+rows.length);
      }).join('\n'):'Compare effort and time here as you log. Lower effort alone isn’t a win.';
    };
    days.forEach((button,i)=>button.onclick=()=>show(i));
    form.onsubmit=e=>{
      e.preventDefault();
      data.entries[day]={effort:+effort.value,minutes:+minutes.value,skill:skill.value,again:again.checked};
      save();show(day);
    };
    $(this,'[data-save]').onclick=()=>{
      const lines=data.order.map((name,i)=>{
        const a=data.entries[i];
        return (i+1)+' / '+name+' — '+(a?'start '+a.effort+'/5, '+a.minutes+' min, repeat: '+(a.again?'yes':'no')+'; unaided: '+a.skill:'start __/5, __ min, repeat? __; unaided: __');
      });
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([[...lines,'7 / Surprise: '+data.test].join('\n')],{type:'text/plain'}));
      link.download='six-evenings.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
    };
    $(this,'[data-reset]').onclick=()=>{
      if(!confirm('Erase all seven evenings and deal a new order?'))return;
      data=fresh();test.value='';save();show(0);
    };
    show(Math.max(0,data.entries.indexOf(null)));save();
  }
}

customElements.define('player-roll',PlayerRoll);
customElements.define('ear-check',EarCheck);
customElements.define('coach-sheet',CoachSheet);
customElements.define('trial-log',TrialLog);
