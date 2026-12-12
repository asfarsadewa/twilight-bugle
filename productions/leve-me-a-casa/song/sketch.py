import numpy as np, soundfile as sf
from scipy import signal
from math import pi
from pathlib import Path
import argparse

ap=argparse.ArgumentParser(description="Render the original Lisbon sketch. Add --stage for the footfalls heard in the pitch.")
ap.add_argument("--stage",action="store_true")
args=ap.parse_args()
out=Path(__file__).resolve().parent/"takes"/"sketch"
out.mkdir(exist_ok=True,parents=True)
rng=np.random.default_rng(71)
U=rng.uniform
s=44100
b=.90
Y=np.zeros((s*39,2))
def hz(n):return 440*2**((n-69)/12)
def mix(y,t,p=0):
 i=int(s*t);y=y[:len(Y)-i]
 Y[i:i+len(y),0]+=y*np.sqrt(1-p)
 Y[i:i+len(y),1]+=y*np.sqrt(1+p)
def filt(x,f,kind='lowpass',n=2):return signal.sosfilt(signal.butter(n,f,kind,fs=s,output='sos'),x)
def ring(f):
 return 0.75+sum(q/(1+((f-f0)/w)**2) for f0,q,w in [(108,1.1,16),(196,.8,24),(382,1.1,46),(535,.55,34),(790,.38,70),(1110,.54,111),(2330,.27,280)])
def pluck(n,a,length,v,p,wire=False,tail=0):
 f=hz(n+U(-.015,.015));t=np.arange(int(s*(length+.6)))/s
 bridge=U(.137,.178) if wire else U(.18,.25)
 envelope=(1-np.exp(-t/.002))*np.exp(-np.maximum(t-length,0)/(.038+tail))
 # Individual steel courses have different speaking lengths, paired in unison.
 x=0
 for k in range(1,min(28,int(11500/f))):
  freq=f*k*(1+(.000014 if wire else .000021)*k*k)
  phase=2*pi*freq*(t+.0001*(1-np.exp(-t*48)))
  r=ring(freq)*np.sin(pi*bridge*k)/(k**(1.22 if wire else 1.46))
  x=x+r*(.80*np.exp(-t*(1.4+freq*.00078+k*.28))+.2*np.exp(-t*(.88+freq*.00036)))*np.sin(phase+U(-.6,.6))
 x*=envelope
 click=filt(rng.normal(size=len(t)),[770,4900],'bandpass')*.081*np.exp(-t*129)
 x+=click+.07*np.sin(2*pi*193*t)*np.exp(-t*50)
 mix(x*v,a,p)
def lead(n,a,d,v=1,low=False):
 for k in [0,1]:
  pluck(n+.045*k,a*b+.009*k+.01,b*d,v*(.109 if k else .168),-.25+.26*k,True,.14)
 if low:pluck(n-12,a*b+.022,d*b,.107*v,.13,False,.09)
def guit(a,nn,vol=1,seq=None):
 if seq is None:seq=[(0,0),(.49,1),(.75,2),(1,3),(1.5,2)]
 for beat,i in seq:
  pluck(nn[i],(a+beat)*b+.012+U(-.008,.008), b*(2-beat+.06),vol*([.213,.119,.109,.117,.099][i])*U(.85,1.08),(.19 if i else .02)+U(-.05,.06),False,.066)
def bow(n,a,end,v,p,top=False):
 d=(end-a)*b;t=np.arange(int(d*s))/s
 env=(np.sin(pi*(t/d)**1.06)**.81)*(.92+.08*np.cos(13*t))
 for j in range(4):
  f=hz(n+U(-.061,.061))
  pitch=1+U(.002,.0048)*np.sin(2*pi*U(4.6,5.77)*t+U(0,7))*(1-np.exp(-t*4))+.0017*np.sin(2*pi*U(.4,.87)*t+U(0,6))
  z=2*pi*f/s*np.cumsum(pitch)+U(0,7)
  y=sum(np.sin(k*z)*ring(f*k)*U(.79,1.05)/k**1.29 for k in range(1,min(14,int(4390/f))))
  mix(env*v*.026*(y+filt(rng.normal(size=len(t)),[740,3900],'bandpass')*.031),b*a,p+U(-.22,.22))
Dm=[38,45,53,57,64];Dc=[36,45,53,57,62];Bb=[34,41,50,57,62];Fa=[33,41,48,53,60];G=[31,43,50,58,65];A=[33,45,52,55,61];E=[40,46,50,55,62]
# two bars to introduce their motif
for a,notes,vol in [(0,Dm,.92),(2,Dm,.83),(4,Dc,.9),(6,Bb,1.12),(8,Fa,.87),(10,G,1),(12,A,.91),(14,Dm,.83),(16,Bb,.74),(18,G,.90),(20,E,.83),(24,A,.78),(26,Dm,.76),(28,Dc,.94),(30,Bb,.97),(32,Fa,.95),(34,G,1.07),(36,E,.87)]:
 guit(a,notes,vol)
