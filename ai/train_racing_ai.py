from __future__ import annotations
import argparse, base64, json, random, time
from pathlib import Path
import numpy as np
import torch
from torch import nn

OBS, HIDDEN, DT, ROAD, TRACK, VMAX = 7, 64, 0.1, 8.0, 900.0, 50.0

class RaceBatch:
    """Vectorized procedural top-down race simulation for offline training."""
    def __init__(self, n, seed=7):
        self.n=n; self.rng=np.random.default_rng(seed)
        self.s=np.zeros(n,np.float32); self.e=self.s.copy(); self.psi=self.s.copy(); self.v=self.s.copy()
        self.centers=np.zeros((n,8),np.float32); self.widths=self.centers.copy(); self.amps=self.centers.copy(); self.grip=np.ones(n,np.float32)
        self.returns=self.s.copy(); self.lengths=np.zeros(n,np.int32); self.reset(np.arange(n))
    def reset(self, ids):
        ids=np.asarray(ids,dtype=np.int64); count=len(ids)
        self.s[ids]=self.rng.uniform(0,.02,count); self.e[ids]=self.rng.normal(0,.15,count); self.psi[ids]=self.rng.normal(0,.02,count); self.v[ids]=self.rng.uniform(5,15,count)
        self.centers[ids]=self.rng.uniform(.04,.96,(count,8)); self.widths[ids]=self.rng.uniform(.025,.075,(count,8))
        self.amps[ids]=self.rng.uniform(.004,.022,(count,8))*self.rng.choice([-1.,1.],(count,8))
        self.grip[ids]=self.rng.choice([1.,.86,.72,.84],count,p=[.38,.30,.17,.15]); self.returns[ids]=0; self.lengths[ids]=0
        return self.observe()[ids]
    def curvature(self,s):
        d=(s[:,None]-self.centers+.5)%1-.5
        return np.sum(self.amps*np.exp(-.5*(d/self.widths)**2),axis=1).astype(np.float32)
    def observe(self):
        k=self.curvature(self.s); kp=self.curvature((self.s+.025)%1); safe=np.sqrt(np.maximum(self.grip*8,.1)/np.maximum(np.abs(k),.001))
        return np.stack([np.clip(k*35,-1,1),self.v/VMAX,self.grip,np.clip(self.e/ROAD,-1.5,1.5),np.clip(self.psi/.7,-1.5,1.5),np.clip(kp*35,-1,1),np.clip(safe/VMAX,0,1.5)],1).astype(np.float32)
    def step(self,actions):
        a=np.tanh(actions); steer=a[:,0]; throttle=(a[:,1]+1)*.5; brake=(a[:,2]+1)*.5; k=self.curvature(self.s); old=self.s.copy()
        self.psi=np.clip(self.psi+(steer*self.v/20*.72*self.grip-self.v*k)*DT,-1.6,1.6); self.e+=self.v*np.sin(self.psi)*DT
        self.v=np.clip(self.v+(13*throttle-25*brake-.12*self.v-.003*self.v**2)*DT,0,VMAX)
        forward=np.maximum(0,self.v*np.cos(self.psi)); self.s=(self.s+forward*DT/TRACK)%1
        slip=np.maximum(0,self.v**2*np.abs(k)-self.grip*8)/np.maximum(self.grip*8,.1); off=np.abs(self.e)>ROAD
        reward=(.64*self.v/VMAX+.22*forward/VMAX-.10*(self.e/ROAD)**2-.035*(self.psi/.7)**2-.22*slip**2-.004*steer**2).astype(np.float32)
        reward[off]-=5; complete=(old>.90)&(self.s<.10)&(~off); reward[complete]+=5
        self.returns+=reward; self.lengths+=1; done=off|complete|(self.lengths>=1800)
        info={"complete":complete.copy(),"off":off.copy(),"return":self.returns.copy()}
        ids=np.where(done)[0]
        if len(ids): self.reset(ids)
        return self.observe(),reward,done,info

class Policy(nn.Module):
    def __init__(self):
        super().__init__(); self.l1=nn.Linear(OBS,HIDDEN); self.l2=nn.Linear(HIDDEN,HIDDEN); self.actor=nn.Linear(HIDDEN,3); self.critic=nn.Linear(HIDDEN,1); self.log_std=nn.Parameter(torch.full((3,),-.35))
    def forward(self,x):
        h=torch.tanh(self.l1(x)); h=torch.tanh(self.l2(h)); return self.actor(h),self.critic(h).squeeze(-1)
    def act(self,x,deterministic=False):
        mean,value=self(x); dist=torch.distributions.Normal(mean,self.log_std.exp().expand_as(mean)); action=mean if deterministic else dist.sample()
        return action,dist.log_prob(action).sum(-1),value

