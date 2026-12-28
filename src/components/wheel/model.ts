// Times in tenths of a second. An illustrative rule, not rolling physics.
export const fresh = () => [2,2,2,2];
export const time = (wheel:number[]) => 12 + wheel.reduce((x,y)=>x+y,0);
export const seconds = (t:number) => `${(t/10).toFixed(1)} s`;
export class Relay {
  wheel = fresh();
  solo = fresh();
  best = 20;
  turn = 1;
  tries = 0;
  selected = 0;
  marks = [0,0,0,0];
  get finished(){ return time(this.wheel)===12 || (this.tries===2 && this.turn===5); }
  get canPass(){ return this.tries===2 && !this.finished; }
  canMove(d:1|-1){
    const v = this.wheel[this.selected]+d;
    return !this.finished && !this.canPass && v>=0 && v<=3;
  }
  move(d:1|-1){
    if(!this.canMove(d)) return false;
    this.tries++;
    // Both competitors reject slower trials. Each person plays the same
    // two moves against a fresh wheel as well as the one passed to them.
    if(d===-1){
      this.wheel[this.selected]--;
      this.solo[this.selected]--;
      this.marks[this.selected]=this.turn;
      this.best=Math.min(this.best,time(this.solo));
    }
    return true;
  }
  pass(){
    if(!this.canPass) return false;
    this.solo=fresh(); this.tries=0; this.turn++;
    this.selected=this.wheel.findIndex(v=>v===Math.max(...this.wheel));
    return true;
  }
}
