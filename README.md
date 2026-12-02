# FollowAnon

FollowAnon sortiert die Instagram-Konten, denen du folgst, nach Hinweisen auf Models und Abo-Content. Die Auswertung läuft lokal im Browser. Die Demo verwendet fiktive Profile.

## Starten

Öffne `index.html` in einem aktuellen Browser und klicke auf **Demo starten**. Die App braucht keine Installation und keinen Server.

## Instagram-Follower exportieren und importieren

1. Öffne in Instagram **Profil → ☰ → Kontenübersicht → Deine Informationen und Berechtigungen → Deine Informationen exportieren**. Am Computer kannst du direkt die [Meta-Kontenübersicht](https://accountscenter.instagram.com/info_and_permissions/) öffnen.
2. Wähle **Export erstellen**, dein Instagram-Profil und **Auf Gerät exportieren**.
3. Wähle unter den zu exportierenden Informationen **Follower und Gefolgte**. Stelle den Zeitraum auf **Gesamte Zeit** und das Format auf **JSON**. Starte dann den Export.
4. Lade die ZIP-Datei in der Kontenübersicht herunter, sobald sie bereitsteht, und entpacke sie.
5. Klicke in FollowAnon auf **JSON importieren** und wähle `following.json` und alle `followers_*.json` aus demselben Export gemeinsam aus. `following.json` enthält die Konten, denen du folgst. Die optionalen Follower-Dateien ermöglichen den Rückfollow-Abgleich.

Der Import läuft lokal im Browser. Die aktuelle Version liest die entpackten JSON-Dateien ein. Ein direkter ZIP-Import wäre möglich. Den Export beantragst und lädst du weiterhin bei Instagram herunter. Die [offizielle Instagram-API](https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/) stellt für unterstützte Konten die Anzahl der Follower und Gefolgten bereit. Für die vollständigen Kontolisten gibt es dort keinen Endpunkt.

## Profildaten ergänzen

Sobald Bio, Anzeigename oder Profil-Links vorliegen, berechnet FollowAnon den Prüfscore und sortiert die Liste. Du kannst diese Angaben über **Daten bearbeiten** eingeben oder ein angereichertes JSON importieren. Ein minimales Beispiel:

```json
{
  "profiles": [
    {
      "username": "demo.runway",
      "displayName": "Demo Runway",
      "bio": "Fashion model · Editorial bookings",
      "links": ["https://example.com/portfolio"],
      "followsBack": false
    }
  ]
}
```

## Prüfscore und Merkliste

- Ein direkter Link zu einer Abo-Plattform wiegt stärker als eine Erwähnung im Text. Eine Model-Bezeichnung, ein bekanntes Portfolio oder mehrere Begriffe rund um Shootings und Buchungen erhöhen den Score.
- Ein fehlender Rückfollow ergänzt vorhandene Hinweise. Die Exportdaten geben Auskunft darüber, wer dir zurückfolgt. Gemeinsame Follower lassen sich daraus nicht berechnen.
- Der Score von 0 bis 100 % misst die Übereinstimmung mit den Regeln. Er ist keine statistische Wahrscheinlichkeit. Konten ohne Profildaten erscheinen als **Ungeprüft**.
- **Merken** speichert ein Profil im Browser. **JSON exportieren** sichert die Liste samt Entscheidungen und Score. Der Export lässt sich wieder importieren.
- **Instagram-Profil** öffnet das Konto. Folgen und Entfolgen erfolgen in Instagram. Der Prototyp ruft keine Bios oder Links von Instagram ab und braucht kein Instagram-Passwort.
