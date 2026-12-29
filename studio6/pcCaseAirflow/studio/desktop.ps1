$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize+ /codepage:65001 /reference:System.Management.dll /reference:System.Web.Extensions.dll /reference:System.Windows.Forms.dll /resource:..\pc_airflow_studio.html,studio.html /out:..\..\AirflowStudio.exe Desktop.cs
    if ($LASTEXITCODE -ne 0) { throw 'Desktop build failed' }
} finally { Pop-Location }
