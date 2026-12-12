import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiService } from '../src/services/ai.js';

test('Gemini service reports missing configuration instead of fabricating output',async()=>{
 const service=createGeminiService({apiKey:''});
 await assert.rejects(()=>service.generate('Question'),error=>error.status===503&&/GEMINI_API_KEY/.test(error.message));
 await assert.rejects(()=>service.embedContents(['document']),error=>error.status===503);
});

test('Gemini service uses Interactions API and requests non-stored answers',async()=>{
 const calls=[];const service=createGeminiService({apiKey:'unit-test-key',model:'test-model',clientFactory:()=>({interactions:{create:async input=>{calls.push(input);return {output_text:'  Grounded answer  '}}},models:{embedContent:async()=>({embeddings:[]})}})});
 assert.equal(await service.generate('Summarize the selected file.'),'Grounded answer');
 assert.deepEqual(calls,[{model:'test-model',input:'Summarize the selected file.',store:false}]);
});

test('Gemini Embedding 2 receives independent content objects for each chunk',async()=>{
 let request;const service=createGeminiService({apiKey:'unit-test-key',clientFactory:()=>({interactions:{create:async()=>({output_text:'ok'})},models:{embedContent:async input=>{request=input;return {embeddings:[{values:[1,0]},{values:[0,1]}]}}}})});
 assert.deepEqual(await service.embedContents(['first chunk','second chunk']),[[1,0],[0,1]]);
 assert.deepEqual(request.contents,[{parts:[{text:'first chunk'}]},{parts:[{text:'second chunk'}]}]);
});

test('Gemini service rejects empty and incomplete provider responses',async()=>{
 const empty=createGeminiService({apiKey:'test',clientFactory:()=>({interactions:{create:async()=>({output_text:'  '})},models:{embedContent:async()=>({embeddings:[]})}})});
 await assert.rejects(()=>empty.generate('prompt'),error=>error.status===502);
 await assert.rejects(()=>empty.embedContents(['one']),error=>error.status===502);
});
