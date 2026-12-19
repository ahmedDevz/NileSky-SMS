$ErrorActionPreference = 'Stop'
$root = 'C:\Users\dell\OneDrive\Desktop\NileSky'
$source = 'C:\Users\dell\AppData\Local\Temp\opencode\nilesky-deliv\run-premium.js'
$asset = 'C:\Users\dell\.codex\generated_images\01a26b4e-970f-70e0-bff8-7ea5c6b8ac37\exec-51506667-c873-46ee-8913-ebb9cfbf83db.png'
$assetOut = Join-Path $root 'deliverables\presentation\NileSky-Aircraft-Title.png'
Copy-Item -LiteralPath $asset -Destination $assetOut -Force
$code = [IO.File]::ReadAllText($source)
$code = $code.Replace('C:/Users/dell/AppData/Local/Temp/opencode/nilesky-deliv/aircraft.png', 'C:/Users/dell/OneDrive/Desktop/NileSky/deliverables/presentation/NileSky-Aircraft-Title.png')
$code = $code.Replace('x:0.8,y:1.35,w:7,h:1.0,fontSize:54', 'x:0.8,y:1.35,w:6.0,h:0.9,fontSize:48')
$code = $code.Replace('x:0.82,y:2.35,w:7.2,h:0.5,fontSize:20', 'x:0.82,y:2.30,w:5.7,h:0.75,fontSize:16')
$code = $code.Replace('x:0.82,y:3.4,w:7.5,h:0.4,fontSize:11', 'x:0.82,y:3.25,w:5.9,h:0.55,fontSize:9.5')
$code = $code.Replace('x:7.2,y:2.3,w:5.3,h:2.2', 'x:7.0,y:1.95,w:6.1,h:3.05')
$code = $code.Replace('x:0.8,y:2.9,w:7.4,h:1.0,fontSize:14', 'x:0.8,y:2.8,w:7.0,h:1.1,fontSize:12')
$code = $code.Replace('x:8.6,y:1.2,w:4.0,h:3.3', 'x:8.6,y:1.2,w:4.0,h:3.6')
$code = $code.Replace("xml=xml.replace('</p:cSld>','</p:cSld><p:transition", "xml=xml.replace('</p:clrMapOvr>','</p:clrMapOvr><p:transition")
$code = $code.Replace("x=x.replace('</p:cSld>','</p:cSld><p:transition", "x=x.replace('</p:clrMapOvr>','</p:clrMapOvr><p:transition")
[IO.File]::WriteAllText($source, $code, [Text.UTF8Encoding]::new($false))
Push-Location 'C:\Users\dell\AppData\Local\Temp\opencode\nilesky-deliv'
try { node $source } finally { Pop-Location }
