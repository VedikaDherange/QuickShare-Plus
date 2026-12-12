import mongoose from 'mongoose';
const schema=new mongoose.Schema({owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},name:{type:String,required:true,trim:true,maxlength:100},parent:{type:mongoose.Schema.Types.ObjectId,ref:'Folder',default:null},deletedAt:{type:Date,default:null}}, {timestamps:true});
schema.index({owner:1,parent:1,name:1},{unique:true,partialFilterExpression:{deletedAt:null}});
export default mongoose.model('Folder',schema);
