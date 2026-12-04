import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont
F='/tmp/fonts/ttf/'
B=Image.open('/mnt/user-data/uploads/Quotes/docs/tham-chieu/nen-giay/gui-gpt/vong-5/ra/B-manh.png').convert('RGB').resize((1080,1920),Image.LANCZOS)
R=Image.open('/mnt/user-data/uploads/Quotes/qa-artifacts-ci/TQ47-nen-rieng/b-manh/c-fulltext.png').convert('RGB')
bg=np.asarray(B).astype(float)/255; rd=np.asarray(R).astype(float)/255
T=np.clip(rd/np.maximum(bg,1e-3),0,1)          # transmittance layer extracted from real engine render
# paper fiber high-pass + slow density variation
L=bg@[0.2126,0.7152,0.0722]
hp=L-np.asarray(Image.fromarray((L*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5))).astype(float)/255
hp=hp/(hp.std()+1e-6)
rng=np.random.default_rng(7)
lowv=np.asarray(Image.fromarray(((rng.random((1920,1080))*255)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(35))).astype(float)/255
lowv=(lowv-lowv.mean())/(lowv.std()+1e-6)
speck=np.asarray(Image.fromarray(((rng.random((1920,1080))*255)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))).astype(float)/255
speck=(speck-speck.mean())/(speck.std()+1e-6)
def printed(cov):  # cov: 0..1 ink coverage -> modulated coverage like ink on fibrous paper
    c=np.asarray(Image.fromarray((np.clip(cov,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.45))).astype(float)/255
    c=np.clip(c*1.12,0,1)                                  # slight ink gain/spread
    mod=1-0.16*np.clip(hp,-2.5,2.5)-0.05*lowv-0.06*np.clip(speck,-3,3)*(c<0.98)
    return np.clip(c*np.clip(mod,0.55,1.15),0,1)

class Txt:
    def __init__(s,base,size):
        s.f=[ImageFont.truetype(F+f'{base}-latin-{w}.ttf' if False else p,size) for p in base]
        s.cm=[set(TTFont(p)['cmap'].getBestCmap().keys()) for p in base]
    def pick(s,ch):
        for f,c in zip(s.f,s.cm):
            if ord(ch) in c: return f
        return s.f[0]
def fontset(fam,w,size):
    return Txt([F+f'{fam}-latin-{w}.ttf',F+f'{fam}-vietnamese-{w}.ttf'],size)
def width(ts,text,track=0):
    return sum(ts.pick(ch).getlength(ch)+track for ch in text)-track
def draw(mask,ts,x,y,text,track=0):
    d=ImageDraw.Draw(mask)
    for ch in text:
        f=ts.pick(ch); d.text((x,y),ch,font=f,fill=255,anchor='ls'); x+=f.getlength(ch)+track
    return x

SS=2
def canvas(): return Image.new('L',(1080*SS,1920*SS),0)
def to_cov(m): return np.asarray(m.resize((1080,1920),Image.LANCZOS)).astype(float)/255
INK=np.array([0.165,0.140,0.122]); SEC=np.array([0.42,0.385,0.35]); RED=np.array([0.76,0.27,0.18])
def comp(base,layers):
    out=base.copy()
    for cov,col in layers:
        out=out*(1-cov[...,None]+cov[...,None]*col)
    return out

poem=['Toán dạy cộng trước trừ sau,','Văn dạy chấm phẩy đặt đâu cho tròn.','Địa dạy biển lớn, núi non,','Vấp rồi… ']
redtail='câu dặn vẫn còn bên tai'

# ---------- P2: same layout as engine, only "print" treatment: re-ink every engine layer as multiply on fibers
cov_all=1-T.mean(axis=2)
cov_all=np.where(cov_all<0.07,0,cov_all)
zone=np.zeros_like(cov_all); zone[250:1420,60:1000]=1; cov_all=cov_all*zone
col_all=np.clip(T/np.maximum(1-cov_all[...,None]*0+1e-6,1e-6),0,1)
# separate red vs dark from render: redness
red_mask=((rd[...,0]-rd[...,1])>0.18)
cov_red=np.where(red_mask,cov_all,0); cov_dark=np.where(red_mask,0,cov_all)
p2=comp(bg,[(printed(cov_dark/ (1-0.165+1e-6)).clip(0,1)*0.98,INK),(printed(cov_red/0.55).clip(0,1)*0.95,RED)])

# ---------- P3: page layout centered on the sheet + book typesetting (Literata) + print treatment
# sheet interior (measured): x 46..1043 in text rows, y ~150..1800
y_off=110
stage_cov=cov_all[342:836,120:960].copy(); stage_red=red_mask[342:836,120:960]
c3d=np.zeros((1920,1080)); c3r=np.zeros((1920,1080))
c3d[342+y_off:836+y_off,120:960]=np.where(stage_red,0,stage_cov); c3r[342+y_off:836+y_off,120:960]=np.where(stage_red,stage_cov,0)
# header: running head centered, small, short rule
m=canvas(); hs=fontset('be-vietnam-pro','400',int(19*SS)); head='CHÉN 21  ·  CÂU DẶN'; tr=0.32*19*SS
w=width(hs,head,tr); draw(m,hs,(1080*SS-w)/2,(300+y_off)*SS,head,tr)
ImageDraw.Draw(m).line(((540-40)*SS,(318+y_off)*SS,(540+40)*SS,(318+y_off)*SS),fill=150,width=SS)
cov_head=to_cov(m)
# poem
size=40; lead=1.75
ps=fontset('literata','500',size*SS); pr=fontset('literata','500',size*SS)
lines_w=[width(ps,l) for l in poem[:3]]+[width(ps,poem[3])+width(pr,redtail+'.')]
W=max(lines_w); x0=max(80, min(540-W/2*1/SS, 880-W/SS))*SS
m=canvas(); mr=canvas(); y=(960+y_off)*SS
for i,l in enumerate(poem):
    if i<3: draw(m,ps,x0,y,l)
    else:
        x=draw(m,ps,x0,y,l); x=draw(mr,pr,x,y,redtail); draw(m,ps,x,y,'.')
    y+=size*lead*SS
cov_poem=to_cov(m); cov_pred=to_cov(mr)
# signature centered under poem
m=canvas(); ts=fontset('be-vietnam-pro','300',int(20*SS)); sig='TRÀ NGUỘI'; tr=0.40*20*SS
ysig=y+ 26*SS; w=width(ts,sig,tr); xs=(1080*SS-w)/2; draw(m,ts,xs,ysig,sig,tr)
cov_sig=to_cov(m); md=canvas(); ImageDraw.Draw(md).ellipse((xs-22*SS,ysig-12*SS,xs-12*SS,ysig-2*SS),fill=255); cov_dot=to_cov(md)
p3=comp(bg,[(printed(c3d/0.835).clip(0,1)*0.98,INK),(printed(c3r/0.55).clip(0,1)*0.95,RED),
            (printed(cov_head)*0.95,SEC),(printed(cov_poem)*0.97,INK),(printed(cov_pred)*0.96,RED),
            (printed(cov_sig)*0.95,SEC),(printed(cov_dot),RED)])
print('poem W px',W/SS,'x0',x0/SS,'right',x0/SS+W/SS,'poem y end',y/SS,'sig y',ysig/SS)

def save(a,n): Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(n)
save(rd,'/tmp/mock/P1.png'); save(p2,'/tmp/mock/P2.png'); save(p3,'/tmp/mock/P3.png')
