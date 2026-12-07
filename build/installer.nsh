!include "MUI2.nsh"

!ifndef BUILD_UNINSTALLER
Var WindhawkInstalled

Function DetectWindhawk
  StrCpy $WindhawkInstalled "0"
  ReadEnvStr $R6 EDEX_WINDHAWK_EXE
  StrCmp $R6 "" windhawk_check_registry
  IfFileExists "$R6" windhawk_found
windhawk_check_registry:
  SetRegView 64
  StrCpy $R0 0
windhawk_hkcu_64_loop:
  EnumRegKey $R1 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall" $R0
  StrCmp $R1 "" windhawk_hklm_64
  ReadRegStr $R2 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "DisplayName"
  StrCpy $R3 $R2 8
  StrCmp $R3 "Windhawk" windhawk_hkcu_64_candidate
  Goto windhawk_hkcu_64_next
windhawk_hkcu_64_candidate:
  ReadRegStr $R4 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "InstallLocation"
  StrCmp $R4 "" windhawk_hkcu_64_next
  IfFileExists "$R4\windhawk.exe" windhawk_found
windhawk_hkcu_64_next:
  IntOp $R0 $R0 + 1
  Goto windhawk_hkcu_64_loop
windhawk_hklm_64:
  StrCpy $R0 0
windhawk_hklm_64_loop:
  EnumRegKey $R1 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall" $R0
  StrCmp $R1 "" windhawk_hkcu_32
  ReadRegStr $R2 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "DisplayName"
  StrCpy $R3 $R2 8
  StrCmp $R3 "Windhawk" windhawk_hklm_64_candidate
  Goto windhawk_hklm_64_next
windhawk_hklm_64_candidate:
  ReadRegStr $R4 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "InstallLocation"
  StrCmp $R4 "" windhawk_hklm_64_next
  IfFileExists "$R4\windhawk.exe" windhawk_found
windhawk_hklm_64_next:
  IntOp $R0 $R0 + 1
  Goto windhawk_hklm_64_loop
windhawk_hkcu_32:
  SetRegView 32
  StrCpy $R0 0
windhawk_hkcu_32_loop:
  EnumRegKey $R1 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall" $R0
  StrCmp $R1 "" windhawk_hklm_32
  ReadRegStr $R2 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "DisplayName"
  StrCpy $R3 $R2 8
  StrCmp $R3 "Windhawk" windhawk_hkcu_32_candidate
  Goto windhawk_hkcu_32_next
windhawk_hkcu_32_candidate:
  ReadRegStr $R4 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "InstallLocation"
  StrCmp $R4 "" windhawk_hkcu_32_next
  IfFileExists "$R4\windhawk.exe" windhawk_found
windhawk_hkcu_32_next:
  IntOp $R0 $R0 + 1
  Goto windhawk_hkcu_32_loop
windhawk_hklm_32:
  StrCpy $R0 0
windhawk_hklm_32_loop:
  EnumRegKey $R1 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall" $R0
  StrCmp $R1 "" windhawk_check_known_paths
  ReadRegStr $R2 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "DisplayName"
  StrCpy $R3 $R2 8
  StrCmp $R3 "Windhawk" windhawk_hklm_32_candidate
  Goto windhawk_hklm_32_next
windhawk_hklm_32_candidate:
  ReadRegStr $R4 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R1" "InstallLocation"
  StrCmp $R4 "" windhawk_hklm_32_next
  IfFileExists "$R4\windhawk.exe" windhawk_found
windhawk_hklm_32_next:
  IntOp $R0 $R0 + 1
  Goto windhawk_hklm_32_loop
windhawk_check_known_paths:
  IfFileExists "$LOCALAPPDATA\Programs\Windhawk\windhawk.exe" windhawk_found
  IfFileExists "$PROGRAMFILES64\Windhawk\windhawk.exe" windhawk_found
  IfFileExists "$PROGRAMFILES32\Windhawk\windhawk.exe" windhawk_found
  Goto windhawk_detection_done
windhawk_found:
  StrCpy $WindhawkInstalled "1"
windhawk_detection_done:
  SetRegView 64
FunctionEnd
!endif

