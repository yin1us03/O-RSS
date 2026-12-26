; SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
; SPDX-License-Identifier: GPL-3.0-or-later

; Persist the language chosen in the installer so O-RSS can use it on first
; launch (the app stores its language preference in the local SQLite database).
; Silent installs are skipped so the app can fall back to the OS locale.
!macro customInstall
  ${IfNot} ${Silent}
    ${If} $LANGUAGE == 1033
      WriteRegStr HKCU "Software\O-RSS" "Language" "en"
    ${ElseIf} $LANGUAGE == 3082
      WriteRegStr HKCU "Software\O-RSS" "Language" "es"
    ${EndIf}
  ${EndIf}
!macroend
