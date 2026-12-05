' Cria o atalho "GM Stream" na Area de Trabalho, com o icone do GM Stream.
' Use quando voce abre o app pela pasta (npm start). De dois cliques neste arquivo.
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
exe = pasta & "\node_modules\electron\dist\electron.exe"
If Not fso.FileExists(exe) Then
  MsgBox "Nao achei o Electron. Rode 'npm install' nesta pasta primeiro.", 16, "GM Stream"
  WScript.Quit
End If
Set lnk = sh.CreateShortcut(sh.SpecialFolders("Desktop") & "\GM Stream.lnk")
lnk.TargetPath = exe
lnk.Arguments = """" & pasta & """"
lnk.WorkingDirectory = pasta
lnk.IconLocation = pasta & "\build\icon.ico"
lnk.Description = "GM Stream"
lnk.Save
MsgBox "Atalho 'GM Stream' criado na Area de Trabalho!", 64, "GM Stream"
