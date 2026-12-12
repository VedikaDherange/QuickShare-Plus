import mongoose from 'mongoose';

const schema=new mongoose.Schema({tokenHash:{type:String,required:true,unique:true},expiresAt:{type:Date,required:true,expires:0}}, {versionKey:false});
export default mongoose.model('RevokedToken',schema);
