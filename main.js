// Generated baseline; desktop-only.
const {Plugin,ItemView,PluginSettingTab,Setting,Modal,Notice,FileSystemAdapter}=require('obsidian');
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');
const {createHash,randomBytes}=require('node:crypto');const {spawn}=require('node:child_process');
const {Rex,rows,recordId,safeId,authorize,startBridge}=(()=>{const {spawn}=require('node:child_process');
const http=require('node:http');
const {timingSafeEqual}=require('node:crypto');
function rows(value,key){
  const a=Array.isArray(value)?value:value?.[key];
  if(!Array.isArray(a)) throw new Error(`Unsupported Rex JSON: expected array or {${key}: []}; run diagnostics.`);
  return a.map(x=>{if(!x||typeof x.id!=='string'||!x.id||x.id.startsWith('-'))throw new Error('Unsupported Rex record ID');return x;});
}
function recordId(x){ const id=x?.session_id||x?.session?.id||x?.id; if(typeof id!=='string'||!id||id.startsWith('-'))throw new Error('Unsupported new-session JSON; inspect Rex manually before retrying.');return id; }
function safeId(id){if(typeof id!=='string'||!id||id.startsWith('-')||/[\x00-\x20]/.test(id))throw new Error('Invalid resource ID');return id;}
function authorize(session,owned){safeId(session);if(!owned.includes(session))throw new Error('Session not enrolled in this vault instance');return session;}
class Rex {
  constructor(config,cwd){this.config={...config};this.cwd=cwd;this.children=new Set();this.closed=false;this.active=0;}
  call(args,{json=false,input,timeout=15000}={}){
    if(this.closed)return Promise.reject(new Error('Plugin unloaded'));
    if(this.active>=4)return Promise.reject(new Error('Rex request capacity reached'));
    this.active++;
    const c=this.config;
    const env={...process.env};for(const k of ['REX_SERVER','REX_SESSION','REX_BLOCK','REX_CLIENT'])delete env[k];
    const full=['-S',c.endpoint,'--autostart=false','--timeout','10s',...args];
    return new Promise((resolve,reject)=>{
      const child=spawn(c.binary,full,{cwd:this.cwd,env,shell:false,stdio:['pipe','pipe','pipe']});this.children.add(child);
      const out=[],err=[];let bytes=0,finished=false;
      const done=(e,v)=>{if(finished)return;finished=true;clearTimeout(timer);this.children.delete(child);this.active--;e?reject(e):resolve(v);};
      const timer=setTimeout(()=>{child.kill();done(new Error('Rex request timed out; writes may already have happened. Never auto-retry.'));},timeout);
      for(const [stream,buffer]of [[child.stdout,out],[child.stderr,err]])stream.on('data',b=>{bytes+=b.length;if(bytes>4*1024*1024){child.kill();done(new Error('Rex output exceeded 4 MiB'));}else buffer.push(b);});
      child.on('error',e=>done(e));child.stdin.on('error',()=>{});
      child.on('close',code=>{if(code!==0)return done(new Error(`Rex exited ${code}: ${Buffer.concat(err).toString().slice(0,1500)}`));const s=Buffer.concat(out).toString();try{done(null,json?JSON.parse(s):s);}catch{done(new Error('Invalid JSON from Rex'));}});
      child.stdin.end(input);
    });
  }
  stop(){this.closed=true;for(const c of this.children)c.kill();this.children.clear();}
}
function trusted(req,token,port){
  if(req.headers.origin!==undefined)return false;
  if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host))return false;
  const auth=req.headers.authorization||'';const a=Buffer.from(auth),b=Buffer.from(`Bearer ${token}`);
  return a.length===b.length&&timingSafeEqual(a,b);
}
function startBridge({token,dispatch,port=0}){
  let busy=0,remaining=60,epoch=Date.now();const sockets=new Set();
  const server=http.createServer(async(req,res)=>{
    const reply=(status,value)=>{if(!res.writableEnded){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}};
    if(!trusted(req,token,server.address().port))return reply(403,{error:'Forbidden'});
    if(Date.now()-epoch>60000){epoch=Date.now();remaining=60;}
    if(--remaining<0||busy>=4)return reply(429,{error:'Rate or concurrency limit'});
    if(req.method!=='POST'||req.url!=='/rpc')return reply(404,{error:'Not found'});
    if(!(req.headers['content-type']||'').startsWith('application/json'))return reply(415,{error:'Expected JSON'});
    busy++;let size=0;const chunks=[];let over=false;
    try{
      for await(const chunk of req){size+=chunk.length;if(size>16384){over=true;break;}chunks.push(chunk);}
      if(over)return reply(413,{error:'Body too large'});
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{return reply(400,{error:'Invalid JSON'});}
      if(!body||typeof body!=='object'||typeof body.method!=='string')return reply(400,{error:'Invalid RPC'});
      const result=await dispatch(body.method,body.params||{},()=>req.aborted||res.destroyed);
      reply(200,{result});
    }catch(e){reply(400,{error:e.message});}finally{busy--;}
  });
  server.requestTimeout=10000;server.headersTimeout=10000;
  server.on('connection',s=>{sockets.add(s);s.on('close',()=>sockets.delete(s));});
  return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>resolve({server,port:server.address().port,close:()=>{for(const s of sockets)s.destroy();server.close();}}));});
}
return {Rex,rows,recordId,safeId,authorize,trusted,startBridge};
})();
const VIEW='rex-vault-workbench';
class Approval extends Modal{
 constructor(app,title,draft,done){super(app);Object.assign(this,{title,draft,done,settled:false});}
 onOpen(){this.contentEl.createEl('h2',{text:this.title});this.contentEl.createEl('p',{text:'This can execute programs with your account privileges. Vault scope is not a sandbox. Approve only requests you recognise.'});this.contentEl.createEl('pre',{text:this.draft,cls:'rv-approval'});new Setting(this.contentEl).addButton(b=>b.setButtonText('Deny').onClick(()=>this.finish(false))).addButton(b=>b.setButtonText('Approve once').setWarning().onClick(()=>this.finish(true)));this.timer=setTimeout(()=>this.finish(false),60000);}
 finish(ok){if(this.settled)return;this.settled=true;clearTimeout(this.timer);this.done(ok);this.close();}
 onClose(){this.finish(false);this.contentEl.empty();}
}
class Workbench extends Plugin{
 async onload(){
  if(!(this.app.vault.adapter instanceof FileSystemAdapter))return;
  this.root=fs.realpathSync(this.app.vault.adapter.getBasePath());
  this.id=createHash('sha256').update(this.root).digest('hex').slice(0,20);
  this.dir=path.join(os.homedir(),'.rex-vault-workbench',this.id);fs.mkdirSync(this.dir,{recursive:true,mode:0o700});fs.chmodSync(this.dir,0o700);
  this.statePath=path.join(this.dir,'instance.json');
  let stored={};try{stored=JSON.parse(fs.readFileSync(this.statePath,'utf8'));}catch(e){if(e.code!=='ENOENT'){new Notice('Rex instance state unreadable; refusing to reset ownership.');throw e;}}
  this.config=Object.assign({binary:'rex',endpoint:`unix://${path.join(this.dir,'server.sock')}`,remoteCwd:'',sessions:[],agentEnabled:false,pollMs:2000},stored);
  if(this.config.enrolledEndpoint&&this.config.enrolledEndpoint!==this.config.endpoint)this.config.sessions=[];
  this.config.enrolledEndpoint=this.config.endpoint;
  if(!Array.isArray(this.config.sessions))throw new Error('Invalid saved session ownership');
  this.pending=new Set();this.commandLocks=new Set();this.alive=true;this.save();this.rex=new Rex(this.config,this.root);
  this.registerView(VIEW,leaf=>new ConsoleView(leaf,this));
  this.addRibbonIcon('terminal','Rex Workbench',()=>this.open());
  this.addCommand({id:'open',name:'Open workbench',callback:()=>this.open()});
  this.addCommand({id:'start-server',name:'Start dedicated vault server',callback:()=>this.startServer().catch(e=>new Notice(e.message))});
  this.addSettingTab(new Settings(this.app,this));
  if(this.config.agentEnabled)try{await this.enableBridge();}catch(e){new Notice(`Agent bridge failed: ${e.message}`);}
 }
 save(){const tmp=this.statePath+'.tmp';fs.writeFileSync(tmp,JSON.stringify(this.config,null,2),{mode:0o600});fs.renameSync(tmp,this.statePath);}
 async open(){let leaf=this.app.workspace.getLeavesOfType(VIEW)[0];if(!leaf){leaf=this.app.workspace.getLeaf('tab');await leaf.setViewState({type:VIEW,active:true});}this.app.workspace.revealLeaf(leaf);}
 approve(title,data){if(!this.alive)return Promise.resolve(false);if(this.pending.size>=3)return Promise.reject(new Error('Approval queue full'));return new Promise(resolve=>{const m=new Approval(this.app,title,JSON.stringify(data,null,2),ok=>{this.pending.delete(m);resolve(ok&&this.alive);});this.pending.add(m);m.open();});}
 async startServer(){
  this.ensureConfig();
  if(process.platform==='win32')throw new Error('Managed server mode currently supports macOS/Linux only.');
  const socket=path.join(this.dir,'server.sock');
  if(this.config.endpoint!==`unix://${socket}`)throw new Error('Managed start requires the default dedicated local endpoint. Restore it in settings.');
  try{await this.rex.call(['ls','--json'],{json:true});new Notice('Rex server is already available.');return;}catch{}
  if(fs.existsSync(socket))throw new Error('Socket exists but probe failed. Inspect manually; it will not be deleted.');
  const args=['server','run','--listen',socket,'--state-dir',path.join(this.dir,'state'),'--socket-mode','0600'];
  if(!await this.approve('Start vault Rex server?',{binary:this.config.binary,args,cwd:this.root,lifetime:'Continues after Obsidian closes; stop manually.'}))return;
  const fd=fs.openSync(path.join(this.dir,'server.log'),'a',0o600);
  try{await new Promise((resolve,reject)=>{const env={...process.env};for(const k of Object.keys(env))if(k.startsWith('REX_'))delete env[k];const child=spawn(this.config.binary,args,{cwd:this.root,env,detached:true,stdio:['ignore',fd,fd],shell:false});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});});}finally{fs.closeSync(fd);}
  new Notice('Rex process launched. Refresh to verify readiness; inspect server.log if unavailable.');
 }
 ensureConfig(){if(!this.alive)throw new Error('Plugin unloaded');if(this.rex.config.endpoint!==this.config.endpoint||this.rex.config.binary!==this.config.binary)throw new Error('Reload plugin to apply connection changes.');if(!/^(unix|ssh):\/\//.test(this.config.endpoint))throw new Error('Prototype permits explicit unix:// or ssh:// endpoints only.');}
 async sessions(){this.ensureConfig();const all=rows(await this.rex.call(['ls','--json'],{json:true}),'sessions');return all.filter(s=>this.config.sessions.includes(s.id));}
 async create(){
  this.ensureConfig();
  const cwd=this.config.endpoint.startsWith('ssh://')?this.config.remoteCwd:this.root;
  if(!cwd)throw new Error('Set remote working directory first.');
  const label=`obsidian-${this.id}-${randomBytes(3).toString('hex')}`;
  if(!await this.approve('Create persistent Rex session?',{label,cwd,endpoint:this.config.endpoint}))return;
  const value=await this.rex.call(['new',label,'--cwd',cwd,'--json'],{json:true});
  const id=recordId(value);this.config.sessions.push(id);this.save();return id;
 }
 async blocks(session){this.ensureConfig();authorize(session,this.config.sessions);return rows(await this.rex.call(['block','ls','-s',session,'--json'],{json:true}),'blocks');}
 async target(session,block){authorize(session,this.config.sessions);safeId(block);if(!(await this.blocks(session)).some(b=>b.id===block))throw new Error('Block is not in this session');}
 async capture(session,block){await this.target(session,block);return this.rex.call(['capture','-s',session,'-b',block,'--format','text','--trim']);}
 async command(session,block,text,cancelled=()=>false){
  if(typeof text!=='string'||!text.trim()||Buffer.byteLength(text)>8192||text.includes('\0'))throw new Error('Command must be 1–8192 bytes without NUL');
  await this.target(session,block);
  const lock=session+':'+block;if(this.commandLocks.has(lock))throw new Error('A command request for this block is already pending');this.commandLocks.add(lock);
  try{
  const approved=await this.approve('Send command to Rex?',{session,block,endpoint:this.config.endpoint,text,appendsEnter:true});
  if(!approved||cancelled())throw new Error('Denied, expired, disconnected or unloaded');
  await this.target(session,block);
  if(cancelled()||!this.alive)throw new Error('Request no longer active');
  await this.rex.call(['block','call','write','-s',session,'-b',block,'-'],{input:JSON.stringify({data:text+'\n'})});
  this.audit('command-approved',session,block);return {sent:true,replayed:false};
  }finally{this.commandLocks.delete(lock);}
 }
 audit(action,session,block){const f=path.join(this.dir,'audit.jsonl');try{if(fs.existsSync(f)&&fs.statSync(f).size>1048576)fs.renameSync(f,f+'.previous');fs.appendFileSync(f,JSON.stringify({time:new Date().toISOString(),action,session,block})+'\n',{mode:0o600});}catch{new Notice('Rex audit write failed.');}}
 async dispatch(method,p,cancelled){
  if(method==='status')return {instance:this.id,mode:'CLI snapshot console',endpoint:this.config.endpoint,sessionCount:this.config.sessions.length};
  if(method==='sessions')return this.sessions();
  if(method==='blocks')return this.blocks(p.session);
  if(method==='capture')return {text:await this.capture(p.session,p.block)};
  if(method==='command')return this.command(p.session,p.block,p.text,cancelled);
  throw new Error('Method not allowed');
 }
 async enableBridge(){
  if(this.bridge)return;
  const token=randomBytes(32).toString('hex');
  this.bridge=await startBridge({token,dispatch:(...args)=>this.dispatch(...args)});
  const f=path.join(this.dir,'agent.json');fs.writeFileSync(f,JSON.stringify({url:`http://127.0.0.1:${this.bridge.port}/rpc`,token,instance:this.id}),{mode:0o600});fs.chmodSync(f,0o600);
 }
 disableBridge(){this.bridge?.close();this.bridge=null;try{fs.unlinkSync(path.join(this.dir,'agent.json'));}catch{}}
 onunload(){this.alive=false;for(const m of [...this.pending])m.finish(false);this.disableBridge();this.rex?.stop();}
}
class ConsoleView extends ItemView{
 constructor(leaf,p){super(leaf);this.p=p;this.running=false;this.closed=false;}
 getViewType(){return VIEW;}getDisplayText(){return 'Rex Workbench';}getIcon(){return 'terminal';}
 async onOpen(){
  const el=this.contentEl;el.empty();el.addClass('rv-root');
  const head=el.createDiv({cls:'rv-head'});head.createDiv({text:'REX / VAULT',cls:'rv-brand'});this.status=head.createSpan({text:'Disconnected',cls:'rv-chip'});
  el.createEl('p',{text:'Persistent server · approval-gated commands · snapshot console',cls:'rv-subtitle'});
  const bar=el.createDiv({cls:'rv-toolbar'});
  const button=(text,fn)=>{const b=bar.createEl('button',{text});b.onclick=()=>this.act(fn);};
  button('Refresh',()=>this.refresh());button('New session',async()=>{await this.p.create();await this.refresh();});button('Start server',()=>this.p.startServer());
  this.sessions=el.createEl('select',{'attr':{'aria-label':'Rex session'}});this.blocks=el.createEl('select',{'attr':{'aria-label':'Terminal block'}});
  this.sessions.onchange=()=>this.act(()=>this.loadBlocks());this.blocks.onchange=()=>this.act(()=>this.poll());
  this.screen=el.createEl('pre',{cls:'rv-screen',text:'Connect to a Rex server to begin.'});this.screen.setAttribute('tabindex','0');this.screen.setAttribute('aria-label','Rex terminal snapshot, read only');
  const foot=el.createDiv({cls:'rv-compose'});this.input=foot.createEl('textarea',{placeholder:'Command… execution requires approval',attr:{'aria-label':'Command to send to Rex','rows':'2'}});
  const run=foot.createEl('button',{text:'Review & send',cls:'mod-cta'});run.onclick=()=>this.act(async()=>{const text=this.input.value;await this.p.command(this.sessions.value,this.blocks.value,text);this.input.value='';await this.poll();});
  el.createDiv({text:'Snapshot view: not a VT emulator. Use a native Rex client for interactive TUIs, resizing and raw key input.',cls:'rv-hint'});
  await this.act(()=>this.refresh());this.schedule();
 }
 async act(fn){try{await fn();}catch(e){if(!this.closed){this.status.textContent='Attention';new Notice(e.message);}}}
 option(select,id,label){select.createEl('option',{value:id,text:label});}
 async refresh(){const old=this.sessions.value;const list=await this.p.sessions();if(this.closed)return;this.sessions.empty();for(const s of list)this.option(this.sessions,s.id,s.label||s.name||s.id);if(list.some(x=>x.id===old))this.sessions.value=old;await this.loadBlocks();}
 async loadBlocks(){const session=this.sessions.value;this.blocks.empty();if(!session){this.screen.textContent='No sessions enrolled. Create a new session; unrelated Rex sessions are not imported.';return;}const list=await this.p.blocks(session);if(this.closed||this.sessions.value!==session)return;for(const b of list)this.option(this.blocks,b.id,b.label||b.title||b.id);await this.poll();}
 async poll(){if(this.running||this.closed||!this.sessions.value||!this.blocks.value)return;this.running=true;const s=this.sessions.value,b=this.blocks.value;try{const text=await this.p.capture(s,b);if(!this.closed&&s===this.sessions.value&&b===this.blocks.value){const bottom=this.screen.scrollTop+this.screen.clientHeight>=this.screen.scrollHeight-30;this.screen.textContent=text;this.status.textContent='Connected';if(bottom)this.screen.scrollTop=this.screen.scrollHeight;}}finally{this.running=false;}}
 schedule(){this.timer=setTimeout(async()=>{if(this.closed)return;if(this.containerEl.isShown())await this.act(()=>this.poll());this.schedule();},Math.max(1500,this.p.config.pollMs));}
 async onClose(){this.closed=true;clearTimeout(this.timer);}
}
class Settings extends PluginSettingTab{
 constructor(app,p){super(app,p);this.p=p;}
 display(){const c=this.containerEl;c.empty();c.createEl('h2',{text:'Rex Vault Workbench'});c.createEl('p',{text:'Device-local configuration. Reload the plugin after changing executable or endpoint. Server state and credentials never use vault storage.'});
  for(const [key,title,desc] of [['binary','Rex executable','Use an absolute path on macOS if Finder does not inherit your shell PATH.'],['endpoint','Server endpoint','Dedicated unix:// socket or ssh://user@host/socket. Remote sessions need a server-side working directory.'],['remoteCwd','Remote working directory','Absolute directory on the SSH server; not your local vault path.']])new Setting(c).setName(title).setDesc(desc).addText(t=>t.setValue(this.p.config[key]).onChange(v=>{this.p.config[key]=v;this.p.save();}));
  new Setting(c).setName('Local agent bridge').setDesc('Disabled by default. Loopback-only bearer API; command requests require an in-app approval. Token rotates each time it starts.').addToggle(t=>t.setValue(this.p.config.agentEnabled).onChange(async v=>{try{if(v)await this.p.enableBridge();else this.p.disableBridge();this.p.config.agentEnabled=v;this.p.save();}catch(e){new Notice(e.message);}}));
  new Setting(c).setName('Copy local discovery path').setDesc('Discovery file contains a secret. Do not paste it into notes or chats.').addButton(b=>b.setButtonText('Copy path').onClick(()=>navigator.clipboard.writeText(path.join(this.p.dir,'agent.json'))));
  c.createEl('p',{text:`Instance: ${this.p.id}. This organises sessions; it does not restrict process filesystem access. No automatic server installation, public listener or termination.`});
 }
}
module.exports=Workbench;
