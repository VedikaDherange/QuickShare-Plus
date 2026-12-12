import { randomBytes, createCipheriv, createDecipheriv, createHash } from 'node:crypto';
import { env } from '../config/env.js';
function key(){if(!env.AES_KEY_HEX)throw new Error('AES_KEY_HEX must be configured to store files');return Buffer.from(env.AES_KEY_HEX,'hex')}
export function encrypt(buffer){const nonce=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',key(),nonce);const ciphertext=Buffer.concat([cipher.update(buffer),cipher.final()]);return {ciphertext,nonce:nonce.toString('base64'),tag:cipher.getAuthTag().toString('base64'),checksum:createHash('sha256').update(buffer).digest('hex')}}
export function decrypt(ciphertext,nonce,tag){const decipher=createDecipheriv('aes-256-gcm',key(),Buffer.from(nonce,'base64'));decipher.setAuthTag(Buffer.from(tag,'base64'));return Buffer.concat([decipher.update(ciphertext),decipher.final()])}
