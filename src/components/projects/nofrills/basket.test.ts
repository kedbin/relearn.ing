import { expect, it } from 'vitest';
import { plan, run, shrimp } from './basket';

it('rounds each package up only after combining meals and subtracting pantry stock', () => {
  expect(plan(true,0)).toEqual({grams:600,dry:800,bags:2,boxes:1,extra:0,left:100});
  expect(plan(false,400)).toMatchObject({bags:2,boxes:0,extra:100,left:0});
  expect(plan(true,400)).toMatchObject({boxes:1,left:500});
  expect(plan(true,800)).toMatchObject({boxes:0,left:0});
});

it('compares the same list at two shops without applying membership universally', () => {
  const meal = plan(true,0);
  expect(run(meal,false,true,false).total.subtotal).toBe(1400);
  expect(run(meal,true,false,false).total.subtotal).toBe(1675);
  const eligible = run(meal,true,true,false);
  expect(eligible.total.subtotal).toBe(1275);
  expect(JSON.parse(eligible.texts[2])).toMatchObject({
    requested:'202', sku:shrimp, qty:2, unitCents:525, stock:'unknown', storeVerified:false,
  });
});

it('marks a missing bag unresolved instead of buying a smaller or breaded alternative', () => {
  const result = run(plan(true,0),true,true,true);
  expect(result.total).toEqual({subtotal:225,missing:1});
  expect(JSON.parse(result.texts[2]).unitCents).toBeNull();
});
