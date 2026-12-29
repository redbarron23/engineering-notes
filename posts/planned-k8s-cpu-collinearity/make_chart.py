import json, numpy as np, matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
A=[[2,209.7,0.5418],[1,99.8,0.2459],[1,106.5,0.238],[1,91.8,0.2525],[1,105.5,0.2638],[1,102.9,0.2107],[2,203.1,0.5148],[3,286.9,0.7289],[4,384.5,0.9834],[4,401.5,0.9858],[5,500.2,1.2445],[6,622,1.575],[7,722.7,1.8291],[8,773.4,1.9331],[8,811,2.037],[8,822,2.0844],[8,794.1,1.9783],[8,795.9,1.975],[7,707.7,1.7675],[6,630.5,1.5488],[5,477.1,1.2243],[5,509.9,1.2864],[4,424.3,1.0681],[3,286.8,0.7455]]
D=[[1,21,0.1144],[1,49.9,0.1461],[1,106.5,0.238],[1,183.7,0.4362],[1,421.8,0.8965],[2,20.6,0.0961],[2,50.8,0.2102],[2,95.6,0.2965],[2,192.2,0.4989],[2,401.5,0.8858],[4,20,0.2342],[4,51.8,0.3348],[4,103.2,0.4403],[4,193.4,0.573],[4,405.5,1.026],[1,20.6,0.1314],[1,49.6,0.1392],[1,99.5,0.2322],[1,202.2,0.4566],[1,420.3,0.8785],[2,19.1,0.1581],[2,51,0.2185],[2,106.1,0.3316],[2,191.2,0.5043]]
A=np.array(A);D=np.array(D)
def best_wr(wp): return (A[:,1]*(A[:,2]-wp*A[:,0])).sum()/(A[:,1]**2).sum()
def rmse(wp,wr,S): return np.sqrt(((wp*S[:,0]+wr*S[:,1]-S[:,2])**2).mean())
xs=np.linspace(0,0.25,251)
la=[rmse(w,best_wr(w),A) for w in xs]; ld=[rmse(w,best_wr(w),D) for w in xs]
blue,orange,ink,mute="#257de0","#f47230","#1a1a1a","#666666"
plt.rcParams.update({"font.family":"DejaVu Sans","font.size":15})
fig,ax=plt.subplots(figsize=(10.8,10.8),dpi=100)
fig.subplots_adjust(left=0.12,right=0.95,top=0.76,bottom=0.17)
ax.plot(xs,la,color=blue,lw=3.5,label="Autoscaled day (pods follow traffic)")
ax.plot(xs,ld,color=orange,lw=3.5,ls=(0,(1.5,1.5)),label="Load test (traffic varied at fixed pod counts)")
ax.axvline(0.05,color=mute,lw=1.5,ls=(0,(6,4)))
ax.text(0.054,max(ld)*0.50,"true cost\n0.05 cores/pod",color=mute,fontsize=14,va="top")
for s in ["top","right"]: ax.spines[s].set_visible(False)
ax.spines["left"].set_color("#c2c2c2"); ax.spines["bottom"].set_color("#c2c2c2")
ax.grid(axis="y",color="#e7e7e7"); ax.set_axisbelow(True)
ax.tick_params(colors=mute)
ax.set_xlim(0,0.25); ax.set_ylim(0,max(ld)*1.05)
ax.set_xlabel("Guessed CPU cost per pod (cores)",color=ink,labelpad=10)
ax.set_ylabel("Average prediction error (cores)",color=ink,labelpad=10)
i=200
ax.annotate("Almost flat: a wrong guess\nfits nearly as well",xy=(xs[i],la[i]),xytext=(0.15,max(ld)*0.17),color=blue,fontsize=15,arrowprops=dict(arrowstyle="->",color=blue,lw=1.5))
j=int(np.argmin(ld))
ax.annotate("Clear minimum at the\ntrue value",xy=(xs[j],ld[j]),xytext=(0.008,max(ld)*0.72),color=orange,fontsize=15,arrowprops=dict(arrowstyle="->",color=orange,lw=1.5))
leg=fig.legend(loc="upper left",frameon=False,fontsize=14,bbox_to_anchor=(0.11,0.865))
for t in leg.get_texts(): t.set_color(ink)
fig.text(0.12,0.93,"More CPU data isn't the same as better data",fontsize=24,fontweight="bold",color=ink)
fig.text(0.12,0.885,"How well each guess of the per-pod cost fits two datasets of the same size (24 measurements)",fontsize=14,color=mute)
fig.text(0.12,0.025,"Simulated data: true costs 0.05 cores per pod and 0.002 cores per request/s, noise σ = 0.02 cores.\nFor each pod-cost guess, the per-request cost is fitted to the autoscaled data. \nCode: github.com/redbarron23/engineering-notes",fontsize=11.5,color=mute)
fig.savefig("collinearity-linkedin.png",facecolor="white")
print(round(la[0],3),round(la[-1],3),round(min(ld),3),round(ld[-1],3), xs[int(np.argmin(ld))])
