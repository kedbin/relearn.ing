import {it,expect} from 'vitest';
import {Relay,time} from './model';
it('keeps improvements across turns and compares the same moves',()=>{
 const r=new Relay(); r.move(-1); r.move(-1); expect(r.move(-1)).toBe(false); r.pass();r.move(-1);
 expect([time(r.wheel),time(r.solo),r.best]).toEqual([17,19,18]);
 r.selected=0;expect(r.move(-1)).toBe(false);expect(r.tries).toBe(1);
});
it('ends after eight good moves, even before the fifth turn',()=>{
 const r=new Relay();for(let i=0;i<4;i++){r.move(-1);r.move(-1);r.pass()}
 expect([r.finished,time(r.wheel),r.best,r.marks]).toEqual([true,12,18,[1,2,3,4]]);
});
it('spends a try but rolls back slower settings and handles ties',()=>{
 for(const first of [1,-1] as const){const r=new Relay();r.move(first);r.move(1);
 for(let i=0;i<4;i++){r.pass();r.move(1);r.move(1)}
 expect(r.finished).toBe(true);expect(time(r.wheel)).toBe(r.best);expect(r.pass()).toBe(false)}
});
