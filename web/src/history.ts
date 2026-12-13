export class History<T> {
 private past:T[]=[]; private future:T[]=[];
 record(value:T){this.past.push(structuredClone(value));if(this.past.length>100)this.past.shift();this.future=[]}
 undo(current:T):T|undefined{const value=this.past.pop();if(value!==undefined)this.future.push(structuredClone(current));return value}
 redo(current:T):T|undefined{const value=this.future.pop();if(value!==undefined)this.past.push(structuredClone(current));return value}
}
