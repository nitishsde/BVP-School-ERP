@echo off
setlocal
cd /d "%~dp0"
set "JAR=%USERPROFILE%\.m2\repository\com\mysql\mysql-connector-j\8.3.0\mysql-connector-j-8.3.0.jar"
set "JAVA=java"
if exist "%JAVA_HOME%\bin\java.exe" set "JAVA=%JAVA_HOME%\bin\java.exe"
if exist "C:\Program Files\Java\jdk-27.0.1.1\bin\java.exe" set "JAVA=C:\Program Files\Java\jdk-27.0.1.1\bin\java.exe"
if not exist "%JAR%" (
 echo Reload Maven in IntelliJ first. MySQL Connector/J 8.3.0 is missing.
 pause
 exit /b 1
)
"%JAVA%" -cp "%JAR%" CheckBvp.java
pause
