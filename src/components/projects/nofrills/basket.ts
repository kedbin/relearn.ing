import { filterBasket, summarize } from './filter';

export const shrimp = '21636352_EA';
const pasta = '20315613002_EA';

export function plan(week: boolean, pantry: number) {
  const grams = week ? 600 : 500;
  const dry = week ? 800 : 400;
  const bags = Math.ceil(grams / 300);
  const boxes = Math.ceil(Math.max(0, dry - pantry) / 900);
  return {grams, dry, bags, boxes, extra: bags * 300 - grams, left: pantry + boxes * 900 - dry};
}

export function run(meal: ReturnType<typeof plan>, park: boolean, member: boolean, miss: boolean) {
  const storeId = park ? '202' : '101';
  const price = park ? 725 : 600;
  const tiles = [
    {productId:'101_EA',title:'Pacific white shrimp',packageSizing:'150 g',pricing:{price:375},sponsored:true},
    {productId:shrimp,title:'Pacific white shrimp',packageSizing:'300 g',pricing:park ?
      {price,memberOnlyPrice:525} : {price,wasPrice:750}},
    {productId:'303_EA',title:'Breaded shrimp',packageSizing:'450 g',pricing:{price:850}},
  ].filter(p=>!miss || p.productId!==shrimp);
  const products = tiles.map(t=>({
    sku:t.productId, name:t.title, size:t.packageSizing, sponsored:t.sponsored,
    cents:t.pricing.wasPrice ?? t.pricing.price,
    saleCents:t.pricing.wasPrice ? t.pricing.price : member ? t.pricing.memberOnlyPrice : undefined,
  }));
  const list = [{sku:shrimp,qty:meal.bags}];
  if(meal.boxes) list.push({sku:pasta,qty:meal.boxes});
  const rows = filterBasket([...products,{sku:pasta,name:'Spaghetti',size:'900 g',cents:park?225:200}],list);
  const total = summarize(rows);
  const item = rows[0];
  const context = {requested:storeId,storeVerified:false,stock:'unknown'};
  const texts = [
    JSON.stringify({...context,searchTerm:'shrimp',productTiles:tiles}),
    'Requested '+storeId+' · store and stock unverified · '+shrimp+' · '+
      (miss ? 'not seen' : '300 g · '+(park ? '$7.25 / $5.25 members' : '$6.00 was $7.50')),
    JSON.stringify({...context,...item,offer:miss?null:park?'member':'sale'}),
  ];
  return {storeId,tiles,rows,total,texts};
}
