<p align="center">
  <img src="docs/logo.png" width="200" height="200" alt="">
</p>

<h1 align="center">Un sorso alla nazione</h1>

Il gioco alcolico del discorso di fine anno del Presidente della Repubblica. Abbina una bevuta a una parola o a una frase e lascia che l’app ascolti il discorso. Quando riconosce una delle parole scelte, ti avvisa e registra la bevuta.

[**Apri l’app nel browser**](https://thelicato.github.io/unsorsoallanazione/) · [Gioca offline](#avvio-in-locale-per-giocare-offline)

## Come si gioca

1. In **Parole alcoliche**, premi **Aggiungi parola**. Per esempio, abbina «buon anno» a «un brindisi» o «pace» a «due sorsi».
2. Scegli da dove arriva il discorso e premi **Avvia ascolto**.
3. Quando scatta una regola, l’avviso mostra la bevuta e la aggiunge a **Ultime bevute**. L’avviso si chiude da solo, con **×** o con **Esc**. Il pulsante **Suono** controlla il segnale acustico.

Con **Prova la demo** puoi vedere gli avvisi con le tue regole, senza attivare il microfono.

### Scegli la sorgente audio

| Dove ascolti il discorso | Cosa selezionare |
| --- | --- |
| Su una TV o su casse esterne | **Esterna**. Premi **Avvia ascolto** e concedi l’accesso al microfono, che può captare anche le voci nella stanza. |
| In un’altra scheda dello stesso computer | **Interna**. In Chrome o Edge, apri il discorso in una scheda separata. Dopo **Avvia ascolto**, scegli quella scheda e abilita la condivisione dell’audio. |

Le opzioni per condividere l’audio di un’app o dell’intero sistema dipendono dal browser e dal sistema operativo.

## Screenshot

**La schermata di gioco**, con le sorgenti audio e le regole.

![Schermata dell’app con i pannelli Ascolto, Parole alcoliche e Ultime bevute](docs/screenshots/schermata-di-gioco.png)

**Un avviso di bevuta** durante la demo.

![Avviso della demo che mostra la bevuta per la parola riconosciuta](docs/screenshots/avviso-demo.png)

## Avvio in locale per giocare offline

Servono **Node.js 20 o successivo**, npm, `curl`, `unzip` e `tar`. Su Windows puoi usare WSL per l’installazione e aprire l’app dal browser di Windows.

```sh
npm ci
npm run setup:model
npm start
```

Apri nel browser l’indirizzo indicato nel terminale. Internet serve per installare le dipendenze e scaricare il modello italiano di Vosk (circa 48 MB). Completata la configurazione, l’app può funzionare offline.

## Dati e privacy

- **Audio e trascrizione** restano sul dispositivo. Il browser elabora l’audio in un worker WebAssembly. [Modelli Vosk](https://alphacephei.com/vosk/models)
- **Regole e preferenze** per sorgente e suono vengono salvate nel browser.
- **Cronologia** disponibile fino alla chiusura o al ricaricamento della pagina.

## Test

`npm test` verifica il riconoscimento delle parole complete, le ripetizioni, le frasi tra segmenti e la gestione delle trascrizioni parziali.
