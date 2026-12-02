# FollowAnon

FollowAnon sortiert die Instagram-Konten, denen du folgst, nach Hinweisen auf Models und Abo-Content. Die Auswertung läuft lokal im Browser. Die Demo verwendet fiktive Profile.

## Starten

Öffne `index.html` in einem aktuellen Browser und klicke auf **Demo starten**. Die App braucht keine Installation und keinen Server.

Für deine eigenen Daten exportierst du in Instagram **Follower und Gefolgte** als JSON. Importiere `following.json` zusammen mit den optionalen `followers_*.json` über **JSON importieren**. Wähle alle Follower-Dateien eines Exports gemeinsam aus, damit der Rückfollow-Abgleich vollständig ist.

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
