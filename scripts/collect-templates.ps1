$ErrorActionPreference='Stop'
$root='vendor/presentation/slideforge'
$revision='4d6bf3ea06e883ffb4956148b82c633310d8e02e'
$base="https://raw.githubusercontent.com/fanquanpp/slide-forge/$revision"
New-Item -Force -ItemType Directory $root | Out-Null
foreach ($name in 'LICENSE','templates/index.manifest.json'){
 $target=if($name -eq 'LICENSE'){'LICENSE'}else{'upstream-index.json'}
 if(!(Test-Path "$root/$target")){curl.exe -fsSL --retry 3 --retry-all-errors --max-time 20 "$base/$name" -o "$root/$target";if($LASTEXITCODE){throw $name}}
}
$index=Get-Content "$root/upstream-index.json" -Raw | ConvertFrom-Json
$list=Get-Content vendor/presentation/catalog-selection.json -Raw | ConvertFrom-Json
$decks=foreach($sel in $list){
 $found=$index.decks | Where-Object {$_.category -eq $sel[0] -and $_.style -eq $sel[1]} | Select-Object -First 1
 if(!$found){throw "Deck missing $sel"}
 [pscustomobject]@{id=$found.id; name=$found.category_name; style=$found.style_label; use=$sel[2]; industry=$sel[3]; color=$sel[4]; source="https://github.com/fanquanpp/slide-forge/blob/$revision/templates/$($found.file)"; url="$base/templates/$($found.file)"; file="$root/$($found.id).pptx"; pages=$found.slides}
}
$decks | ForEach-Object -ThrottleLimit 5 -Parallel {
 $valid=$false
 try {$z=[IO.Compression.ZipFile]::OpenRead($_.file);$valid=$null -ne $z.GetEntry('ppt/slides/slide1.xml');$z.Dispose()}catch{}
 if(!$valid){
   curl.exe --http1.1 -fsSL --retry 4 --retry-all-errors --max-time 20 $_.url -o $_.file
   if($LASTEXITCODE){throw "Download failed $($_.id)"}
   $z=[IO.Compression.ZipFile]::OpenRead($_.file);try{if(!$z.GetEntry('ppt/slides/slide1.xml')){throw "Invalid PowerPoint"}}finally{$z.Dispose()}
 }
}
$decks | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 "$root/selection.json"
$decks | Format-Table id,name,style
