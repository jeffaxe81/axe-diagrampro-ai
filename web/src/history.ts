export class History<T> {
 private past:T[]=[]; private future:T[]=[];
 get canUndo(){return this.past.length>0}
 get canRedo(){return this.future.length>0}
 clear(){this.past=[];this.future=[]}
 record(value:T){const snapshot=structuredClone(value);this.past.push(snapshot);if(this.past.length>100)this.past.shift();this.future=[]}
 undo(current:T):T|undefined{if(!this.past.length)return undefined;const snapshot=structuredClone(current);const value=this.past.pop();this.future.push(snapshot);return value}
 redo(current:T):T|undefined{if(!this.future.length)return undefined;const snapshot=structuredClone(current);const value=this.future.pop();this.past.push(snapshot);return value}
}
