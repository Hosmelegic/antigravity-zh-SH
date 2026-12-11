' Antigravity Chinese UI launcher (hidden, no console window)
Option Explicit

Dim sh, fso, dir, cmd
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

dir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir

cmd = "cmd /c node """ & dir & "\launcher.js"""
sh.Run cmd, 0, False