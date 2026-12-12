import mongoose from 'mongoose';
const userSchema = new mongoose.Schema({ name:{type:String,required:true,trim:true,maxlength:100}, email:{type:String,required:true,unique:true,lowercase:true,trim:true,index:true}, passwordHash:{type:String,required:true}, emailVerified:{type:Boolean,default:false}, storageLimit:{type:Number,default:5*1024**3} },{timestamps:true});
export default mongoose.model('User',userSchema);
