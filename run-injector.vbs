' Antigravity 中文版 - 后台启动注入器（无窗口，独立进程）
' 用法: wscript.exe run-injector.vbs <调试端口>
Option Explicit
If WScript.Arguments.Count < 1 Then WScript.Quit 1

Dim sh, fso, dir, port, cmd
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

dir = fso.GetParentFolderName(WScript.ScriptFullName)
port = WScript.Arguments(0)

sh.CurrentDirectory = dir
cmd = "cmd /c set AGY_DEBUG_PORT=" & port & "&& node """ & dir & "\injector.js"""
' 0 = 隐藏窗口, False = 不等待
sh.Run cmd, 0, False
