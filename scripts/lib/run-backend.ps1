# Foreground runner started (detached) by restart-backend.ps1.
# Same command as %USERPROFILE%\tools\serp-logs\start-backend.ps1, but for the given backend folder.
param(
  [Parameter(Mandatory = $true)][string]$BackendDir,
  [Parameter(Mandatory = $true)][string]$LogFile,
  [Parameter(Mandatory = $true)][string]$JavaHome
)
$env:JAVA_HOME = $JavaHome
$env:Path = "$JavaHome\bin;$env:USERPROFILE\tools\apache-maven-3.8.8\bin;$env:Path"
$env:MAVEN_OPTS = '-Xmx256m'
Set-Location $BackendDir
mvn -B -Pdev spring-boot:run "-Dspring-boot.run.jvmArguments=-Xmx768m" *>&1 | Tee-Object -FilePath $LogFile
