import mongoose from 'mongoose';
const schema = new mongoose.Schema({ email:{type:String,required:true,index:true}, purpose:{type:String,enum:['register','login','reset'],required:true}, codeHash:{type:String,required:true}, userId:{type:mongoose.Schema.Types.ObjectId,ref:'User'}, attempts:{type:Number,default:0}, expiresAt:{type:Date,required:true,expires:0} },{timestamps:true});
export default mongoose.model('Otp',schema);
