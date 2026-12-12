import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
export function createGeminiService({apiKey,model='gemini-3.8-flash',clientFactory=key=>new GoogleGenAI({apiKey:key})}={}){
 let client;
 function gemini(){if(!apiKey)throw Object.assign(new Error('Gemini is not configured. Add GEMINI_API_KEY.'),{status:503});return client||=clientFactory(apiKey)}
 async function generate(prompt,{systemInstruction}={}){const request={model,input:prompt,store:false};if(systemInstruction)request.system_instruction=systemInstruction;const result=await gemini().interactions.create(request);const answer=result.output_text?.trim();if(!answer)throw Object.assign(new Error('Gemini returned an empty response'),{status:502});return answer}
 async function generatePdfDocument(buffer,prompt,{systemInstruction}={}){const request={model,store:false,input:[{type:'document',data:buffer.toString('base64'),mime_type:'application/pdf'},{type:'text',text:prompt}]};if(systemInstruction)request.system_instruction=systemInstruction;const result=await gemini().interactions.create(request);const answer=result.output_text?.trim();if(!answer)throw Object.assign(new Error('Gemini could not read text from this scanned PDF'),{status:422});return answer}
 async function embedContents(contents){if(!contents.length)return [];const result=await gemini().models.embedContent({model:'gemini-embedding-2',contents:contents.map(text=>({parts:[{text}]}))});const embeddings=(result.embeddings||[]).map(item=>item.values||[]);if(embeddings.length!==contents.length||embeddings.some(values=>!values.length))throw Object.assign(new Error('Gemini returned an incomplete embedding response'),{status:502});return embeddings}
 return {generate,generatePdfDocument,embedContents};
}
const service=createGeminiService({apiKey:env.GEMINI_API_KEY,model:env.GEMINI_MODEL});
export const {generate,generatePdfDocument,embedContents}=service;
export const embedDocuments=contents=>embedContents(contents.map(text=>`title: none | text: ${text}`));
export const embedQuestion=query=>embedContents([`task: question answering | query: ${query}`]).then(([embedding])=>embedding);
