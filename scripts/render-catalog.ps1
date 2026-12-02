$ErrorActionPreference='Stop'
$items=Get-Content vendor/presentation/slideforge/selection.json -Raw | ConvertFrom-Json
$root=Join-Path (Get-Location) 'bundle/catalog'
$powerpoint=New-Object -ComObject PowerPoint.Application
try {
 foreach($item in $items){
  $dir=Join-Path $root $item.id
  [IO.Directory]::CreateDirectory($dir) | Out-Null
  $inputPath=(Resolve-Path -LiteralPath $item.file).Path
  Copy-Item -LiteralPath $inputPath -Destination (Join-Path $dir 'original.pptx')
  $deck=$powerpoint.Presentations.Open($inputPath,$true,$false,$false)
  try {
   if($deck.Slides.Count -ne $item.pages){throw "Unexpected slide count $($item.id)"}
   foreach($i in 1,4,8,11){$deck.Slides.Item($i).Export((Join-Path $dir "$i.jpg"),'JPG',680,383)}
  } finally {$deck.Close()}
  $item.id
 }
} finally {[void][Runtime.InteropServices.Marshal]::ReleaseComObject($powerpoint)}
Copy-Item -LiteralPath 'vendor/presentation/slideforge/LICENSE' -Destination (Join-Path $root 'LICENSE.txt')
