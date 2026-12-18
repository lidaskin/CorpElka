@echo off
cd /d "%~dp0"
start "" /b node -e "const url='http://127.0.0.1:8787';let tries=0;async function open(){try{await fetch(url);require('child_process').execFile('explorer.exe',[url])}catch{if(++tries<20)setTimeout(open,300)}}open()"
node server.js
pause
