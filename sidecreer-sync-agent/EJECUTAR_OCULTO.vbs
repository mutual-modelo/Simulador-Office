Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
strDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = strDir

nodeExe = strDir & "\node\node.exe"
If Not fso.FileExists(nodeExe) Then
  progFiles = WshShell.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe"
  If fso.FileExists(progFiles) Then
    nodeExe = progFiles
  Else
    nodeExe = "node.exe"
  End If
End If

WshShell.Run """" & nodeExe & """ """ & strDir & "\agent.mjs""", 0, False
