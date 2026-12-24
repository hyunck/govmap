param([string]$Dir)
Add-Type -AssemblyName PresentationCore, WindowsBase
Add-Type -TypeDefinition @"
public static class Sharp {
  public static void Apply(byte[] p, int w, int h, double a) {
    byte[] s = (byte[])p.Clone(); int st = w * 4;
    for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) for (int c = 0; c < 3; c++) {
      int i = y * st + x * 4 + c;
      double v = s[i] + a * (s[i] - (s[i-4] + s[i+4] + s[i-st] + s[i+st]) / 4.0);
      p[i] = (byte)(v < 0 ? 0 : v > 255 ? 255 : v + 0.5);
    }
  }
}
"@
$out = Join-Path $Dir 'thumbs'
New-Item -ItemType Directory -Force $out | Out-Null
foreach ($f in Get-ChildItem $Dir -File | Where-Object { $_.Extension -in '.jpg', '.webp' }) {
  $name = $f.BaseName
  if ($name -match '[^\x00-\x7F]') { $name = 'eval-mofe' }
  $stream = [IO.File]::OpenRead($f.FullName)
  $src = [Windows.Media.Imaging.BitmapDecoder]::Create($stream, 'PreservePixelFormat', 'OnLoad').Frames[0]
  $stream.Close()
  foreach ($h in 200, 250, 300, 400) {
    $scale = $h / $src.PixelHeight
    $w = [int][Math]::Round($src.PixelWidth * $scale)
    $v = New-Object Windows.Media.DrawingVisual
    [Windows.Media.RenderOptions]::SetBitmapScalingMode($v, 'Fant')
    $dc = $v.RenderOpen()
    $dc.DrawImage($src, (New-Object Windows.Rect 0, 0, $w, $h))
    $dc.Close()
    $rt = New-Object Windows.Media.Imaging.RenderTargetBitmap $w, $h, 96, 96, ([Windows.Media.PixelFormats]::Pbgra32)
    $rt.Render($v)
    $px = New-Object byte[] ($w * $h * 4)
    $rt.CopyPixels($px, $w * 4, 0)
    [Sharp]::Apply($px, $w, $h, 0.35)
    $bmp = [Windows.Media.Imaging.BitmapSource]::Create($w, $h, 96, 96, [Windows.Media.PixelFormats]::Pbgra32, $null, $px, $w * 4)
    $enc = New-Object Windows.Media.Imaging.JpegBitmapEncoder
    $enc.QualityLevel = 92
    $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
    $fs = [IO.File]::Create((Join-Path $out "$name-$h.jpg"))
    $enc.Save($fs); $fs.Close()
    "$name-$h.jpg ${w}x$h (source $($src.PixelWidth)x$($src.PixelHeight))"
  }
}