def expert(obs):
    k=obs[:,0]/35; speed=obs[:,1]*VMAX; grip=obs[:,2]; lateral=obs[:,3]*ROAD; heading=obs[:,4]*.7; preview=obs[:,5]/35
    safe=np.sqrt(grip*8/np.maximum(np.abs(k),.001)); preview_safe=np.sqrt(grip*8/np.maximum(np.abs(preview),.001)); target=np.minimum(49,np.minimum(safe,preview_safe*.9)*.84)
    steer=np.clip((speed*k-1.1*heading-.38*lateral/ROAD)/np.maximum(speed/20*.72*grip,.08),-1,1)
    accel=np.clip((target-speed)*.16,-1,1); throttle=np.clip(.55+accel*.5,0,1); brake=np.clip(-accel,0,1)
    return np.arctanh(np.clip(np.stack([steer,2*throttle-1,2*brake-1],1),-.999,.999)).astype(np.float32)

def behavior_clone(model,env,samples,seed):
    rng=np.random.default_rng(seed); obs=env.observe(); xs=[]; ys=[]
    while len(xs)*env.n<samples:
        action=expert(obs); xs.append(obs.copy()); ys.append(action.copy()); obs,_,_,_=env.step(action)
    x=torch.tensor(np.concatenate(xs)[:samples]); y=torch.tensor(np.concatenate(ys)[:samples]); opt=torch.optim.Adam(list(model.l1.parameters())+list(model.l2.parameters())+list(model.actor.parameters()),lr=8e-4); idx=np.arange(len(x))
    for epoch in range(18):
        rng.shuffle(idx); losses=[]
        for j in range(0,len(idx),512):
            mb=idx[j:j+512]; mean,_=model(x[mb]); loss=((mean-y[mb])**2).mean(); opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(),1); opt.step(); losses.append(float(loss.detach()))
        if epoch in (0,5,11,17): print(f"BC epoch {epoch+1}/18 loss={np.mean(losses):.5f}",flush=True)
    return float(np.mean(losses))

def export_policy(model,out):
    state=model.state_dict(); blobs=[]; shapes=[]; scales=[]
    for key in ("l1.weight","l1.bias","l2.weight","l2.bias","actor.weight","actor.bias"):
        arr=state[key].detach().cpu().numpy().astype(np.float32); scale=float(np.max(np.abs(arr)))/32767 if np.max(np.abs(arr)) else 1.
        blobs.append(np.clip(np.round(arr/scale),-32767,32767).astype('<i2').tobytes()); shapes.append(list(arr.shape)); scales.append(scale)
    data={"format":"vehicle-racing-policy-v1","algorithm":"behavior-cloning + PPO","observationSize":OBS,"hiddenSize":HIDDEN,"activation":"tanh","actions":["steer","throttle","brake"],"observation":["curvature_norm","speed_ratio","surface_grip","lateral_offset_norm","heading_error_norm","preview_curvature_norm","safe_speed_ratio"],"weightsEncoding":"int16-base64","shapes":shapes,"scales":scales,"weightsBase64":base64.b64encode(b''.join(blobs)).decode()}
    (out/'racing-policy-v1.json').write_text(json.dumps(data,separators=(',',':')))

def evaluate(model,episodes=300,seed=9001):
    results=[]
    for ep in range(episodes):
        env=RaceBatch(1,seed+ep); obs=torch.tensor(env.observe()); total=0.
        for step in range(1800):
            with torch.no_grad(): action,_,_=model.act(obs,True)
            nxt,reward,done,info=env.step(action.numpy()); total+=float(reward[0])
            if done[0]: results.append((bool(info['complete'][0]),bool(info['off'][0]),step+1,total)); break
            obs=torch.tensor(nxt)
        else: results.append((False,False,1800,total))
    return {"episodes":episodes,"lapCompletions":sum(x[0] for x in results),"offTrackEpisodes":sum(x[1] for x in results),"timeoutEpisodes":sum(not x[0] and not x[1] for x in results),"completionRate":sum(x[0] for x in results)/episodes,"offTrackRate":sum(x[1] for x in results)/episodes,"meanEpisodeReturn":float(np.mean([x[3] for x in results])),"meanSteps":float(np.mean([x[2] for x in results]))}

