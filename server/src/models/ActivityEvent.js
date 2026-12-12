import mongoose from 'mongoose';
const schema=new mongoose.Schema({owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},action:{type:String,enum:['upload','download','share','revoke_share','rename','move','delete','restore','permanent_delete','ai_process','login','failed_login','failed_otp'],required:true},fileId:{type:mongoose.Schema.Types.ObjectId,ref:'File',default:null},size:{type:Number,default:0},hour:{type:Number,required:true},createdAt:{type:Date,default:Date.now,index:true}}, {versionKey:false});
schema.index({owner:1,createdAt:-1});
export default mongoose.model('ActivityEvent',schema);
