import test from 'node:test';
import assert from 'node:assert/strict';
import {copeExcuses,createCopePicker} from '../lib/cope.js';
import {commandReply} from '../lib/commands.js';
test('exactly 100 unique excuses, shuffled without repeats within cycle',()=>{
 assert.equal(copeExcuses.length,100);
 assert.equal(new Set(copeExcuses).size,100);
 const pick=createCopePicker(()=>0.5);
 const replies=Array.from({length:100},()=>pick());
 assert.equal(new Set(replies).size,100);
 assert.notEqual(pick(),replies.at(-1));
 assert.ok(replies.every(t=>t.includes('Informe oficial de excusas')&&t.includes('Universidad de Copium')));
});
test('server command needs no client or player profile',async()=>{
 const text=await commandReply({command:'cope',groupId:'123@g.us'});
 assert.match(text,/Universidad de Copium/);
});
