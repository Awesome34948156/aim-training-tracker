' Hidden one-click launcher for the Kovaak's aim tracker.
' Starts the server without a console window, then opens the dashboard.
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)
shell.Run "node server.js --auto-quit", 0, False
WScript.Sleep 2000
shell.Run "http://localhost:4173", 1, False
