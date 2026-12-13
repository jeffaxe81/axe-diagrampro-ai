import {describe,it,expect} from 'vitest';
import {History} from './history';
describe('histórico',()=>{it('restaura e refaz',()=>{const h=new History<number>();h.record(1);expect(h.undo(2)).toBe(1);expect(h.redo(1)).toBe(2)});it('invalida redo após nova edição',()=>{const h=new History<number>();h.record(1);h.undo(2);h.record(3);expect(h.redo(4)).toBeUndefined()})});
