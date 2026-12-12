import { useState } from 'react';
import { Check, LockKeyhole, ShieldCheck } from 'lucide-react';
import api from './api.js';

export default function AuthPage({onAuthenticated}) {
 const [mode,setMode]=useState('login');
 const [step,setStep]=useState('form');
 const [form,setForm]=useState({name:'',email:'',password:'',confirm:'',code:'',termsAccepted:false});
 const [resetToken,setResetToken]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [success,setSuccess]=useState(false);
 const update=e=>setForm(old=>({...old,[e.target.name]:e.target.type==='checkbox'?e.target.checked:e.target.value}));
 const strength=()=>{const p=form.password||'';const score=[p.length>=10,/[A-Z]/.test(p),/[a-z]/.test(p),/\d/.test(p),/[^A-Za-z0-9]/.test(p)].filter(Boolean).length;return {score,label:score<3?'Add length and character variety':score<4?'Fair':score<5?'Good':'Strong'}};
 async function submit(e){e.preventDefault();setBusy(true);setMessage('');setSuccess(false);try{
  if(step==='code'){const purpose=mode==='register'?'register':mode==='forgot'?'reset':'login';const {data}=await api.post('/auth/verify-otp',{email:form.email,code:form.code,purpose});if(mode==='forgot'){setResetToken(data.resetToken);setStep('new-password');setMessage('Code verified. Choose a new password.');setSuccess(true);return}localStorage.setItem('qsp_token',data.token);onAuthenticated(data.user);return}
  if(step==='new-password'){if(form.password!==form.confirm)throw new Error('Your passwords do not match.');await api.post('/auth/reset-password',{token:resetToken,password:form.password});setMode('login');setStep('form');setForm(old=>({...old,password:'',confirm:'',code:''}));setMessage('Password updated. Sign in with your new password.');setSuccess(true);return}
  if(mode==='forgot'){await api.post('/auth/forgot-password',{email:form.email});setStep('code');setMessage('If an account exists, a verification code has been sent.');setSuccess(true);return}
  if(mode==='register'){if(form.password!==form.confirm)throw new Error('Your passwords do not match.');if(!form.termsAccepted)throw new Error('Please accept the terms and privacy policy to create an account.');}
  const {data}=await api.post(`/auth/${mode}`,form);setStep('code');setMessage(data.message||'Check your email for a verification code.');setSuccess(true);
 }catch(e){setMessage(e.response?.data?.error||e.message||'We couldn’t complete that request.')}finally{setBusy(false)}}
 async function resend(){try{setBusy(true);const purpose=mode==='register'?'register':mode==='forgot'?'reset':'login';const {data}=await api.post('/auth/resend-otp',{email:form.email,purpose});setMessage(data.message||'If the request can be completed, a new code has been sent.');setSuccess(true)}catch(e){setSuccess(false);setMessage(e.response?.data?.error||'Could not resend the code.')}finally{setBusy(false)}}
 function switchMode(next){setMode(next);setStep('form');setMessage('');setSuccess(false)}
 const title=step==='code'?'Check your inbox':step==='new-password'?'Choose a new password':mode==='forgot'?'Reset your password':mode==='login'?'Sign in to your vault':'Create your vault';
 const subtitle=step==='code'?`Enter the 6-digit code sent to ${form.email}.`:step==='new-password'?'Use a strong password you haven’t used before.':mode==='forgot'?'We’ll send a verification code if that email belongs to an account.':mode==='login'?'Pick up where you left off.':'A safer home for your important files.';
 return <main className="auth-shell"><section className="auth-art"><a className="auth-brand" href="/"><span className="auth-logo"><ShieldCheck size={19}/></span>QuickShare<span>+</span></a><div className="auth-copy"><span className="auth-eyebrow">PRIVATE BY DESIGN</span><h1>Share with<br/>confidence.</h1><p>Your files are encrypted before they’re stored, so your work stays yours.</p><div className="auth-trust"><span><Check size={15}/> AES-256-GCM encrypted storage</span><span><Check size={15}/> Expiring share links</span><span><Check size={15}/> Full ownership control</span></div></div><div className="auth-art-glow"/><div className="auth-art-grid"/></section><section className="auth-panel"><div className="auth-card"><div className="auth-heading"><span className="auth-eyebrow dark">{step==='code'?'SECURITY CHECK':mode==='login'?'WELCOME BACK!':'GET STARTED'}</span><h2>{title}</h2><p>{subtitle}</p></div><form onSubmit={submit}>
  {step==='code'&&<label className="auth-label">Verification code<input autoFocus name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" required value={form.code} onChange={update} placeholder="000000"/></label>}
  {step==='form'&&mode==='register'&&<label className="auth-label">Full name<input name="name" required value={form.name} onChange={update} placeholder="Your name" maxLength="100"/></label>}
  {(step==='form'||mode==='forgot'&&step==='form')&&<label className="auth-label">Email address<input name="email" type="email" required value={form.email} onChange={update} placeholder="you@example.com" autoComplete="email"/></label>}
  {step==='form'&&mode!=='forgot'&&<><label className="auth-label">Password<input name="password" type="password" minLength="10" required value={form.password} onChange={update} placeholder="At least 10 characters" autoComplete={mode==='login'?'current-password':'new-password'}/>{mode==='register'&&<span className="password-strength">{strength().label}</span>}</label>{mode==='register'&&<><label className="auth-label">Confirm password<input name="confirm" type="password" minLength="10" required value={form.confirm} onChange={update} placeholder="Enter your password again"/></label><label className="terms-check"><input type="checkbox" name="termsAccepted" checked={form.termsAccepted} onChange={update} required/><span>I agree to the <a href="/terms.html" target="_blank" rel="noreferrer">terms</a> and <a href="/privacy.html" target="_blank" rel="noreferrer">privacy policy</a>.</span></label></>}</>}
  {step==='new-password'&&<><label className="auth-label">New password<input name="password" type="password" minLength="10" required value={form.password} onChange={update} placeholder="At least 10 characters" autoComplete="new-password"/></label><label className="auth-label">Confirm new password<input name="confirm" type="password" minLength="10" required value={form.confirm} onChange={update} placeholder="Enter it again"/></label></>}
  {message&&<div className={`auth-message ${success?'success':''}`}>{message}</div>}
  <button className="auth-submit" disabled={busy}>{busy?'Please wait…':step==='code'?'Verify code':step==='new-password'?'Update password':mode==='forgot'?'Send verification code':mode==='login'?'Continue securely':'Create account'}</button>
 </form>
 {step==='code'&&<div className="auth-secondary-actions"><button className="auth-switch" onClick={resend} disabled={busy}>Resend code</button><button className="auth-switch" onClick={()=>{setStep('form');setMessage('')}}>Back</button></div>}
 {step==='form'&&mode==='login'&&<button className="forgot-link" onClick={()=>switchMode('forgot')}>Forgot password?</button>}
 {step==='form'&&mode!=='forgot'&&<p className="auth-switch-line">{mode==='login'?'New to QuickShare+?':'Already have an account?'} <button className="auth-switch" onClick={()=>switchMode(mode==='login'?'register':'login')}>{mode==='login'?'Create an account':'Sign in'}</button></p>}
 {mode==='forgot'&&step!=='new-password'&&<button className="auth-switch" onClick={()=>switchMode('login')}>Back to sign in</button>}
 {step==='new-password'&&<button className="auth-switch" onClick={()=>switchMode('login')}>Cancel password reset</button>}
 <div className="auth-footnote"><LockKeyhole size={13}/> Protected with secure encryption</div></div><div className="auth-panel-footer">© 2026 QuickShare+ <span><a href="/terms.html">Terms</a>&nbsp; · &nbsp;<a href="/privacy.html">Privacy</a></span></div></section></main>;
}
