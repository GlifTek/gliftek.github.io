"""GlifTek Victory Pixel: original hand-drawn display glyphs, 12 pixels tall."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from pathlib import Path
patterns={
'A':['..####..','.######.','###..###','##....##','##....##','########','########','##....##','##....##','##....##','##....##','##....##'],
'F':['########','########','###.....','###.....','###.....','#######.','#######.','###.....','###.....','###.....','###.....','###.....'],
'G':['.######.','########','##....##','##......','##......','##..####','##..####','##....##','##....##','##....##','########','.######.'],
'H':['##....##','##....##','##....##','##....##','##....##','########','########','##....##','##....##','##....##','##....##','##....##'],
'I':['###','###','###','###','###','###','###','###','###','###','###','###'],
'N':['###...###','####..###','####..###','#####.###','##.##.###','##.######','##..#####','##..#####','##...####','##...####','##....###','##....###'],
'P':['#######.','########','##....##','##....##','##....##','########','#######.','##......','##......','##......','##......','##......'],
'R':['#######.','########','##....##','##....##','##....##','########','#######.','##..###.','##..###.','##...###','##...###','##....##'],
'S':['.######.','########','##....##','##......','##......','#######.','.#######','......##','......##','##....##','########','.######.'],
'T':['########','########','..####..','..####..','..####..','..####..','..####..','..####..','..####..','..####..','..####..','..####..'],
'W':['##.......##','##.......##','##.......##','##.......##','##...#...##','##..###..##','##..###..##','##.##.##.##','##.##.##.##','.###...###.','.###...###.','..##...##..'],
'exclam':['###','###','###','###','###','###','###','.##','.##','...','.##','.##'],
}
X,Y=69,64
def glyph(rows):
 assert len(rows)==12 and len(set(map(len,rows)))==1
 pixels={(x+(11-i)//3,11-i) for i,row in enumerate(rows) for x,v in enumerate(row) if v=='#'}
 edges=set()
 for x,y in pixels:
  pts=[(x,y),(x,y+1),(x+1,y+1),(x+1,y)]
  for a,b in zip(pts,pts[1:]+pts[:1]):
   if (b,a) in edges:edges.remove((b,a))
   else:edges.add((a,b))
 pen=TTGlyphPen(None)
 while edges:
  first,cur=min(edges);edges.remove((first,cur));path=[first,cur];prev=first
  while cur!=first:
   options=[b for a,b in edges if a==cur]
   assert options
   dx,dy=cur[0]-prev[0],cur[1]-prev[1]
   def rank(p):
    ex,ey=p[0]-cur[0],p[1]-cur[1]
    cross=dx*ey-dy*ex;dot=dx*ex+dy*ey
    return (cross<0,dot>0,cross>0)
   nxt=max(options,key=rank);edges.remove((cur,nxt));path.append(nxt);prev,cur=cur,nxt
  points=path[:-1];corners=[]
  for j,a in enumerate(points):
   b=points[j-1];c=points[(j+1)%len(points)]
   if (a[0]-b[0])*(c[1]-a[1])!=(a[1]-b[1])*(c[0]-a[0]):corners.append(a)
  if not corners:continue
  conv=lambda p:(p[0]*X+12,p[1]*Y)
  pen.moveTo(conv(corners[0]))
  for p in corners[1:]:pen.lineTo(conv(p))
  pen.closePath()
 return pen.glyph(),min((x*X+12 for x,y in pixels),default=0)
fb=FontBuilder(1000,isTTF=True)
order=['.notdef','space',*patterns];fb.setupGlyphOrder(order)
fb.setupCharacterMap({32:'space',33:'exclam',**{ord(c):c for c in patterns if len(c)==1}})
blank=TTGlyphPen(None).glyph()
g={'.notdef':blank,'space':blank};metrics={'.notdef':(550,0),'space':(240,0)}
for n,rows in patterns.items():
 g[n],lb=glyph(rows);metrics[n]=(len(rows[0])*X+94,lb)
fb.setupGlyf(g);fb.setupHorizontalMetrics(metrics);fb.setupHorizontalHeader(ascent=900,descent=-100)
fb.setupNameTable({'familyName':'GlifTek Victory','styleName':'Heavy Italic','uniqueFontIdentifier':'GlifTekVictoryPixel-HeavyItalic-2','fullName':'GlifTek Victory Pixel Heavy Italic','psName':'GlifTekVictoryPixel-HeavyItalic','version':'Version 2.0','copyright':'Original pixel lettering for GlifTek Combat Dojo.'})
fb.setupOS2(sTypoAscender=900,sTypoDescender=-100,usWinAscent=900,usWinDescent=100,usWeightClass=900,fsSelection=1)
fb.setupPost(italicAngle=-14);fb.font['head'].macStyle=3;fb.setupMaxp()
fb.font.flavor='woff'
out=Path(__file__).with_name('gliftek-victory.woff');fb.save(out)
print(out,out.stat().st_size)
