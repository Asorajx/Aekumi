; Extra clean-up when Aekumi is uninstalled.

!macro customUnInstall
  ; Not when an update is replacing this version, because the new one registers the file type again.
  ${ifNot} ${isUpdated}
    ; Remove the file type registration that the default clean-up leaves behind.
    DeleteRegKey SHELL_CONTEXT "Software\Classes\.aekumi"

    ; Remove the folder the app makes for its update downloads.
    RMDir /r "$LOCALAPPDATA\aekumi-updater"
  ${endIf}
!macroend
