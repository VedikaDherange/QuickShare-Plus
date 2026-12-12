import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
let client;
function s3(){if(!env.S3_BUCKET)throw new Error('S3_BUCKET is not configured');return client ||= new S3Client({region:env.AWS_REGION})}
export async function putObject(key,body){await s3().send(new PutObjectCommand({Bucket:env.S3_BUCKET,Key:key,Body:body,ServerSideEncryption:'AES256',ContentType:'application/octet-stream'}))}
export async function getObject(key){const response=await s3().send(new GetObjectCommand({Bucket:env.S3_BUCKET,Key:key}));return Buffer.concat(await response.Body.toArray())}
export async function deleteObject(key){await s3().send(new DeleteObjectCommand({Bucket:env.S3_BUCKET,Key:key}))}
