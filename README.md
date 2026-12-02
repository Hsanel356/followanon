# FollowAnon

FollowAnon hilft dir, Instagram-Abos gezielt zu prüfen. Die App liest die Instagram-ZIP direkt im Browser ein. Für einen ersten Eindruck findest du in der App eine Demo mit fiktiven Profilen.

## Starten

Öffne `index.html` in einem aktuellen Browser. FollowAnon benötigt keine Installation, keinen Server und kein Instagram-Passwort.

## Instagram-Export importieren

1. Öffne in Instagram **Profil → ☰ → Kontenübersicht → Deine Informationen und Berechtigungen → Deine Informationen exportieren**. Am Computer kannst du direkt die [Meta-Kontenübersicht](https://accountscenter.instagram.com/info_and_permissions/) öffnen.
2. Wähle **Export erstellen**, dein Instagram-Profil und **Auf Gerät exportieren**.
3. Wähle **Follower und Gefolgte** und als Zeitraum **Gesamte Zeit**. Die App unterstützt JSON- und HTML-Exporte.
4. Lade die fertige ZIP-Datei in der Kontenübersicht herunter und ziehe das Archiv in FollowAnon oder wähle es über **ZIP importieren** aus.

FollowAnon liest nur die passenden Verbindungsdateien und führt nummerierte Teile zusammen. Wenn der Export eine Follower-Liste enthält, vergleicht die App sie automatisch mit den Konten, denen du folgst. Gemeinsame Follower lassen sich aus diesen Listen nicht ableiten.

## Schnell prüfen

- **Mit Hinweisen** zeigt Konten mit passenden Begriffen im Nutzernamen oder vorhandenen Profildaten. Namenshinweise sind schwach. Ohne Profildaten gibt es keinen Prozentwert.
- **Ohne Rückfollow** verkleinert die Liste, wenn du Rückfollows bevorzugt behalten möchtest. Über **Rückfollows behalten** kannst du solche Profile gesammelt aus der offenen Liste nehmen und die Aktion rückgängig machen.
- **Neue Abos** zeigt offene Konten, die seit einem früheren Import für dasselbe Instagram-Profil hinzugekommen sind. Frühere Entscheidungen und die Merkliste werden beim ZIP-Import übernommen.
- **1** öffnet das Instagram-Profil, **2** markiert **Behalten**, **3** nimmt es in die **Merkliste** auf und **4** stellt die Entscheidung zurück. Nach einer Entscheidung zeigt FollowAnon das nächste Profil.
- Unter **Merkliste** findest du die gespeicherten Profil-Links wieder. Folgen und Entfolgen bestätigst du in Instagram. Unter **Datensicherung** kannst du deine Liste und Entscheidungen als JSON exportieren oder eine frühere Sicherung laden.

## Prüfscore

Der Score von 0 bis 100 % misst die Übereinstimmung mit Regeln, etwa einem Abo-Link, einer Model-Bezeichnung oder mehreren Hinweisen auf Shootings und Buchungen. Die Instagram-Verbindungslisten liefern für die gelisteten Konten keine Bio oder Profil-Links. Falls du Angaben ergänzen möchtest, berechnet **Profildaten → Auswerten** den Score sofort. Die Vorsortierung nach Nutzernamen und Rückfollow funktioniert bereits mit der ZIP.
