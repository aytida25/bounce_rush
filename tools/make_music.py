"""Generate the original Bounce Rush theme (requires numpy and ffmpeg)."""
from pathlib import Path
import math, subprocess, tempfile, wave
import numpy as np
S=44100
BPM=128
beat=60/BPM
bars=16
n=int(bars*4*beat*S)
track=np.zeros((n,2), dtype=np.float64)
rng=np.random.default_rng(413)
def pitch(note): return 440*2**((note-69)/12)
def add(at, signal, pan=0):
    i=(round(at*beat*S)+np.arange(len(signal)))%n
    theta=(pan+1)*np.pi/4
    np.add.at(track[:,0],i,signal*np.cos(theta))
    np.add.at(track[:,1],i,signal*np.sin(theta))
def env(t, dur, attack=.007, release=.04):
    return np.minimum(t/attack,1)*np.minimum((dur-t)/release,1)
def tone(at,note,length,amp=.16,kind='bell',pan=0):
    dur=length*beat
    t=np.arange(max(2,int(dur*S)))/S
    w=2*np.pi*pitch(note)*t
    if kind=='bell':
        sig=(np.sin(w)+.26*np.sin(w*2.01)*np.exp(-t*10)+.10*np.sin(w*3.98)*np.exp(-t*18))*np.exp(-t*4.7)
    elif kind=='bass':
        sig=(np.sin(w)+.28*np.sin(w*2)+.08*np.sin(w*3))*np.exp(-t*1.8)
    elif kind=='pluck':
        sig=(.78*np.sin(w)+.22*np.sin(w*2)*np.exp(-t*7)+.11*np.sin(w*3)*np.exp(-t*12))*np.exp(-t*5.6)
    else:
        sig=.65*np.sin(w)+.18*np.sin(w*2)+.11*np.sin(w*3)
    add(at,sig*env(t,dur)*amp,pan)
def drum(at,kind,amp):
    dur={'kick':.22,'snare':.19,'hat':.07,'clap':.11}[kind]
    t=np.arange(int(dur*S))/S
    noise=rng.standard_normal(len(t))
    if kind=='kick':
        phase=2*np.pi*(49*t+68*(1-np.exp(-28*t))/28)
        sig=np.sin(phase)*np.exp(-t*19)
    elif kind=='hat':
        sig=np.concatenate(([0.],np.diff(noise)))*np.exp(-t*65)*.31
    else:
        sig=(np.concatenate(([0.],np.diff(noise)))*.32+.35*np.sin(2*np.pi*174*t)*np.exp(-t*24))*np.exp(-t*24)
    add(at,sig*env(t,dur,.002,.025)*amp,.23 if kind=='hat' else -.06)
# Original composition: bright syncopated pluck melody over marimba and soft bounce beat.
chords=[(60,64,67,71),(57,60,64,67),(53,57,60,64),(55,59,62,69),
        (60,64,67,74),(57,60,64,69),(53,57,60,67),(55,59,62,67),
        (64,67,71,74),(57,60,64,71),(50,53,57,60),(55,59,62,65),
        (60,64,67,71),(57,60,64,67),(53,57,60,69),(55,59,62,67)]
roots=[36,33,41,43,36,33,41,43,40,33,38,43,36,33,41,43]
melodies=[
[(0,72,.48),(.75,76,.48),(1.5,79,.4),(2,77,.45),(2.75,76,.38),(3.25,74,.65)],
[(0,69,.55),(1,72,.45),(1.75,76,.43),(2.5,74,.43),(3.25,72,.65)],
[(0,69,.4),(.5,72,.4),(1.25,77,.7),(2.5,76,.5),(3.25,72,.55)],
[(0,71,.45),(.75,74,.45),(1.5,79,.68),(2.5,76,.38),(3,74,.85)],
[(0,72,.65),(1,76,.48),(1.75,79,.44),(2.5,84,.65),(3.5,79,.4)],
[(0,76,.48),(.75,72,.48),(1.5,69,.48),(2,72,.48),(2.75,76,.48),(3.5,74,.45)],
[(.25,77,.65),(1.25,76,.4),(1.75,72,.6),(2.75,69,.45),(3.5,72,.4)],
[(0,74,.65),(1,71,.4),(1.5,67,.4),(2.25,71,.6),(3.25,74,.7)],
[(0,79,.55),(.75,83,.4),(1.25,79,.45),(2,76,.65),(3,74,.8)],
[(.25,76,.5),(1,72,.55),(2,69,.55),(2.75,72,.35),(3.25,76,.65)],
[(0,77,.55),(.75,81,.45),(1.5,77,.45),(2.25,74,.5),(3.25,72,.65)],
[(0,71,.45),(.5,74,.45),(1.25,77,.55),(2.25,79,.7),(3.25,74,.6)],
[(0,84,.55),(.75,79,.45),(1.5,76,.45),(2.25,79,.5),(3.25,76,.6)],
[(0,72,.6),(.75,76,.45),(1.5,81,.45),(2.25,79,.55),(3.25,76,.65)],
[(0,77,.55),(.75,76,.4),(1.5,72,.55),(2.25,69,.45),(3,72,.85)],
[(0,74,.5),(.75,71,.45),(1.5,74,.45),(2.25,79,.55),(3.15,74,.32),(3.6,71,.35)]
]
for b,(chord,root,mel) in enumerate(zip(chords,roots,melodies)):
    start=b*4
    for tick in [0,1.5,2,3.25]:
        drum(start+tick,'kick',.31)
    for tick in [1,3]:
        drum(start+tick,'snare',.135)
    for k in range(8):
        drum(start+k*.5,'hat',.062 if k%2 else .044)
    for tick,offset,length in [(0,0,.67),(.75,12,.3),(1.5,7,.42),(2,0,.68),(2.75,12,.3),(3.5,7,.4)]:
        tone(start+tick,root+offset,length,.23,'bass',0)
    for tick in [.5,1.5,2.5,3.5]:
        for i,note in enumerate(chord[:3]):
            tone(start+tick,note,.40,.066,'pluck',[-.54,.08,.52][i])
    for tick,note,length in mel:
        tone(start+tick,note,length,.17,'bell',-.13)
        tone(start+tick+.375,note,length*.57,.026,'bell',.60)
    if b%4==3:
        tone(start+3.65,chord[2]+12,.31,.048,'pluck',-.5)
# Soft-limited and peak-normalized to keep the music clear without drowning out effects.
track=np.tanh(track*1.5)
track*=.83/max(.0001,np.max(np.abs(track)))
out=Path(__file__).resolve().parent.parent/'skyways.mp3'
with tempfile.TemporaryDirectory() as tmp:
    wav=Path(tmp)/'theme.wav'
    with wave.open(str(wav),'wb') as f:
        f.setnchannels(2);f.setsampwidth(2);f.setframerate(S);f.writeframes((track*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-c:a','libmp3lame','-q:a','3',str(out)],check=True)
print(out)
