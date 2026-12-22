// ตัวช่วยคุมจอบน Windows: PowerShell ตัวเดียวเปิดค้างไว้ รับคำสั่งทีละบรรทัดทาง stdin (งานจริงอยู่ในโค้ด C# ด้านล่าง คอมไพล์ครั้งเดียวตอนเปิด)
// เดิมเปิด powershell.exe ใหม่ทุกคลิก แล้วรอเวลาตายตัว 250 + 600 ms · ตอนนี้คลิกทันที แล้วรอจนจอนิ่งจริง
// โค้ด C# ต้องใช้ได้กับคอมไพเลอร์ C# 5 ของ Windows PowerShell 5.1 (ห้าม $"" · ?. · => ที่ระดับเมธอด) และห้ามมีบรรทัดที่ขึ้นต้นด้วย '@
const CS = String.raw`
using System;using System.Collections.Generic;using System.Diagnostics;using System.Drawing;using System.Drawing.Imaging;using System.IO;using System.Runtime.InteropServices;using System.Text;using System.Threading;using System.Reflection;using System.Windows.Automation;
public class KyberHost{
[StructLayout(LayoutKind.Sequential)]struct MI{public int dx,dy;public int d;public uint f,t;public IntPtr e;}
[StructLayout(LayoutKind.Sequential)]struct KI{public ushort v,s;public uint f,t;public IntPtr e;}
[StructLayout(LayoutKind.Explicit)]struct UN{[FieldOffset(0)]public MI m;[FieldOffset(0)]public KI k;}
[StructLayout(LayoutKind.Sequential)]struct IN{public uint t;public UN u;}
[StructLayout(LayoutKind.Sequential)]struct PT{public int x,y;}
[StructLayout(LayoutKind.Sequential)]struct LI{public uint n,t;}
[StructLayout(LayoutKind.Sequential)]struct CI{public int n,f;public IntPtr h;public PT p;}
[DllImport("user32.dll")]static extern bool SetProcessDPIAware();
[DllImport("user32.dll")]static extern int GetSystemMetrics(int i);
[DllImport("user32.dll")]static extern bool SetCursorPos(int x,int y);
[DllImport("user32.dll")]static extern bool GetCursorPos(out PT p);
[DllImport("user32.dll",SetLastError=true)]static extern uint SendInput(uint n,IN[] a,int s);
[DllImport("user32.dll")]static extern bool GetLastInputInfo(ref LI l);
[DllImport("user32.dll")]static extern short GetAsyncKeyState(int v);
[DllImport("user32.dll")]static extern uint MapVirtualKey(uint c,uint t);
[DllImport("user32.dll")]static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")]static extern IntPtr GetWindow(IntPtr h,uint c);
[DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr h);
[DllImport("user32.dll")]static extern bool BringWindowToTop(IntPtr h);
[DllImport("user32.dll")]static extern bool AttachThreadInput(uint a,uint b,bool on);
[DllImport("kernel32.dll")]static extern uint GetCurrentThreadId();
[DllImport("user32.dll")]static extern bool IsIconic(IntPtr h);
[DllImport("user32.dll")]static extern bool IsWindow(IntPtr h);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
[DllImport("user32.dll")]static extern IntPtr GetDC(IntPtr h);
[DllImport("user32.dll")]static extern int ReleaseDC(IntPtr h,IntPtr d);
[DllImport("user32.dll")]static extern bool GetCursorInfo(ref CI c);
[DllImport("user32.dll")]static extern IntPtr LoadCursor(IntPtr i,int n);
[DllImport("gdi32.dll")]static extern bool StretchBlt(IntPtr d,int x,int y,int w,int h,IntPtr s,int sx,int sy,int sw,int sh,uint r);
[DllImport("gdi32.dll")]static extern int SetStretchBltMode(IntPtr d,int m);
[DllImport("gdi32.dll")]static extern bool SetBrushOrgEx(IntPtr d,int x,int y,IntPtr p);
const int TW=320,TH=180;
static int W,H;static uint inj;static uint real;static bool hasReal;static byte[] seen,before;static PT mine;
static int Sz=Marshal.SizeOf(typeof(IN));
static object Com(object o,string n,BindingFlags f,params object[] a){return o.GetType().InvokeMember(n,f,null,o,a);}
static string Apps(){BindingFlags g=BindingFlags.GetProperty,m=BindingFlags.InvokeMethod;object sh=Activator.CreateInstance(System.Type.GetTypeFromProgID("Shell.Application")),it=Com(Com(sh,"NameSpace",m,"shell:AppsFolder"),"Items",m);int n=Math.Min(800,Convert.ToInt32(Com(it,"Count",g)));StringBuilder s=new StringBuilder();for(int i=0;i<n;i++){try{object o=Com(it,"Item",m,i);s.Append(Com(o,"Name",g)).Append('\t').Append(Com(o,"Path",g)).Append('\n');}catch{}}return s.ToString();}
static uint Now(){return (uint)Environment.TickCount;}
static bool Is(IntPtr h){for(int i=0;i<15;i++){if(GetForegroundWindow()==h)return true;Thread.Sleep(10);}return false;}
static bool Front(IntPtr h){if(GetForegroundWindow()==h)return true;IN[] n=new IN[1];n[0].t=0;SendInput(1,n,Sz);SetForegroundWindow(h);if(Is(h))return true;uint p,me=GetCurrentThreadId(),fg=GetWindowThreadProcessId(GetForegroundWindow(),out p);bool on=fg!=0&&fg!=me&&AttachThreadInput(me,fg,true);BringWindowToTop(h);SetForegroundWindow(h);if(on)AttachThreadInput(me,fg,false);return Is(h);}
static string B64(string s){return Convert.ToBase64String(Encoding.UTF8.GetBytes(s??""));}
static string Un(string s){return Encoding.UTF8.GetString(Convert.FromBase64String(s));}
static void Mark(){inj=Now();GetCursorPos(out mine);}
static void Look(){LI l=new LI();l.n=8;if(GetLastInputInfo(ref l)&&(int)(l.t-inj)>45){real=l.t;hasReal=true;}}
static void Size(){W=GetSystemMetrics(0);H=GetSystemMetrics(1);}
static void Btn(uint f,int d){IN[] a=new IN[1];a[0].t=0;a[0].u.m.f=f;a[0].u.m.d=d;SendInput(1,a,Sz);}
static void Press(uint dn,uint up){Btn(dn,0);Thread.Sleep(18);Btn(up,0);}
static bool Ext(int v){return (v>=33&&v<=40)||v==45||v==46||v==91||v==92||v==93||v==111||v==144;}
static void Key(int v,bool up){IN[] a=new IN[1];a[0].t=1;a[0].u.k.v=(ushort)v;a[0].u.k.s=(ushort)MapVirtualKey((uint)v,0);a[0].u.k.f=(uint)((up?2:0)|(Ext(v)?1:0));SendInput(1,a,Sz);}
static void Type(string s){int n=0;foreach(char c in s){if(c=='\r')continue;if(c=='\n'){Key(13,false);Key(13,true);Thread.Sleep(12);continue;}if(c=='\t'){Key(9,false);Key(9,true);continue;}
IN[] a=new IN[2];for(int i=0;i<2;i++){a[i].t=1;a[i].u.k.s=c;a[i].u.k.f=(uint)(4|(i==1?2:0));}SendInput(2,a,Sz);if(++n%16==0)Thread.Sleep(6);}}
static Bitmap Grab(int w,int h){Bitmap b=new Bitmap(w,h,PixelFormat.Format24bppRgb);IntPtr s=GetDC(IntPtr.Zero);try{using(Graphics g=Graphics.FromImage(b)){IntPtr d=g.GetHdc();SetStretchBltMode(d,4);SetBrushOrgEx(d,0,0,IntPtr.Zero);StretchBlt(d,0,0,w,h,s,0,0,W,H,0x00CC0020);g.ReleaseHdc(d);}}finally{ReleaseDC(IntPtr.Zero,s);}return b;}
static byte[] Thumb(){using(Bitmap b=Grab(TW,TH)){BitmapData d=b.LockBits(new Rectangle(0,0,TW,TH),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);byte[] r=new byte[d.Stride*TH];Marshal.Copy(d.Scan0,r,0,r.Length);b.UnlockBits(d);byte[] o=new byte[TW*TH];for(int y=0;y<TH;y++)for(int x=0;x<TW;x++){int i=y*d.Stride+x*3;o[y*TW+x]=(byte)((r[i]+r[i+1]*2+r[i+2])>>2);}return o;}}
static int Diff(byte[] a,byte[] b){if(a==null||b==null)return TW*TH;int n=0;for(int i=0;i<a.Length;i++){int d=a[i]-b[i];if(d>9||d<-9)n++;}return n;}
static bool Busy(){CI c=new CI();c.n=Marshal.SizeOf(typeof(CI));if(!GetCursorInfo(ref c))return false;return c.h==LoadCursor(IntPtr.Zero,32514)||c.h==LoadCursor(IntPtr.Zero,32650);}
static int[] Settle(int first,int max){Stopwatch w=Stopwatch.StartNew();byte[] p=Thumb();int ch=Diff(before,p),still=0;while(w.ElapsedMilliseconds<max){Thread.Sleep(30);byte[] c=Thumb();int d=Diff(p,c);p=c;ch=Math.Max(ch,Diff(before,c));still=d<=60?still+1:0;if(still>=2&&(ch>12||w.ElapsedMilliseconds>=first)&&!Busy())break;}return new int[]{(int)w.ElapsedMilliseconds,ch};}
static string Title(IntPtr h){StringBuilder s=new StringBuilder(300);GetWindowText(h,s,300);return s.ToString();}
static string Proc(int id){try{return Process.GetProcessById(id).ProcessName;}catch{return "";}}
static string Clean(string s){if(s==null)return "";s=s.Replace('\r',' ').Replace('\n',' ').Replace('\t',' ').Replace('|',' ');return s.Length>160?s.Substring(0,160):s;}
static string Kind(AutomationElement e){return e.Current.ControlType.ProgrammaticName.Replace("ControlType.","");}
static string Info(AutomationElement e){IntPtr f=GetForegroundWindow();uint pid;GetWindowThreadProcessId(f,out pid);string t="",n="",a="",p="";bool pw=false;if(e!=null){try{AutomationElement q=e;for(int i=0;i<4&&q!=null;i++){string k=Kind(q);if(i==0||k=="Button"||k=="MenuItem"||k=="Hyperlink"||k=="SplitButton"||k=="ListItem"||k=="TabItem"||k=="CheckBox"||k=="RadioButton"){if(i==0||n==""||k!="ListItem"){t=k;string nn=Clean(q.Current.Name);if(nn!="")n=nn;a=Clean(q.Current.AutomationId);}pw=pw||q.Current.IsPassword;p=Proc(q.Current.ProcessId);if(i>0||k=="Button"||k=="MenuItem"||k=="Hyperlink"||k=="SplitButton"||k=="Edit")break;}q=TreeWalker.ControlViewWalker.GetParent(q);}}catch{}}
return t+"|"+n+"|"+(pw?"1":"0")+"|"+(p==""?Proc((int)pid):p)+"|"+Clean(Title(f))+"|"+a;}
delegate string Fn();
static string Within(int ms,Fn f){string r=null;Exception x=null;Thread t=new Thread(delegate(){try{r=f();}catch(Exception e){x=e;}});t.IsBackground=true;t.SetApartmentState(ApartmentState.MTA);t.Start();if(!t.Join(ms))throw new Exception("timeout");if(x!=null)throw x;return r;}
static void Add(StringBuilder o,AutomationElement root,Condition c,ref int n){foreach(AutomationElement e in root.FindAll(TreeScope.Descendants,c)){if(n>=220)return;System.Windows.Rect r=e.Cached.BoundingRectangle;if(e.Cached.IsOffscreen||r.IsEmpty||r.Width<=0||r.Height<=0)continue;n++;o.Append('\n').Append(e.Cached.ControlType.ProgrammaticName.Replace("ControlType.","")).Append('|').Append(Clean(e.Cached.Name)).Append('|').Append((int)(r.X+r.Width/2)).Append('|').Append((int)(r.Y+r.Height/2));}}
static string Els(){IntPtr f=GetForegroundWindow();StringBuilder o=new StringBuilder("WINDOW|"+Clean(Title(f)));ControlType[] ts={ControlType.Button,ControlType.Edit,ControlType.MenuItem,ControlType.ListItem,ControlType.TabItem,ControlType.CheckBox,ControlType.ComboBox,ControlType.Hyperlink,ControlType.TreeItem,ControlType.RadioButton,ControlType.SplitButton,ControlType.DataItem,ControlType.Slider,ControlType.Spinner,ControlType.Document};
Condition[] cs=new Condition[ts.Length];for(int i=0;i<ts.Length;i++)cs[i]=new PropertyCondition(AutomationElement.ControlTypeProperty,ts[i]);Condition any=new OrCondition(cs);CacheRequest cr=new CacheRequest();cr.Add(AutomationElement.NameProperty);cr.Add(AutomationElement.ControlTypeProperty);cr.Add(AutomationElement.BoundingRectangleProperty);cr.Add(AutomationElement.IsOffscreenProperty);cr.AutomationElementMode=AutomationElementMode.None;int n=0;
foreach(AutomationElement m in AutomationElement.RootElement.FindAll(TreeScope.Children,new OrCondition(new PropertyCondition(AutomationElement.ClassNameProperty,"#32768"),new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Menu),new PropertyCondition(AutomationElement.ClassNameProperty,"Xaml_WindowedPopupClass"))))using(cr.Activate())Add(o,m,any,ref n);
if(f!=IntPtr.Zero){AutomationElement w=AutomationElement.FromHandle(f);using(cr.Activate())Add(o,w,any,ref n);}return o.ToString();}
static string Run(string[] a){switch(a[1]){
case "ping":return "pong";
case "size":Size();return W+"\t"+H;
case "begin":Size();hasReal=false;Mark();before=seen=Thumb();return "";
case "user":{Look();PT p;GetCursorPos(out p);int far=Math.Abs(p.x-mine.x)+Math.Abs(p.y-mine.y);return (hasReal?((int)(Now()-real)).ToString():"-1")+"\t"+far+"\t"+Diff(seen,Thumb());}
case "base":before=Thumb();return "";
case "click":{int n=int.Parse(a[5]);uint d=a[4]=="r"?8u:a[4]=="m"?32u:2u;SetCursorPos(int.Parse(a[2]),int.Parse(a[3]));Thread.Sleep(22);for(int i=0;i<n;i++){Press(d,d*2);if(i<n-1)Thread.Sleep(45);}Mark();return "";}
case "move":SetCursorPos(int.Parse(a[2]),int.Parse(a[3]));Mark();return "";
case "drag":{int x=int.Parse(a[2]),y=int.Parse(a[3]),u=int.Parse(a[4]),v=int.Parse(a[5]);SetCursorPos(x,y);Thread.Sleep(40);Btn(2,0);try{Thread.Sleep(90);for(int i=1;i<=14;i++){SetCursorPos(x+(u-x)*i/14,y+(v-y)*i/14);Thread.Sleep(14);}Thread.Sleep(60);}finally{Btn(4,0);Mark();}return "";}
case "wheel":{SetCursorPos(int.Parse(a[2]),int.Parse(a[3]));Thread.Sleep(18);int k=int.Parse(a[4]);for(int i=0;i<Math.Abs(k);i++){Btn(0x800,k>0?-120:120);Thread.Sleep(9);}Mark();return "";}
case "text":Type(Un(a[2]));Mark();return "";
case "keys":{string[] v=a[2].Split(',');int i=0;try{for(;i<v.Length;i++)Key(int.Parse(v[i]),false);Thread.Sleep(22);}finally{for(i--;i>=0;i--)Key(int.Parse(v[i]),true);Mark();}return "";}
case "down":{foreach(string v in a[2].Split(','))if((GetAsyncKeyState(int.Parse(v))&0x8000)==0)return "0";return "1";}
case "settle":{int[] r=Settle(int.Parse(a[2]),int.Parse(a[3]));return r[0]+"\t"+r[1];}
case "shot":{Size();int w=Math.Min(int.Parse(a[2]),W),h=(int)Math.Round((double)H*w/W);using(Bitmap b=Grab(w,h))using(MemoryStream m=new MemoryStream()){ImageCodecInfo j=null;foreach(ImageCodecInfo c in ImageCodecInfo.GetImageEncoders())if(c.MimeType=="image/jpeg")j=c;EncoderParameters q=new EncoderParameters(1);q.Param[0]=new EncoderParameter(System.Drawing.Imaging.Encoder.Quality,long.Parse(a[3]));b.Save(m,j,q);seen=Thumb();long s=0;foreach(byte t in seen)s+=t;return w+"\t"+h+"\t"+W+"\t"+H+"\t"+(s/seen.Length)+"\t"+Convert.ToBase64String(m.ToArray());}}
case "at":{int x=int.Parse(a[2]),y=int.Parse(a[3]);return B64(Within(900,delegate(){return Info(AutomationElement.FromPoint(new System.Windows.Point(x,y)));}));}
case "focus":return B64(Within(900,delegate(){return Info(AutomationElement.FocusedElement);}));
case "apps":return B64(Apps());
case "els":return B64(Within(6000,Els));
case "open":{ProcessStartInfo i=new ProcessStartInfo(Un(a[2]));i.UseShellExecute=true;Process.Start(i);return "";}
case "fg":{IntPtr fw=GetForegroundWindow();return fw.ToInt64()+"\t"+B64(Title(fw))+"\t"+(GetWindow(fw,4)==IntPtr.Zero?"0":"1");}
case "front":{IntPtr h=new IntPtr(long.Parse(a[2]));if(!IsWindow(h)||IsIconic(h))return "0";bool ok=Front(h);Mark();return ok?"1":"0";}
}throw new Exception("unknown op");}
public static void Loop(){SetProcessDPIAware();Size();Mark();Stream si=Console.OpenStandardInput();StreamReader r=new StreamReader(si,new UTF8Encoding(false));StreamWriter w=new StreamWriter(Console.OpenStandardOutput(),new UTF8Encoding(false));w.AutoFlush=true;w.WriteLine("0\tready");string l;while((l=r.ReadLine())!=null){string[] a=l.Split('\t');if(a.Length<2)continue;string o;try{o="ok\t"+Run(a);}catch(Exception e){o="err\t"+B64(e.Message);}w.WriteLine(a[0]+"\t"+o);}}
}`;
const HOST_PS = `$ErrorActionPreference='Stop';Add-Type -ReferencedAssemblies System.Drawing,WindowsBase,UIAutomationClient,UIAutomationTypes -TypeDefinition @'\n${CS}\n'@;[KyberHost]::Loop()`;