!macro customInit
  !ifndef BUILD_UNINSTALLER
    Call DetectWindhawk
    ReadEnvStr $3 EDEX_WINDHAWK_UPGRADE_APPROVED
    ; Reinstall only with the bootstrapper's distinct beta-upgrade opt-in.
    ; Never downgrade an existing Windhawk installation to the stable channel.
    ${If} $WindhawkInstalled != "1"
      StrCpy $4 "1"
    ${ElseIf} $3 == "1"
      ReadEnvStr $5 EDEX_WINDHAWK_CHANNEL
      ${If} $5 == "beta"
        StrCpy $4 "1"
      ${Else}
        StrCpy $4 "0"
      ${EndIf}
    ${Else}
      StrCpy $4 "0"
    ${EndIf}
    ${If} $4 == "1"
      ReadEnvStr $0 EDEX_INSTALL_WINDHAWK
      ${If} $0 == "1"
        SetOutPath "$PLUGINSDIR"
        ReadEnvStr $2 EDEX_WINDHAWK_CHANNEL
        ${If} $2 == "beta"
          File /oname=Windhawk-Setup.exe "${BUILD_RESOURCES_DIR}\Windhawk-2-Beta-Setup.exe"
        ${Else}
          File /oname=Windhawk-Setup.exe "${BUILD_RESOURCES_DIR}\Windhawk-Setup.exe"
        ${EndIf}
        File /oname=windhawk-runner.ps1 "${BUILD_RESOURCES_DIR}\windhawk-runner.ps1"
        ReadEnvStr $1 EDEX_WINDHAWK_SILENT
        ${If} $1 == "1"
          ; Keep the third-party setup bounded; a stuck Windhawk process must not
          ; block the BOCKIS installer indefinitely.
          ExecWait '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\windhawk-runner.ps1" -Installer "$PLUGINSDIR\Windhawk-Setup.exe" -Silent' $R0
        ${Else}
          ExecWait '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\windhawk-runner.ps1" -Installer "$PLUGINSDIR\Windhawk-Setup.exe"' $R0
        ${EndIf}
        ${If} $R0 != 0
          MessageBox MB_OK|MB_ICONEXCLAMATION "Die optionale Windhawk-Installation wurde nicht abgeschlossen. BOCKIS-eDEX wird ohne Windhawk installiert."
        ${Else}
          Call DetectWindhawk
          ${If} $WindhawkInstalled != "1"
            MessageBox MB_OK|MB_ICONEXCLAMATION "Windhawk wurde nach dem Setup nicht erkannt. BOCKIS-eDEX funktioniert auch ohne Windhawk."
          ${Else}
            ${If} $2 == "beta"
              ; A CLI file is necessary but not sufficient; the in-app manager checks the exact CLI version.
              IfFileExists "$LOCALAPPDATA\Programs\Windhawk\windhawk-cli.exe" windhawk_beta_found
              IfFileExists "$PROGRAMFILES64\Windhawk\windhawk-cli.exe" windhawk_beta_found
              IfFileExists "$PROGRAMFILES32\Windhawk\windhawk-cli.exe" windhawk_beta_found
              MessageBox MB_OK|MB_ICONEXCLAMATION "Windhawk 2.0 CLI wurde nicht am Standardpfad gefunden. Bitte prüfe die Installation im BOCKIS Theme Studio."
              windhawk_beta_found:
            ${EndIf}
          ${EndIf}
        ${EndIf}
      ${Else}
        ; Explicit opt-out: Windhawk is never required to install BOCKIS-eDEX.
      ${EndIf}
    ${EndIf}
  !endif
!macroend

!macro customInstall
  SetShellVarContext current
  ReadEnvStr $0 EDEX_CREATE_DESKTOP_SHORTCUT
  ${If} $0 != "0"
    CreateShortCut "$DESKTOP\Bockis-eDEX Desktop UI.lnk" "$INSTDIR\Bockis-eDEX Desktop UI.exe" "" "$INSTDIR\Bockis-eDEX Desktop UI.exe" 0 SW_SHOWNORMAL
  ${EndIf}
  ReadEnvStr $0 EDEX_CREATE_STARTMENU_SHORTCUT
  ${If} $0 != "0"
    CreateDirectory "$SMPROGRAMS\Bockis-eDEX Desktop UI"
    CreateShortCut "$SMPROGRAMS\Bockis-eDEX Desktop UI\Bockis-eDEX Desktop UI.lnk" "$INSTDIR\Bockis-eDEX Desktop UI.exe" "" "$INSTDIR\Bockis-eDEX Desktop UI.exe" 0 SW_SHOWNORMAL
  ${EndIf}
  ReadEnvStr $0 EDEX_INSTALL_RAINMETER
  ${If} $0 == "1"
    File /oname=$PLUGINSDIR\Rainmeter-Setup.exe "${BUILD_RESOURCES_DIR}\Rainmeter-Setup.exe"
    ExecWait '"$PLUGINSDIR\Rainmeter-Setup.exe" /S'
  ${EndIf}
  SetRegView 64
  ReadRegStr $0 HKLM "SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\PawnIO" "DisplayName"
  ${If} $0 == ""
    SetRegView 32
    ReadRegStr $0 HKLM "SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\PawnIO" "DisplayName"
  ${EndIf}
  SetRegView 64
  ${If} $0 == ""
    IfSilent pawnIOCheckDone
    MessageBox MB_YESNO|MB_ICONQUESTION "PawnIO ist nicht installiert. Ohne den Treiber sind möglicherweise nicht alle Hardware-Sensoren verfügbar.$\r$\n$\r$\nMöchtest du die offizielle PawnIO-Downloadseite öffnen? Bockis-eDEX installiert keine Kernel-Treiber." IDYES openPawnIOPage
    Goto pawnIOCheckDone
    openPawnIOPage:
      ExecShell "open" "https://github.com/namazso/PawnIO/releases"
    pawnIOCheckDone:
  ${EndIf}
!macroend

!macro customUnInstall
  SetShellVarContext current
  Delete "$DESKTOP\Bockis-eDEX Desktop UI.lnk"
  Delete "$SMPROGRAMS\Bockis-eDEX Desktop UI\Bockis-eDEX Desktop UI.lnk"
  RMDir "$SMPROGRAMS\Bockis-eDEX Desktop UI"
!macroend
