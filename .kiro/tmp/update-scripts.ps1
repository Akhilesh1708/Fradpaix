$files = Get-ChildItem -Path "c:\Users\91901\Desktop\site" -Filter *.html |
  Where-Object { (Select-String -Path $_.FullName -Pattern 'treks-data\.js' -Quiet) -and $_.Name -notlike 'crm*' }

foreach ($f in $files) {
  $c = Get-Content $f.FullName -Raw
  if ($c -match 'supabase-config\.js') { continue }
  $new = '<script src="supabase-config.js"></script>' + "`r`n  " +
         '<script src="treks-data.js"></script>' + "`r`n  " +
         '<script type="module" src="fradpaix-data.js"></script>'
  $c = $c -replace '<script src="treks-data\.js"></script>', $new
  Set-Content -Path $f.FullName -Value $c -NoNewline
  Write-Host "updated: $($f.Name)"
}
