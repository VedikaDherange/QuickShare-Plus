import mongoose from 'mongoose';
const schema=new mongoose.Schema({file:{type:mongoose.Schema.Types.ObjectId,ref:'File',required:true},owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},tokenHash:{type:String,required:true,unique:true},expiresAt:{type:Date,required:true},revokedAt:{type:Date,default:null},passwordHash:{type:String,default:null}}, {timestamps:true});
export default mongoose.model('Share',schema);
