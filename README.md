# Un sorso alla nazione

Il gioco alcolico del discorso di fine anno del Presidente della Repubblica. Scegli una parola o una frase, scrivi la bevuta da associare e avvia l’ascolto. Quando l’app la riconosce, mostra un avviso animato con la regola e aggiunge la bevuta alla cronologia.

## Avvio in locale

Servono **Node.js 20 o successivo**, npm e i comandi `curl`, `unzip` e `tar`. Su Windows puoi usare WSL per l’installazione e aprire l’app dal browser di Windows.

```sh
npm ci
npm run setup:model
npm start
```

Dopo l’avvio, apri nel browser l’indirizzo indicato nel terminale. Internet serve per installare le dipendenze e scaricare il modello italiano (circa 48 MB, una sola volta). Da quel momento l’app può funzionare offline. Il browser prepara il modello [Vosk](https://alphacephei.com/vosk/models) all’apertura della pagina e lo usa per trascrivere l’audio in un Worker WebAssembly. L’audio e la trascrizione restano sul dispositivo. Il browser salva le regole e le preferenze per la sorgente e il suono. La cronologia dura fino alla chiusura o al ricaricamento della pagina.

## Sorgenti audio

| Sorgente | Quando usarla | Come avviarla |
| --- | --- | --- |
| **Interna** | Il discorso è in riproduzione sullo stesso dispositivo | Da Chrome o Edge su computer, apri il discorso in una scheda separata. Nell’app scegli **Interna** e premi **Avvia ascolto**. Nel selettore del browser scegli la scheda del discorso e abilita la condivisione dell’audio. Le opzioni per condividere l’audio di un’app o dell’intero sistema dipendono dal browser e dal sistema operativo. |
| **Esterna** | Il discorso arriva da una TV o da altoparlanti esterni | Scegli **Esterna**, premi **Avvia ascolto** e concedi il permesso per il microfono. Il microfono può captare anche le voci nella stanza. |

Puoi usare parole complete o frasi come «buon anno». Per ogni regola puoi scrivere liberamente cosa fare, per esempio «2 sorsi», «uno shot» o «un brindisi con l’acqua». Al riconoscimento, l’avviso occupa tutta la pagina e riproduce un suono. L’avviso si chiude da solo o con **×** ed **Esc**. Il pulsante **Suono** attiva o disattiva il segnale.

**Prova la demo** mostra gli avvisi con le tue regole e lascia il microfono spento.

`npm test` verifica il riconoscimento delle parole complete, le ripetizioni, le frasi tra segmenti e la gestione delle trascrizioni parziali.
