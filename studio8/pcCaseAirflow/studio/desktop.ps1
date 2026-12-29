$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    $version=if($env:AIRFLOW_VERSION){$env:AIRFLOW_VERSION}else{'8.0-rc'}
    $dir=if($env:AIRFLOW_BUILD_DIR){$env:AIRFLOW_BUILD_DIR}else{"..\..\out\$version"}
    $src=Join-Path $dir 'Launcher.cs'
    (Get-Content Desktop.cs -Raw -Encoding UTF8).Replace('Airflow Studio 6.0',"Airflow Studio $version") | Set-Content $src -Encoding UTF8
    & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize+ /codepage:65001 /reference:System.Management.dll /reference:System.Web.Extensions.dll /reference:System.Windows.Forms.dll "/resource:$dir\pc_airflow_studio.html,studio.html" "/out:$dir\AirflowStudio.exe" $src
    if ($LASTEXITCODE -ne 0) { throw 'Desktop build failed' }
    Remove-Item $src
} finally { Pop-Location }