guit(22,A,.67,[(0,0),(.06,2),(.1,3),(.15,4)])
guit(38,A,.64,[(0,0),(.13,1),(.26,2),(.33,3),(.42,4)])
for a,n,d,v in [(.21,64,.41,.46),(.53,65,.86,.59),(1.39,64,.49,.63),(1.74,62,.24,.42),(8.36,65,.5,.68),(8.81,67,.28,.62),(9.04,69,.6,.78),(9.66,72,.27,.63),(10.02,70,1.03,.93),(11.07,69,.41,.7),(11.6,67,.32,.55),(12,65,.68,.82),(12.73,64,1,.69),(14,62,1.34,.86),(15.5,64,.42,.43)]:
 lead(n,a,d,v)
for start,scalar in [(2,1),(16,.91),(30,1.02)]:
 for a,n,d,v in [(0,69,.94,.81),(.89,76,.1,.42),(1,77,.49,1.04),(1.56,76,.48,.87),(2.1,74,1.13,1.02),(3.38,72,.56,.81),(3.96,70,.48,.87),(4.61,69,1.64,1.04)]:
  lead(n,a+start,d,v*scalar,True)
for a,n,d,v in [(24,57,.54,.92),(24.5,61,.91,.91),(25.54,64,.35,.87),(26,65,.62,1),(26.66,64,.39,.87),(27.2,62,1.64,.92),(28.96,60,.56,.59),(29.65,62,.35,.46),(36.6,67,.7,.79),(37.47,65,.44,.7),(38.17,64,1.6,.9)]:
 lead(n,a,d,v)
for n,a,e,v in [(50,0,4.4,.48),(48,3.59,6.33,.53),(46,5.7,8.42,.82),(45,7.6,10.4,.7),(43,9.65,12.3,.92),(45,11.67,14.3,.78),(50,13.65,16.31,.58),(46,15.57,18.34,.84),(43,17.4,20.3,.93),(40,19.5,22.18,1.05),(45,21.7,23.48,.6),(45,23.8,26.33,.79),(50,25.72,28.37,.9),(48,27.67,30.37,.91),(46,29.61,32.42,1),(45,31.57,34.45,.95),(43,33.57,36.41,.93),(40,35.68,38.28,.79),(45,37.5,40.7,.54)]:
 bow(n,a,e,v,-.32)
for n,a,e,v in [(65,2.1,6.2,.27),(62,5.57,8.54,.58),(60,7.56,10.5,.39),(58,9.67,12.28,.49),(57,11.54,14.4,.49),(65,15,18.43,.59),(70,17.49,20.39,.52),(67,19.53,22.66,.72),(61,21.64,23.88,.31),(65,25.78,30.5,.49),(69,27.74,32.32,.39),(74,29.58,32.52,.59),(72,31.55,34.36,.57),(70,33.65,36.5,.7),(74,33.86,37.94,.44),(69,35.74,38.5,.46),(67,37.6,40.72,.32)]:
 bow(n,a,e,v,.28)
# two pairs of footfalls as the street turns
for i in range(22):
 a=29+i*.5
 for lag,p,weight in [(0,.25,1),(.095,-.23,.57)]:
  t=np.arange(round(.26*s))/s
  y=(.29*np.sin(2*pi*U(106,151)*t)*np.exp(-t*24)+filt(rng.normal(size=len(t)),[120,790],'bandpass')*np.exp(-t*34)+.39*filt(rng.normal(size=len(t)),[800,4600],'bandpass')*np.exp(-t*74))
  mix(y*int(args.stage)*.12*weight*(1 if i%2==0 else .66),a*b+lag+U(-.017,.017),p)
for ch in [0,1]:
 t=np.arange(s*3)/s
 impulse=rng.normal(size=len(t))*np.exp(-t*2.65)*np.clip((t-.028)*22,0,1)
 impulse=filt(impulse,[115,5400],'bandpass')
 impulse/=np.linalg.norm(impulse)
 for lag,w in [(.019,.07),(.032,.08),(.048,.059),(.083,.055)]:
  impulse[int((lag+U(-.003,.003))*s)]+=w*3
 Y[:,ch]+=signal.fftconvolve(Y[:,ch],impulse)[:len(Y)]*.282
Y=filt(Y.T,45,'highpass').T
Y=Y[:int(s*36.6)]
Y[-s:]*=np.linspace(1,0,s)[:,None]
Y=np.tanh(Y/np.max(abs(Y))*1.74)
sf.write(out/("stage.wav" if args.stage else "Leve-me-a-Casa.wav"),Y,s)
