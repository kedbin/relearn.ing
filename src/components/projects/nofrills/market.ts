import { bytes } from './filter';
import { plan, run, shrimp } from './basket';

const money = (cents:number) => '$'+(cents/100).toFixed(2);

function setup() {
  const root = document.querySelector('#meal-plan')?.parentElement;
  if (!root || root.dataset.marketReady) return;
  root.dataset.marketReady = 'true';
  const one = <T extends HTMLElement = HTMLElement>(key:string) => root.querySelector<T>('[data-'+key+']')!;
  const all = <T extends HTMLElement>(key:string) => [...root.querySelectorAll<T>('[data-'+key+']')];
  const shops = all<HTMLSelectElement>('shop');
  const packs = all<HTMLButtonElement>('bag');
  const meter = all<HTMLButtonElement>('text');
  const checks = all<HTMLInputElement>('human');
  const checked = (key:string) => one<HTMLInputElement>(key).checked;
  const select = (key:string) => one<HTMLSelectElement>(key);
  let chosen = 0, sample = 2;
  const progress = () => {
    const n = checks.filter(c=>c.checked).length;
    one('consent').textContent = n===3 ?
      'Review complete here. You still decide whether to order on the store’s site. No cart was changed.' :
      n+' of 3 reviewed. These checks never authorise a purchase.';
  };
  const update = () => {
    const meal = plan(select('plan').selectedIndex===1, Number(select('pantry').value));
    const park = shops[0].selectedIndex===1;
    const miss = checked('miss');
    const {storeId,tiles,rows,total,texts} = run(meal,park,checked('member'),miss);
    one('calc').textContent = [
      'Shrimp · '+meal.grams+' g → '+meal.bags+' × 300 g · '+meal.extra+' g left',
      'Pasta · '+meal.dry+' g → '+meal.boxes+' × 900 g · '+meal.left+' g left',
    ].join('\n');
    one('query').textContent = 'search-bar=shrimp  ·  storeId='+storeId;
    if(miss && chosen===1) chosen=0;
    packs.forEach((btn,i)=>{
      const tile = tiles.find(t=>t.packageSizing===['150 g','300 g','450 g'][i]);
      btn.disabled = !tile;
      btn.setAttribute('aria-pressed',String(chosen===i));
      btn.querySelector('b')!.textContent = tile ? money(tile.pricing.price) : '—';
      btn.querySelector('small')!.textContent = !tile ? 'Not seen' : ['Ad',park?'Member deal':'Sale','Breaded'][i];
    });
    const tile = tiles.find(t=>t.packageSizing===['150 g','300 g','450 g'][chosen])!;
    one('tile').textContent = JSON.stringify(tile,null,2);
    one('match').textContent = (miss ? 'No exact result. Flag the shrimp for review. Never borrow the other store’s price.' :
      tile.productId===shrimp ? 'Exact match. Two bags cover the recipe. '+(park?'$5.25 each for members; otherwise $7.25.':'$6 each, down from $7.50.') :
      chosen===0 ? 'Half the size, and sponsored. Two bags would give you only 300 g.' : 'Different SKU. A breaded product changes the ingredients.')+
      ' Prices shown in JSON are CAD cents.';
    const searches = Number(select('batch').value);
    one('work').textContent = 'Page reader → '+searches+' page load'+(searches===1?'':'s')+
      '\nData reader → 1 page + '+searches+' JSON read'+(searches===1?'':'s');
    const counts = texts.map(bytes);
    meter.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===sample));
      button.querySelector('b')!.textContent = counts[i]+' B';
      button.querySelector('i')!.style.width = 100*counts[i]/Math.max(...counts)+'%';
    });
    one('sample').textContent = texts[sample];
    one('cost').textContent = [
      'The model has to sort through every result, including ads. The list size above doesn’t change this single example.',
      'Read only the matching card from the rendered page. Short, but tied to the layout.',
      'Match locally. Keep quantity, unit price in cents and the limits of the evidence.',
    ][sample];
    const fee = Number(select('fee').value);
    const details = rows.map((row,i) => (i?'Spaghetti':'Shrimp')+' × '+row.qty+'   '+
      (row.unitCents===null?'Check manually':money(row.qty*row.unitCents)+(row.deal?' · '+(park?'member':'sale'):'')));
    one('review').textContent = [
      ...details, ...(meal.boxes?[]:['Spaghetti · use pantry']),
      (total.missing?'Partial':'Estimate')+'   '+money(total.subtotal)+' + '+money(fee)+' fee = '+money(total.subtotal+fee),
      'Store '+storeId+' requested · not verified',
      'Stock unknown · confirm before ordering',
    ].join('\n');
    const other = run(meal,!park,checked('member'),false);
    const difference = total.subtotal - other.total.subtotal;
    one('compare').textContent = total.missing ? 'No comparison: the shrimp price is missing. Restore the bag in Search to compare stores.' :
      (park?'Park':'Mill')+' is '+money(Math.abs(difference))+(difference>0?' more':' less')+
      ' than '+(park?'Mill':'Park')+' before fees. '+(checked('member')?'Park’s offer is included.':'Try Park’s member offer.');
    one<HTMLInputElement>('member').disabled = miss;
    progress();
  };
  shops.forEach(shop=>shop.onchange=()=>{
    shops.forEach(other=>other.selectedIndex=shop.selectedIndex);
    one<HTMLInputElement>('miss').checked=false;
  });
  for (const input of root.querySelectorAll<HTMLInputElement|HTMLSelectElement>('.market input, .market select')) {
    input.addEventListener('change',()=>{
      if(input.hasAttribute('data-human')) return progress();
      if(!input.hasAttribute('data-batch')) checks.forEach(c=>c.checked=false);
      update();
    });
  }
  packs.forEach((btn,i)=>btn.onclick=()=>{chosen=i;update();});
  meter.forEach((btn,i)=>btn.onclick=()=>{sample=i;update();});
  update();
}
setup();
document.addEventListener('astro:page-load',setup);
