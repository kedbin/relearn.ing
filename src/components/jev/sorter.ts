import { decide, destinations, durations, examples, raceProgress } from './policy';
import type { createDesk } from './stage';

class MailSorter extends HTMLElement {
  cleanup?: () => void;
  connectedCallback() {
    this.cleanup?.();
    const one = (s: string) => this.querySelector<HTMLElement>(s)!;
    const all = (s: string) => Array.from(this.querySelectorAll<HTMLElement>(s));
    const desk = one('.desk');
    const labels = all('.port');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let scene: ReturnType<typeof createDesk> | undefined;
    const clocks = all('.clock');
    let index = 0, veto = true, active = 0;
    let pending = false;
    let visible = false, dirty = true, disposed = false, loading = false;
    let frame = 0;
    function paint(animate = false) {
      cancelAnimationFrame(frame);
      pending ||= animate;
      if (!visible || document.hidden || !scene) return;
      if (dirty) { scene.build(active); dirty = false; }
      const instant = !pending;
      pending = false;
      let start: number | undefined;
      function draw(now: number) {
        start ??= now;
        const progress = raceProgress(now-start, instant || motion.matches);
        scene?.render(active,progress);
        clocks.forEach((clock,i) => {
          const ms = Math.floor(progress[i]*durations[i]);
          clock.textContent = ms.toLocaleString('en-US')+' ms';
          clock.classList.toggle('done', progress[i] === 1);
        });
        if (progress[0] < 1) frame = requestAnimationFrame(draw);
      }
      if (instant || motion.matches) draw(performance.now());
      else frame = requestAnimationFrame(draw);
    }
    function rebuild() { dirty = true; paint(); }
    async function show() {
      if (!visible || document.hidden || loading || disposed) return;
      if (!scene) {
        loading = true;
        try {
          const module = await import('./stage');
          if (disposed) return;
          const canvas = document.createElement('canvas');
          if (!canvas.getContext('webgl2', {alpha:true, antialias:true, powerPreference:'low-power'})) throw Error('WebGL unavailable');
          scene = module.createDesk(desk, labels, canvas);
        } catch {
          desk.hidden = true;
          one('.race-head').hidden = true;
        }
        finally { loading = false; }
      }
      paint();
    }
    const abort = new AbortController();
    const options = { signal: abort.signal };
    function group(selector:string, choose:(i:number)=>void) {
      const buttons = all(selector+' button');
      buttons.forEach((button,i) => button.addEventListener('click',()=> {
        buttons.forEach((b,j)=> b.setAttribute('aria-pressed',String(i===j)));
        choose(i);
      },options));
    }
    function update(animate = true) {
      const item = examples[index];
      const result = decide(index,veto);
      dirty ||= active !== result.port;
      active = result.port;
      one('.request').textContent = '“'+item.prompt+'”';
      labels[3].textContent = labels[7].textContent = veto ? destinations[3] : 'Cleanup review';
      one('.answer b').textContent = labels[active].textContent+' →';
      one('.answer span').textContent = result.reason;
      all('.measure').forEach((row,i) => {
        const value = i ? item.owns : item.match;
        const bypass = i && (!veto || index===2);
        row.querySelector('span')!.textContent = index===3 ? (i?'Audio note':'Neighbour') : (i?'Ownership':'Audio rank');
        row.querySelector('b')!.textContent = value===null ? (i?'Missing':'Done') : bypass ? 'Off' : value+'%';
        const rail = row.nextElementSibling!;
        rail.classList.toggle('off',Boolean(bypass || value===null));
        rail.classList.toggle('veto',Boolean(i && !bypass && value!==null));
        rail.querySelector('i')!.style.width = (value===null ? (i?0:100) : bypass?0:value)+'%';
      });
      paint(animate);
    }
    group('.choices',i=> { index=i; update(); });
    group('.rules',i=> { veto=Boolean(i); update(); });
    one('.replay').addEventListener('click',()=>paint(true),options);
    update(false);
    one('[data-static]').hidden = true;
    one('[data-controls]').hidden = false;
    const view = new IntersectionObserver(([entry])=> {
      visible = entry.isIntersecting;
      if (visible) void show(); else cancelAnimationFrame(frame);
    });
    view.observe(this);
    const resize = new ResizeObserver(rebuild);
    resize.observe(desk);
    const theme = new MutationObserver(rebuild);
    theme.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',()=> {
      if (document.hidden) cancelAnimationFrame(frame); else void show();
    },options);
    this.cleanup = () => {
      disposed = true;
      abort.abort();
      view.disconnect(); resize.disconnect(); theme.disconnect();
      cancelAnimationFrame(frame);
      scene?.dispose();
    };
  }
  disconnectedCallback() { this.cleanup?.(); }
}
if (!customElements.get('mail-sorter')) customElements.define('mail-sorter',MailSorter);
