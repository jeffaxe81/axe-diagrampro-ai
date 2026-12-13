import {describe,it,expect} from 'vitest';
import {History} from './history';
describe('histórico',()=>{it('restaura e refaz',()=>{const h=new History<number>();h.record(1);expect(h.undo(2)).toBe(1);expect(h.redo(1)).toBe(2)});it('invalida redo após nova edição',()=>{const h=new History<number>();h.record(1);h.undo(2);h.record(3);expect(h.redo(4)).toBeUndefined()})});

describe('integridade do histórico',()=>{
 it('isola snapshots de alterações posteriores',()=>{const h=new History<{label:string}>();const original={label:'A'};h.record(original);original.label='B';expect(h.undo(original)).toEqual({label:'A'});original.label='C';expect(h.redo({label:'A'})).toEqual({label:'B'})});
 it('limita o histórico a 100 registros',()=>{const h=new History<number>();for(let i=0;i<101;i++)h.record(i);let current=101;for(let i=100;i>=1;i--){const previous=h.undo(current);expect(previous).toBe(i);current=previous!}expect(h.undo(current)).toBeUndefined()});
 it('limpa ambos os históricos',()=>{const h=new History<number>();h.record(1);h.record(2);h.undo(3);h.clear();expect(h.canUndo).toBe(false);expect(h.canRedo).toBe(false)});
});
