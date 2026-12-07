; Demon Assets Manager - Inno Setup Script (100% Free Windows .exe Installer)
; Download Inno Setup: https://jrsoftware.org/isdl.php
; Open this file in Inno Setup Compiler and click Build -> Compile to generate DemonAssetsManager_Setup.exe

#define MyAppName "Demon Assets Manager"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Demon Assets"
#define MyAppExtDir "{userappdata}\Adobe\CEP\extensions\DemonAssetsManager"

[Setup]
AppId={{8F3B9A10-4D2E-4C81-9E12-7A4D5E2B1001}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={#MyAppExtDir}
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=DemonAssetsManager_Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Files]
Source: "*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "dist\*,previews\*,*.bat,*.iss,*.ccx,mister_horse_preview_dump.webp,test_extracted_thumb.png,.git*"

[Registry]
; Enable Adobe CEP PlayerDebugMode for Premiere Pro (CSXS 9 - 12)
Root: HKCU; Subkey: "Software\Adobe\CSXS.9"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"; Flags: createvalueifdoesntexist
Root: HKCU; Subkey: "Software\Adobe\CSXS.10"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"; Flags: createvalueifdoesntexist
Root: HKCU; Subkey: "Software\Adobe\CSXS.11"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"; Flags: createvalueifdoesntexist
Root: HKCU; Subkey: "Software\Adobe\CSXS.12"; ValueType: string; ValueName: "PlayerDebugMode"; ValueData: "1"; Flags: createvalueifdoesntexist

[Run]
; Auto-install FFmpeg via winget if not already installed (for .mov preview rendering)
Filename: "cmd.exe"; Parameters: "/c ""where ffmpeg >nul 2>&1 || winget install -e --id Gyan.FFmpeg --accept-package-agreements --accept-source-agreements"""; StatusMsg: "Checking FFmpeg for video previews..."; Flags: runhidden waituntilterminated skipifdoesntexist

[Messages]
FinishedLabel=Installation complete!%n%n1. Restart Adobe Premiere Pro%n2. Open: Window -> Extensions -> Demon Assets Manager
