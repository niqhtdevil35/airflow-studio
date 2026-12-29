using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.MemoryMappedFiles;
using System.Management;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

// Local, read-only companion. Only the embedded page and a fixed sensor query
// are served. No file path or process argument is accepted from the browser.
static class Desktop {
    const string Host = "127.0.0.1:17848";
    const string Url = "http://" + Host + "/";
    static readonly TcpListener Listener = new TcpListener(IPAddress.Loopback, 17848);
    static volatile string liquid;
    static volatile bool closing;
    static byte[] html;
    static readonly object guard = new object();
    static readonly Dictionary<string,string> Units = new Dictionary<string,string> {
        {"Temperature","°C"},{"Power","W"},{"Fan","RPM"},{"Clock","MHz"},{"Load","%"},{"Voltage","V"}
    };

    // HWiNFO shared sensors V2. Read a bounded snapshot; ignore a torn sample.
    static void ReadHWiNFO(List<object[]> rows) {
        using(var map=MemoryMappedFile.OpenExisting(@"Global\HWiNFO_SENS_SM2",MemoryMappedFileRights.Read))
        using(var view=map.CreateViewAccessor(0,0,MemoryMappedFileAccess.Read)) {
            if(view.Capacity<44 || view.ReadUInt32(0)!=0x53695748)return;
            long stamp=view.ReadInt64(12),start=view.ReadUInt32(32),stride=view.ReadUInt32(36),count=view.ReadUInt32(40);
            long sensors=view.ReadUInt32(20),record=view.ReadUInt32(24),number=view.ReadUInt32(28);
            if(sensors<44||record<8||record>4096||number>10000||sensors+record*number>view.Capacity)return;
            if(start<44 || stride<316 || stride>4096 || count>10000 || start+stride*count>view.Capacity)return;
            var batch=new List<object[]>();
            byte[] label=new byte[128];
            for(int i=0;i<count;i++){
                long pos=start+stride*i;
                uint kind=view.ReadUInt32(pos);
                string unit=kind==1?"°C":kind==3?"RPM":kind==5?"W":null;
                if(unit==null)continue;
                double value=view.ReadDouble(pos+284);
                if(double.IsNaN(value)||double.IsInfinity(value))continue;
                view.ReadArray(pos+12,label,0,128);
                string name=Encoding.Default.GetString(label).Split('\0')[0].Trim();
                long idx=view.ReadUInt32(pos+4);
                if(idx>=number)continue;
                long sensor=sensors+idx*record;
                if(name.Length>0)batch.Add(new object[]{"HWiNFO · "+name+" · "+view.ReadUInt32(sensor)+":"+view.ReadUInt32(sensor+4)+":"+view.ReadUInt32(pos+8),value,unit});
            }
            if(view.ReadInt64(12)==stamp)rows.AddRange(batch);
        }
    }
    static byte[] Sensors() {
        lock (guard) {
            var rows = new List<object[]>();
            var json = new JavaScriptSerializer();
            try {ReadHWiNFO(rows);}catch(IOException){}catch(UnauthorizedAccessException){}
            try {
                using (var query = new ManagementObjectSearcher(@"root\LibreHardwareMonitor", "SELECT Name,Value,SensorType,Identifier FROM Sensor")) {
                    query.Options.Timeout = TimeSpan.FromSeconds(2);
                    using (var result = query.Get()) foreach (ManagementObject row in result) using(row) {
                        string unit;
                        if (!Units.TryGetValue((string)row["SensorType"], out unit) || row["Value"] == null) continue;
                        double v=Convert.ToDouble(row["Value"]);
                        if (!double.IsInfinity(v) && !double.IsNaN(v)) rows.Add(new object[] {row["Name"] + " · " + row["Identifier"],v,unit});
                    }
                }
            } catch (ManagementException) {} catch (System.Runtime.InteropServices.COMException) {} catch (UnauthorizedAccessException) {}
            string path=liquid;
            if(path!=null) try {
                using(var p=Process.Start(new ProcessStartInfo(path,"--json status") {
                    UseShellExecute=false, CreateNoWindow=true,RedirectStandardOutput=true, StandardOutputEncoding=Encoding.UTF8,
                    WorkingDirectory=Path.GetDirectoryName(path)
                })) {
                    var output=p.StandardOutput.ReadToEndAsync();
                    if(!p.WaitForExit(3000)) p.Kill();
                    else if(p.ExitCode==0 && output.Wait(500)) {
                        foreach(var device in json.Deserialize<List<Dictionary<string,object>>>(output.Result)) {
                            foreach(Dictionary<string,object> value in (System.Collections.IEnumerable)device["status"]) {
                                if(value["value"] is string || value["value"]==null) continue;
                                rows.Add(new object[]{device["description"]+" · "+value["key"],Convert.ToDouble(value["value"]),value["unit"]});
                            }
                        }
                    }
                }
            } catch(Exception) { /* Unsupported USB devices must not suppress WMI readings. */ }
            return Encoding.UTF8.GetBytes(json.Serialize(rows));
        }
    }
    static byte[] Inventory() {
        var rows = new List<string[]>();
        foreach (string[] part in new [] {
            new [] {"CPU","Win32_Processor","Name"}, new [] {"GPU","Win32_VideoController","Name"},
            new [] {"Anakart","Win32_BaseBoard","Manufacturer,Product"},
            new [] {"RAM","Win32_PhysicalMemory","Manufacturer,PartNumber,Capacity,ConfiguredClockSpeed"},
            new [] {"Disk","Win32_DiskDrive","Model"}
        }) try {
            using (var query = new ManagementObjectSearcher("SELECT "+part[2]+" FROM "+part[1])) {
                query.Options.Timeout=TimeSpan.FromSeconds(3);
                using(var result=query.Get()) foreach(ManagementObject row in result) using(row) {
                    var fields=new List<string>();
                    foreach(string key in part[2].Split(',')) {
                        if(row[key]==null)continue;
                        string value=Convert.ToString(row[key]).Trim();
                        if(key=="Capacity")value=(Convert.ToDouble(row[key])/1073741824).ToString("0.#")+" GiB";
                        if(key=="ConfiguredClockSpeed")value+=" MT/s";
                        fields.Add(value);
                    }
                    if(fields.Count>0)rows.Add(new []{part[0],string.Join(" ",fields.ToArray())});
                }
            }
        } catch(ManagementException) {} catch(UnauthorizedAccessException) {} catch(System.Runtime.InteropServices.COMException) {}
        return Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(rows));
    }
    static void Handle(object state) {
        using(var client=(TcpClient)state) try {
            client.ReceiveTimeout=3000;client.SendTimeout=4000;
            using(var stream=client.GetStream()) {
                var bytes=new byte[8192];int n=0;
                while(n<bytes.Length){int ch=stream.ReadByte();if(ch<0)return;bytes[n++]=(byte)ch;
                    if(n>=4 && bytes[n-4]==13 && bytes[n-3]==10 && bytes[n-2]==13 && bytes[n-1]==10)break;}
                string[] lines=Encoding.ASCII.GetString(bytes,0,n).Split(new[]{"\r\n"},StringSplitOptions.None);
                bool host=false,allowed=false;
                foreach(string line in lines){
                    if(line.Equals("Host: "+Host,StringComparison.OrdinalIgnoreCase)) host=true;
                    if(line.Equals("X-Airflow: studio",StringComparison.OrdinalIgnoreCase))allowed=true;
                    if(line.StartsWith("Origin:",StringComparison.OrdinalIgnoreCase)&&line!="Origin: http://"+Host)return;
                }
                if(!host)return;
                bool page=lines[0]=="GET / HTTP/1.1",data=allowed&&lines[0]=="GET /sensors HTTP/1.1";
                bool hardware=allowed&&lines[0]=="GET /hardware HTTP/1.1";
                data=data||hardware;
                byte[] body=page?html:hardware?Inventory():data?Sensors():new byte[0];
                string headers="HTTP/1.1 "+(page||data?"200 OK":"404 Not Found")+"\r\nConnection: close\r\nCache-Control: no-store\r\nX-Frame-Options: DENY\r\nX-Content-Type-Options: nosniff\r\nContent-Type: "+(page?"text/html":"application/json")+"; charset=utf-8\r\nContent-Length: "+body.Length+"\r\n\r\n";
                byte[] head=Encoding.ASCII.GetBytes(headers);stream.Write(head,0,head.Length);stream.Write(body,0,body.Length);
            }
        } catch(Exception) { /* Browser disconnected or timed out. */ }
    }
    static void Listen(){
        while(!closing)try{ThreadPool.QueueUserWorkItem(Handle, Listener.AcceptTcpClient());}
        catch(SocketException){if(closing)return;}catch(ObjectDisposedException){return;}
    }
    [STAThread] static int Main(string[] args){
        bool check=args.Length==1&&args[0]=="--check";
        try {
            using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("studio.html"))using(var reader=new BinaryReader(s))html=reader.ReadBytes((int)s.Length);
            Listener.Start();new Thread(Listen){IsBackground=true}.Start();
            if(check)using(var wc=new WebClient()){
                wc.Proxy=null;wc.Headers.Add("X-Airflow","studio");
                if(wc.DownloadData(Url).Length!=html.Length || !wc.DownloadString(Url+"sensors").StartsWith("["))return 1;
                var found=new JavaScriptSerializer().Deserialize<string[][]>(wc.DownloadString(Url+"hardware"));
                return found.Length>0?0:2;
            }
            Application.EnableVisualStyles();
            var form=new Form{Text="Airflow Studio 6.0",Width=485,Height=220,StartPosition=FormStartPosition.CenterScreen,MaximizeBox=false,FormBorderStyle=FormBorderStyle.FixedDialog};
            var label=new Label{Text="Yerel uygulama açık · "+Url+"\r\n\r\nCanlı okuma: HWiNFO paylaşımlı bellek veya LibreHardwareMonitor.\r\nİsteğe bağlı: Güvendiğiniz liquidctl.exe dosyasını seçin.\r\nPencereyi kapattığınızda sensör bağlantısı durur.",Left=18,Top=15,Width=438,Height=98};
            var open=new Button{Text="Stüdyoyu aç",Left=18,Top=120,Width=190,Height=38};
            open.Click+=(s,e)=>Process.Start(Url);
            var usb=new Button{Text="liquidctl seç…",Left=224,Top=120,Width=219,Height=38};
            usb.Click+=(s,e)=>{
                if(liquid!=null){liquid=null;usb.Text="liquidctl seç…";return;}
                using(var chooser=new OpenFileDialog{Filter="liquidctl|liquidctl.exe",CheckFileExists=true})
                    if(chooser.ShowDialog()==DialogResult.OK && String.Equals(Path.GetFileName(chooser.FileName),"liquidctl.exe",StringComparison.OrdinalIgnoreCase)){
                        liquid=chooser.FileName;usb.Text="liquidctl bağlantısını kes";
                    }
            };
            form.Controls.AddRange(new Control[]{label,open,usb});
            if(Array.IndexOf(args,"--no-open")<0)form.Shown+=(s,e)=>open.PerformClick();
            Application.Run(form);return 0;
        }catch(Exception ex){if(!check)MessageBox.Show(ex.Message,"Airflow Studio");return 1;}
        finally{closing=true;Listener.Stop();}
    }
}