const b64 = s => Buffer.from(String(s), 'utf8').toString('base64'), un64 = s => Buffer.from(String(s || ''), 'base64').toString('utf8');
// คุยกับตัวช่วย: call(op, ...args) → ช่องคำตอบ (อาร์เรย์ข้อความ) · ตัวช่วยตาย/ค้าง = ปิดทิ้ง เปิดใหม่เองครั้งถัดไป · ไม่ได้ใช้ idleMs = ปิดคืนหน่วยความจำ
function makeHost({ spawn, idleMs = 10 * 60e3, startMs = 25e3, log = () => {} } = {}) {
  let p = null, ready = null, seq = 0, buf = '', idle = null; const wait = new Map();
  const drop = why => {
    const q = p; p = null; ready = null; buf = ''; clearTimeout(idle);
    for (const w of wait.values()) { clearTimeout(w.t); w.no(new Error(why)); } wait.clear();
    try { q?.kill(); } catch { /* ปิดไปแล้ว */ }
  };
  const start = () => ready ||= new Promise((ok, no) => {
    const q = p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', HOST_PS], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let errs = ''; const t = setTimeout(() => { no(new Error('ตัวช่วยคุมจอเปิดไม่ทัน')); if (p === q) drop('ตัวช่วยคุมจอเปิดไม่ทัน'); }, startMs);
    const dead = m => { clearTimeout(t); const why = 'ตัวช่วยคุมจอปิดตัว' + (m || errs ? ': ' + String(m || errs).replace(/\s+/g, ' ').slice(0, 300) : ''); no(new Error(why)); if (p === q) { log(why); drop(why); } };
    q.on('error', e => dead(e.message)); q.on('exit', () => dead()); q.stdin.on('error', () => {});
    q.stderr.setEncoding('utf8'); q.stderr.on('data', d => { errs = (errs + d).slice(-1500); });
    q.stdout.setEncoding('utf8'); q.stdout.on('data', d => {
      if (p !== q) return; buf += d;
      for (let i; (i = buf.indexOf('\n')) >= 0;) {
        const f = buf.slice(0, i).replace(/\r$/, '').split('\t'); buf = buf.slice(i + 1);
        if (f[1] === 'ready') { clearTimeout(t); ok(); continue; }
        const w = wait.get(f[0]); if (!w) continue; wait.delete(f[0]); clearTimeout(w.t);
        if (f[1] === 'ok') w.ok(f.slice(2)); else w.no(new Error(un64(f[2])));
      }
    });
  });
  const call = async (op, ...args) => {
    await start(); clearTimeout(idle); idle = setTimeout(() => { if (!wait.size) drop('พัก'); }, idleMs); idle.unref?.();
    const id = String(++seq), ms = op === 'els' ? 9e3 : op === 'text' ? 60e3 : 14e3;
    return new Promise((ok, no) => {
      wait.set(id, { ok, no, t: setTimeout(() => { log('ตัวช่วยคุมจอค้างที่ ' + op); drop('ตัวช่วยคุมจอค้าง (' + op + ')'); }, ms) });
      p.stdin.write([id, op, ...args].join('\t') + '\n');
    });
  };
  const info = s => { const [type = '', name = '', pw = '0', app = '', title = '', id = ''] = un64(s).split('|'); return { type, name: name.trim(), password: pw === '1', app, title, id }; };
  return {
    start, call, close: () => drop('ปิดแล้ว'), alive: () => !!p,
    text: s => call('text', b64(s)), open: t => call('open', b64(t)),
    at: async (x, y) => info((await call('at', x, y))[0]), focus: async () => info((await call('focus'))[0]),
    elements: async () => un64((await call('els'))[0]),
    shot: async (w = 1280, q = 70) => { const r = await call('shot', w, q); return { w: +r[0], h: +r[1], W: +r[2], H: +r[3], bright: +r[4], image: 'data:image/jpeg;base64,' + r[5] }; },
    user: async () => { const r = await call('user'); return { quiet: +r[0], far: +r[1], diff: +r[2] }; },
    size: async () => { const r = await call('size'); return { W: +r[0], H: +r[1] }; },
    fg: async () => { const r = await call('fg'); return { id: r[0], title: un64(r[1]), dialog: r[2] === '1' }; }, front: async id => (await call('front', id))[0] === '1',
    apps: async () => un64((await call('apps'))[0]).split('\n').filter(Boolean).map(l => { const [name, id = ''] = l.split('\t'); return { name: name.trim(), id }; }).filter(a => a.name && a.id),
    down: async codes => (await call('down', codes.join(',')))[0] === '1',
    settle: async (first, max) => { const r = await call('settle', first, max); return { ms: +r[0], changed: +r[1] }; },
  };
}
module.exports = { makeHost, HOST_PS };