def train(steps,seed,bc_samples,eval_episodes,out):
    random.seed(seed); np.random.seed(seed); torch.manual_seed(seed); torch.set_num_threads(1); n,horizon,batch,epochs=32,128,512,4
    env=RaceBatch(n,seed); model=Policy(); bc_loss=behavior_clone(model,env,bc_samples,seed+1); opt=torch.optim.Adam(model.parameters(),lr=2.5e-4,eps=1e-5); obs=torch.tensor(env.observe()); total=iteration=completed=offtrack=0; recent=[]; start=time.time()
    while total<steps:
        obs_buf=[]; act_buf=[]; log_buf=[]; rew_buf=[]; done_buf=[]; val_buf=[]
        for _ in range(horizon):
            with torch.no_grad(): action,logp,value=model.act(obs)
            nxt,reward,done,info=env.step(action.numpy()); completed+=int(info['complete'].sum()); offtrack+=int(info['off'].sum())
            recent.extend(info['return'][done].tolist()); obs_buf.append(obs.numpy()); act_buf.append(action.numpy()); log_buf.append(logp.numpy()); rew_buf.append(reward); done_buf.append(done.astype(np.float32)); val_buf.append(value.numpy()); obs=torch.tensor(nxt)
        with torch.no_grad(): _,last=model(obs)
        rewards=np.asarray(rew_buf); dones=np.asarray(done_buf); values=np.asarray(val_buf); adv=np.zeros_like(rewards); gae=np.zeros(n,np.float32)
        for t in reversed(range(horizon)):
            nxtval=last.numpy() if t==horizon-1 else values[t+1]; delta=rewards[t]+.99*nxtval*(1-dones[t])-values[t]; gae=delta+.99*.95*(1-dones[t])*gae; adv[t]=gae
        returns=adv+values; bo=torch.tensor(np.asarray(obs_buf).reshape(-1,OBS)); ba=torch.tensor(np.asarray(act_buf).reshape(-1,3)); bl=torch.tensor(np.asarray(log_buf).reshape(-1)); badv=torch.tensor(adv.reshape(-1)); br=torch.tensor(returns.reshape(-1)); badv=(badv-badv.mean())/(badv.std()+1e-8); idx=np.arange(len(bo))
        for _ in range(epochs):
            np.random.shuffle(idx)
            for j in range(0,len(idx),batch):
                mb=idx[j:j+batch]; mean,value=model(bo[mb]); dist=torch.distributions.Normal(mean,model.log_std.exp().expand_as(mean)); newlog=dist.log_prob(ba[mb]).sum(-1); entropy=dist.entropy().sum(-1).mean(); ratio=(newlog-bl[mb]).exp(); pg=torch.maximum(-badv[mb]*ratio,-badv[mb]*torch.clamp(ratio,.8,1.2)).mean(); vl=.5*((value-br[mb])**2).mean(); loss=pg+.5*vl-.01*entropy; opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(),.5); opt.step()
        total+=n*horizon; iteration+=1
        if iteration%5==0: print(f"PPO steps={total} episodes={completed} offtrack={offtrack} return={np.mean(recent[-100:]) if recent else 0:.2f}",flush=True)
    out.mkdir(parents=True,exist_ok=True); export_policy(model,out); metrics={"algorithm":"behavior-cloning + PPO","seed":seed,"behaviorCloningSamples":bc_samples,"behaviorCloningEpochs":18,"behaviorCloningFinalLoss":bc_loss,"ppoTrainingSteps":total,"ppoIterations":iteration,"completedEpisodesDuringTraining":completed,"offTrackEpisodesDuringTraining":offtrack,"elapsedSeconds":time.time()-start,"evaluation":evaluate(model,eval_episodes)}
    (out/'training-metrics.json').write_text(json.dumps(metrics,indent=2)); print(json.dumps(metrics,indent=2)); return metrics

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('--steps',type=int,default=524288); p.add_argument('--seed',type=int,default=77); p.add_argument('--bc-samples',type=int,default=131072); p.add_argument('--eval-episodes',type=int,default=300); p.add_argument('--out',default='ai'); a=p.parse_args(); train(a.steps,a.seed,a.bc_samples,a.eval_episodes,Path(a.out))
