import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import { env } from '../config/env.js';
import RevokedToken from '../models/RevokedToken.js';
export async function requireAuth(req,res,next){const token=req.headers.authorization?.replace(/^Bearer\s+/i,'');if(!token)return res.status(401).json({error:'Authentication required'});try{const claims=jwt.verify(token,env.JWT_SECRET);if(claims.purpose!=='access')return res.status(401).json({error:'Invalid session'});const tokenHash=createHash('sha256').update(token).digest('hex');if(await RevokedToken.exists({tokenHash}))return res.status(401).json({error:'Session has been signed out'});req.user=claims;req.authToken=token;next()}catch(error){if(error.name==='JsonWebTokenError'||error.name==='TokenExpiredError'||error.name==='NotBeforeError')return res.status(401).json({error:'Invalid or expired session'});next(error)}}
