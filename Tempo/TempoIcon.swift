import AppKit
typealias F=CGFloat
let canvas=NSImage(size:NSSize(width:1024,height:1024))
canvas.lockFocus()
let ctx=NSGraphicsContext.current!
func tint(_ n:Int,_ a:F=1)->NSColor{NSColor(srgbRed:F(n>>16)/255,green:F(n>>8&255)/255,blue:F(n&255)/255,alpha:a)}
func circle(_ r:F,_ x:F=512,_ y:F=512)->NSBezierPath{NSBezierPath(ovalIn:NSRect(x:x-r,y:y-r,width:r*2,height:r*2))}
func shade(_ path:NSBezierPath,_ colors:[Int],_ angle:F = -90){
 NSGradient(colors:colors.map{tint($0)})!.draw(in:path,angle:angle)
}
func fill(_ path:NSBezierPath,_ n:Int,_ a:F=1){tint(n,a).setFill();path.fill()}
func stroke(_ path:NSBezierPath,_ n:Int,_ width:F,_ a:F=1){
 path.lineWidth=width;path.lineCapStyle = .round;tint(n,a).setStroke();path.stroke()
}
func shadow(_ radius:F,_ dy:F,_ alpha:F, _ draw:()->Void){
 ctx.saveGraphicsState()
 let sh=NSShadow();sh.shadowColor=tint(0x000811,alpha);sh.shadowOffset=NSSize(width:0,height:dy);sh.shadowBlurRadius=radius;sh.set()
 draw();ctx.restoreGraphicsState()
}
func box(_ d:F)->NSBezierPath{
 let r=NSRect(x:d,y:d,width:1024-2*d,height:1024-2*d)
 return NSBezierPath(roundedRect:r,xRadius:286-d,yRadius:286-d)
}
shadow(21,-13,0.38){fill(box(100),0x071921)}
shade(box(100),[0xa6f1d8,0x12665c,0x063e3d])
shade(box(105),[0x4ab79a,0x138472,0x065653,0x053c40],-65)
let fruit=NSBezierPath()
fruit.move(to:NSPoint(x:512,y:689))
fruit.curve(to:NSPoint(x:220,y:491),controlPoint1:NSPoint(x:366,y:743),controlPoint2:NSPoint(x:220,y:664))
fruit.curve(to:NSPoint(x:512,y:202),controlPoint1:NSPoint(x:220,y:312),controlPoint2:NSPoint(x:352,y:202))
fruit.curve(to:NSPoint(x:804,y:491),controlPoint1:NSPoint(x:672,y:202),controlPoint2:NSPoint(x:804,y:312))
fruit.curve(to:NSPoint(x:512,y:689),controlPoint1:NSPoint(x:804,y:664),controlPoint2:NSPoint(x:658,y:743))
fruit.close()
shadow(20,-12,0.28){fill(fruit,0xe6d4a9)}
shade(fruit,[0xfffef3,0xfff5dc,0xf5dfb6],-73)
let greens=NSBezierPath()
greens.move(to:NSPoint(x:312,y:742))
greens.curve(to:NSPoint(x:470,y:766),controlPoint1:NSPoint(x:357,y:776),controlPoint2:NSPoint(x:407,y:785))
greens.curve(to:NSPoint(x:417,y:839),controlPoint1:NSPoint(x:465,y:790),controlPoint2:NSPoint(x:440,y:824))
greens.curve(to:NSPoint(x:525,y:777),controlPoint1:NSPoint(x:472,y:835),controlPoint2:NSPoint(x:514,y:809))
greens.curve(to:NSPoint(x:633,y:840),controlPoint1:NSPoint(x:547,y:819),controlPoint2:NSPoint(x:591,y:838))
greens.curve(to:NSPoint(x:580,y:764),controlPoint1:NSPoint(x:607,y:816),controlPoint2:NSPoint(x:589,y:784))
greens.curve(to:NSPoint(x:712,y:742),controlPoint1:NSPoint(x:622,y:779),controlPoint2:NSPoint(x:666,y:766))
greens.curve(to:NSPoint(x:512,y:712),controlPoint1:NSPoint(x:632,y:752),controlPoint2:NSPoint(x:574,y:738))
greens.curve(to:NSPoint(x:312,y:742),controlPoint1:NSPoint(x:452,y:738),controlPoint2:NSPoint(x:390,y:751))
greens.close()
shade(greens,[0xf4ffd8,0xb6edbc],-80)
func point(_ angle:F,_ length:F)->NSPoint{
 let rad=angle*F.pi/180
 return NSPoint(x:512+length*sin(rad),y:451+length*cos(rad))
}
func line(_ a:NSPoint,_ b:NSPoint)->NSBezierPath{
 let p=NSBezierPath();p.move(to:a);p.line(to:b);return p
}
for angle:F in [0,90,180,270]{
 stroke(line(point(angle,184),point(angle,201)),0x147062,15,0.40)
}
let hands=line(point(305,116),point(0,0))
hands.line(to:point(44,154));hands.lineJoinStyle = .round
stroke(hands,0x095b54,45)
stroke(line(point(154,0),point(154,166)),0xff7143,15)
fill(circle(32,512,451),0x095b54)
fill(circle(13,512,451),0xff985b)
canvas.unlockFocus()
let bitmap=NSBitmapImageRep(data:canvas.tiffRepresentation!)!
try bitmap.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"build/icon.png"))
