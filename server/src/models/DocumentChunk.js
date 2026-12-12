import mongoose from 'mongoose';
const schema=new mongoose.Schema({owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},file:{type:mongoose.Schema.Types.ObjectId,ref:'File',required:true,index:true},chunkIndex:{type:Number,required:true},embedding:{type:[Number],required:true},model:{type:String,required:true,default:'gemini-embedding-2'},indexedAt:{type:Date,default:Date.now}}, {timestamps:true});
schema.index({file:1,chunkIndex:1},{unique:true});
export default mongoose.model('DocumentChunk',schema);
